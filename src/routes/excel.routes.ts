import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { logAudit } from '../services/audit.service';

const router = Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    if (
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.mimetype === 'text/csv'
    ) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only Excel files (.xlsx, .xls) and CSV are allowed.'));
    }
  },
});

// ========== EXCEL TEMPLATE DOWNLOAD ==========

router.get(
  '/products/:productId/structure/template',
  authenticate,
  requirePermission('price.read'),
  async (req, res, next) => {
    try {
      const { productId } = req.params;

      // Verify product exists
      const product = await prisma.product.findFirst({
        where: {
          id: productId,
          organizationId: req.user!.organizationId,
        },
      });

      if (!product) {
        throw new AppError('Product not found', 404);
      }

      // Get attributes for the organization
      const attributes = await prisma.attribute.findMany({
        where: { organizationId: req.user!.organizationId },
        orderBy: { key: 'asc' },
      });

      // Create template workbook
      const workbook = XLSX.utils.book_new();

      // Parts sheet
      const partsHeaders = [
        'Part SKU',
        'Part Name',
        'Quantity',
        'UOM',
        'Sequence',
        'Parent Part SKU',
        'Notes',
        ...attributes.map((attr) => `${attr.name} (${attr.key})`),
      ];

      const partsData = [partsHeaders];

      const worksheet = XLSX.utils.aoa_to_sheet(partsData);

      // Set column widths
      const colWidths = [
        { wch: 20 }, // Part SKU
        { wch: 30 }, // Part Name
        { wch: 12 }, // Quantity
        { wch: 10 }, // UOM
        { wch: 10 }, // Sequence
        { wch: 20 }, // Parent Part SKU
        { wch: 30 }, // Notes
        ...attributes.map(() => ({ wch: 20 })), // Attribute columns
      ];
      worksheet['!cols'] = colWidths;

      XLSX.utils.book_append_sheet(workbook, worksheet, 'Parts');

      // Instructions sheet
      const instructions = [
        ['Product Structure Import Template'],
        [''],
        ['Instructions:'],
        ['1. Fill in the Parts sheet with your product structure'],
        ['2. Part SKU and Part Name are required'],
        ['3. Quantity must be a positive number'],
        ['4. UOM defaults to "EA" if not specified'],
        ['5. Sequence determines the order of parts (lower numbers first)'],
        ['6. Parent Part SKU links parts in a hierarchy'],
        ['7. Attribute columns are optional - use the attribute key in parentheses'],
        [''],
        ['Example:'],
        ['Part SKU', 'Part Name', 'Quantity', 'UOM', 'Sequence', 'Parent Part SKU', 'Notes', 'Length (length)', 'Material (material)'],
        ['PART-001', 'Base Component', '1', 'EA', '1', '', 'Main part', '100', 'Steel'],
        ['PART-002', 'Sub Component', '2', 'EA', '2', 'PART-001', 'Child of PART-001', '50', 'Aluminum'],
      ];

      const instructionsSheet = XLSX.utils.aoa_to_sheet(instructions);
      XLSX.utils.book_append_sheet(workbook, instructionsSheet, 'Instructions');

      // Generate buffer
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="product-structure-template-${product.sku}.xlsx"`
      );
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
);

// ========== EXCEL IMPORT ==========

router.post(
  '/products/:productId/structure/import',
  authenticate,
  requirePermission('price.write'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const { productId } = req.params;

      if (!req.file) {
        throw new AppError('No file uploaded', 400);
      }

      // Verify product exists
      const product = await prisma.product.findFirst({
        where: {
          id: productId,
          organizationId: req.user!.organizationId,
        },
      });

      if (!product) {
        throw new AppError('Product not found', 404);
      }

      // Parse Excel file
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

      if (data.length < 2) {
        throw new AppError('Excel file must have at least a header row and one data row', 400);
      }

      // Get headers
      const headers = data[0] as string[];
      const partSkuIndex = headers.findIndex((h) => h.toLowerCase().includes('part sku'));
      const partNameIndex = headers.findIndex((h) => h.toLowerCase().includes('part name'));
      const quantityIndex = headers.findIndex((h) => h.toLowerCase().includes('quantity'));
      const uomIndex = headers.findIndex((h) => h.toLowerCase() === 'uom');
      const sequenceIndex = headers.findIndex((h) => h.toLowerCase() === 'sequence');
      const parentSkuIndex = headers.findIndex((h) => h.toLowerCase().includes('parent'));
      const notesIndex = headers.findIndex((h) => h.toLowerCase() === 'notes');

      if (partSkuIndex === -1 || partNameIndex === -1) {
        throw new AppError('Excel file must have "Part SKU" and "Part Name" columns', 400);
      }

      // Get attribute columns
      const attributes = await prisma.attribute.findMany({
        where: { organizationId: req.user!.organizationId },
      });

      const attributeColumns: { index: number; attribute: typeof attributes[0] }[] = [];
      headers.forEach((header, index) => {
        const match = header.match(/\(([^)]+)\)/);
        if (match) {
          const attrKey = match[1];
          const attribute = attributes.find((attr) => attr.key === attrKey);
          if (attribute) {
            attributeColumns.push({ index, attribute });
          }
        }
      });

      // Process rows
      const parts: Array<{
        partSku: string;
        partName: string;
        quantity: number;
        uom: string;
        sequence: number;
        parentSku?: string;
        notes?: string;
        attributes: Array<{ attributeId: string; value: string }>;
      }> = [];

      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length === 0) continue;

        const partSku = String(row[partSkuIndex] || '').trim();
        const partName = String(row[partNameIndex] || '').trim();

        if (!partSku || !partName) continue;

        const quantity = parseFloat(String(row[quantityIndex] || '1')) || 1;
        const uom = String(row[uomIndex] || 'EA').trim() || 'EA';
        const sequence = parseInt(String(row[sequenceIndex] || '0')) || 0;
        const parentSku = row[parentSkuIndex] ? String(row[parentSkuIndex]).trim() : undefined;
        const notes = row[notesIndex] ? String(row[notesIndex]).trim() : undefined;

        const partAttributes: Array<{ attributeId: string; value: string }> = [];
        attributeColumns.forEach(({ index, attribute }) => {
          const value = row[index] ? String(row[index]).trim() : '';
          if (value) {
            partAttributes.push({ attributeId: attribute.id, value });
          }
        });

        parts.push({
          partSku,
          partName,
          quantity,
          uom,
          sequence,
          parentSku,
          notes,
          attributes: partAttributes,
        });
      }

      // Create parts in database
      const createdParts: Array<{ id: string; partSku: string; parentSku?: string }> = [];
      const partSkuMap = new Map<string, string>(); // partSku -> partId

      // First pass: create all parts without parent relationships
      for (const part of parts) {
        const created = await prisma.productPart.create({
          data: {
            productId,
            partSku: part.partSku,
            partName: part.partName,
            quantity: part.quantity,
            uom: part.uom,
            sequence: part.sequence,
            notes: part.notes,
          },
        });

        createdParts.push({ id: created.id, partSku: part.partSku, parentSku: part.parentSku });
        partSkuMap.set(part.partSku, created.id);

        // Create attribute values
        for (const attr of part.attributes) {
          await prisma.partAttributeValue.create({
            data: {
              partId: created.id,
              attributeId: attr.attributeId,
              value: attr.value,
            },
          });
        }
      }

      // Second pass: update parent relationships
      for (const createdPart of createdParts) {
        if (createdPart.parentSku) {
          const parentId = partSkuMap.get(createdPart.parentSku);
          if (parentId) {
            await prisma.productPart.update({
              where: { id: createdPart.id },
              data: { parentPartId: parentId },
            });
          }
        }
      }

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'IMPORT',
        'ProductStructure',
        productId,
        null,
        { partsCount: parts.length }
      );

      res.json({
        message: `Successfully imported ${parts.length} parts`,
        partsCount: parts.length,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ========== EXCEL EXPORT ==========

router.get(
  '/products/:productId/structure/export',
  authenticate,
  requirePermission('price.read'),
  async (req, res, next) => {
    try {
      const { productId } = req.params;

      // Verify product exists
      const product = await prisma.product.findFirst({
        where: {
          id: productId,
          organizationId: req.user!.organizationId,
        },
        include: {
          parts: {
            include: {
              attributeValues: {
                include: {
                  attribute: true,
                },
              },
            },
            orderBy: [{ sequence: 'asc' }, { createdAt: 'asc' }],
          },
        },
      });

      if (!product) {
        throw new AppError('Product not found', 404);
      }

      // Get all attributes
      const attributes = await prisma.attribute.findMany({
        where: { organizationId: req.user!.organizationId },
        orderBy: { key: 'asc' },
      });

      // Build headers
      const headers = [
        'Part SKU',
        'Part Name',
        'Quantity',
        'UOM',
        'Sequence',
        'Parent Part SKU',
        'Notes',
        ...attributes.map((attr) => `${attr.name} (${attr.key})`),
      ];

      // Build data rows
      const rows = [headers];
      const partSkuMap = new Map<string, string>(); // partId -> partSku

      // First pass: build map
      product.parts.forEach((part) => {
        partSkuMap.set(part.id, part.partSku);
      });

      // Second pass: build rows
      product.parts.forEach((part) => {
        const row: any[] = [
          part.partSku,
          part.partName,
          part.quantity.toString(),
          part.uom,
          part.sequence.toString(),
          part.parentPartId ? partSkuMap.get(part.parentPartId) || '' : '',
          part.notes || '',
        ];

        // Add attribute values
        attributes.forEach((attr) => {
          const attrValue = part.attributeValues.find((av) => av.attributeId === attr.id);
          row.push(attrValue ? attrValue.value : '');
        });

        rows.push(row);
      });

      // Create workbook
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(rows);

      // Set column widths
      const colWidths = [
        { wch: 20 }, // Part SKU
        { wch: 30 }, // Part Name
        { wch: 12 }, // Quantity
        { wch: 10 }, // UOM
        { wch: 10 }, // Sequence
        { wch: 20 }, // Parent Part SKU
        { wch: 30 }, // Notes
        ...attributes.map(() => ({ wch: 20 })), // Attribute columns
      ];
      worksheet['!cols'] = colWidths;

      XLSX.utils.book_append_sheet(workbook, worksheet, 'Parts');

      // Generate buffer
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="product-structure-${product.sku}.xlsx"`
      );
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
);

export default router;

