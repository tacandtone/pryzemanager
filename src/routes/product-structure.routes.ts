import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import prisma from '../config/database';
import { logAudit } from '../services/audit.service';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// ========== PRODUCT PARTS ==========

const createPartSchema = z.object({
  partSku: z.string().min(1),
  partName: z.string().min(1),
  quantity: z.number().positive(),
  uom: z.string().default('EA'),
  sequence: z.number().int().default(0),
  parentPartId: z.string().cuid().optional().nullable(),
  notes: z.string().optional(),
});

router.post(
  '/products/:productId/parts',
  authenticate,
  requirePermission('price.write'),
  validate(createPartSchema),
  async (req, res, next) => {
    try {
      const { productId } = req.params;
      const { partSku, partName, quantity, uom, sequence, parentPartId, notes } = req.body;

      // Verify product exists and belongs to organization
      const product = await prisma.product.findFirst({
        where: {
          id: productId,
          organizationId: req.user!.organizationId,
        },
      });

      if (!product) {
        throw new AppError('Product not found', 404);
      }

      // Verify parent part if provided
      if (parentPartId) {
        const parentPart = await prisma.productPart.findFirst({
          where: {
            id: parentPartId,
            productId,
          },
        });

        if (!parentPart) {
          throw new AppError('Parent part not found', 404);
        }
      }

      const part = await prisma.productPart.create({
        data: {
          productId,
          partSku,
          partName,
          quantity,
          uom,
          sequence,
          parentPartId: parentPartId || null,
          notes,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'ProductPart',
        part.id,
        null,
        part
      );

      res.status(201).json(part);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/products/:productId/parts', authenticate, async (req, res, next) => {
  try {
    const { productId } = req.params;

    // Verify product exists and belongs to organization
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        organizationId: req.user!.organizationId,
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const parts = await prisma.productPart.findMany({
      where: { productId },
      include: {
        attributeValues: {
          include: {
            attribute: true,
          },
        },
      },
      orderBy: [{ sequence: 'asc' }, { createdAt: 'asc' }],
    });

    res.json(parts);
  } catch (error) {
    next(error);
  }
});

router.get('/products/:productId/parts/:partId', authenticate, async (req, res, next) => {
  try {
    const { productId, partId } = req.params;

    const part = await prisma.productPart.findFirst({
      where: {
        id: partId,
        productId,
      },
      include: {
        attributeValues: {
          include: {
            attribute: true,
          },
        },
        childParts: {
          include: {
            attributeValues: {
              include: {
                attribute: true,
              },
            },
          },
        },
      },
    });

    if (!part) {
      throw new AppError('Part not found', 404);
    }

    res.json(part);
  } catch (error) {
    next(error);
  }
});

router.put(
  '/products/:productId/parts/:partId',
  authenticate,
  requirePermission('price.write'),
  validate(createPartSchema.partial()),
  async (req, res, next) => {
    try {
      const { productId, partId } = req.params;

      const existingPart = await prisma.productPart.findFirst({
        where: {
          id: partId,
          productId,
        },
      });

      if (!existingPart) {
        throw new AppError('Part not found', 404);
      }

      const { parentPartId, ...updateData } = req.body;

      // Verify parent part if provided
      if (parentPartId && parentPartId !== existingPart.parentPartId) {
        const parentPart = await prisma.productPart.findFirst({
          where: {
            id: parentPartId,
            productId,
          },
        });

        if (!parentPart) {
          throw new AppError('Parent part not found', 404);
        }

        // Prevent circular references
        if (parentPartId === partId) {
          throw new AppError('Part cannot be its own parent', 400);
        }
      }

      const part = await prisma.productPart.update({
        where: { id: partId },
        data: {
          ...updateData,
          ...(parentPartId !== undefined && { parentPartId: parentPartId || null }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'ProductPart',
        part.id,
        existingPart,
        part
      );

      res.json(part);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/products/:productId/parts/:partId',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const { productId, partId } = req.params;

      const part = await prisma.productPart.findFirst({
        where: {
          id: partId,
          productId,
        },
      });

      if (!part) {
        throw new AppError('Part not found', 404);
      }

      await prisma.productPart.delete({
        where: { id: partId },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'ProductPart',
        part.id,
        part,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== ATTRIBUTES ==========

const createAttributeSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  dataType: z.enum(['STRING', 'NUMBER', 'DECIMAL', 'BOOLEAN', 'DATE']).default('STRING'),
  unit: z.string().optional(),
  description: z.string().optional(),
  isRequired: z.boolean().default(false),
});

router.post(
  '/attributes',
  authenticate,
  requirePermission('price.write'),
  validate(createAttributeSchema),
  async (req, res, next) => {
    try {
      const { key, name, dataType, unit, description, isRequired } = req.body;

      const attribute = await prisma.attribute.create({
        data: {
          organizationId: req.user!.organizationId,
          key,
          name,
          dataType,
          unit,
          description,
          isRequired,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'Attribute',
        attribute.id,
        null,
        attribute
      );

      res.status(201).json(attribute);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/attributes', authenticate, async (req, res, next) => {
  try {
    const attributes = await prisma.attribute.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { key: 'asc' },
    });

    res.json(attributes);
  } catch (error) {
    next(error);
  }
});

router.get('/attributes/:id', authenticate, async (req, res, next) => {
  try {
    const attribute = await prisma.attribute.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
    });

    if (!attribute) {
      throw new AppError('Attribute not found', 404);
    }

    res.json(attribute);
  } catch (error) {
    next(error);
  }
});

router.put(
  '/attributes/:id',
  authenticate,
  requirePermission('price.write'),
  validate(createAttributeSchema.partial()),
  async (req, res, next) => {
    try {
      const existingAttribute = await prisma.attribute.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!existingAttribute) {
        throw new AppError('Attribute not found', 404);
      }

      const attribute = await prisma.attribute.update({
        where: { id: req.params.id },
        data: req.body,
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'Attribute',
        attribute.id,
        existingAttribute,
        attribute
      );

      res.json(attribute);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/attributes/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const attribute = await prisma.attribute.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!attribute) {
        throw new AppError('Attribute not found', 404);
      }

      await prisma.attribute.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'Attribute',
        attribute.id,
        attribute,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== ATTRIBUTE VALUES ==========

const setAttributeValueSchema = z.object({
  value: z.string().min(1),
});

// Product attribute values
router.post(
  '/products/:productId/attributes/:attributeId',
  authenticate,
  requirePermission('price.write'),
  validate(setAttributeValueSchema),
  async (req, res, next) => {
    try {
      const { productId, attributeId } = req.params;
      const { value } = req.body;

      // Verify product and attribute belong to organization
      const [product, attribute] = await Promise.all([
        prisma.product.findFirst({
          where: {
            id: productId,
            organizationId: req.user!.organizationId,
          },
        }),
        prisma.attribute.findFirst({
          where: {
            id: attributeId,
            organizationId: req.user!.organizationId,
          },
        }),
      ]);

      if (!product) throw new AppError('Product not found', 404);
      if (!attribute) throw new AppError('Attribute not found', 404);

      const attributeValue = await prisma.productAttributeValue.upsert({
        where: {
          productId_attributeId: {
            productId,
            attributeId,
          },
        },
        create: {
          productId,
          attributeId,
          value,
        },
        update: {
          value,
        },
      });

      res.json(attributeValue);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/products/:productId/attributes', authenticate, async (req, res, next) => {
  try {
    const { productId } = req.params;

    const values = await prisma.productAttributeValue.findMany({
      where: { productId },
      include: {
        attribute: true,
      },
    });

    res.json(values);
  } catch (error) {
    next(error);
  }
});

router.delete(
  '/products/:productId/attributes/:attributeId',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const { productId, attributeId } = req.params;

      await prisma.productAttributeValue.delete({
        where: {
          productId_attributeId: {
            productId,
            attributeId,
          },
        },
      });

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Part attribute values
router.post(
  '/products/:productId/parts/:partId/attributes/:attributeId',
  authenticate,
  requirePermission('price.write'),
  validate(setAttributeValueSchema),
  async (req, res, next) => {
    try {
      const { partId, attributeId } = req.params;
      const { value } = req.body;

      // Verify part and attribute belong to organization
      const [part, attribute] = await Promise.all([
        prisma.productPart.findFirst({
          where: { id: partId },
        }),
        prisma.attribute.findFirst({
          where: {
            id: attributeId,
            organizationId: req.user!.organizationId,
          },
        }),
      ]);

      if (!part) throw new AppError('Part not found', 404);
      if (!attribute) throw new AppError('Attribute not found', 404);

      const attributeValue = await prisma.partAttributeValue.upsert({
        where: {
          partId_attributeId: {
            partId,
            attributeId,
          },
        },
        create: {
          partId,
          attributeId,
          value,
        },
        update: {
          value,
        },
      });

      res.json(attributeValue);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/products/:productId/parts/:partId/attributes', authenticate, async (req, res, next) => {
  try {
    const { partId } = req.params;

    const values = await prisma.partAttributeValue.findMany({
      where: { partId },
      include: {
        attribute: true,
      },
    });

    res.json(values);
  } catch (error) {
    next(error);
  }
});

router.delete(
  '/products/:productId/parts/:partId/attributes/:attributeId',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const { partId, attributeId } = req.params;

      await prisma.partAttributeValue.delete({
        where: {
          partId_attributeId: {
            partId,
            attributeId,
          },
        },
      });

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;

