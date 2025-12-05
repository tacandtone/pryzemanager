import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import prisma from '../config/database';
import { logAudit } from '../services/audit.service';
import { AppError } from '../middleware/errorHandler';
import { captureChangeToActiveDraft } from '../services/draft-context.service';

const router = Router();

// ========== PRODUCTS ==========

const createProductSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  uom: z.string().default('EA'),
});

const updateProductSchema = z.object({
  sku: z.string().min(1).optional(),
  name: z.string().min(1).optional(),
  uom: z.string().optional(),
});

router.post(
  '/products',
  authenticate,
  requirePermission('price.write'),
  validate(createProductSchema),
  async (req, res, next) => {
    try {
      const { sku, name, uom } = req.body;

      const product = await prisma.product.create({
        data: {
          organizationId: req.user!.organizationId,
          sku,
          name,
          uom,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'Product',
        product.id,
        null,
        product
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRODUCT',
        'CREATE',
        product.id,
        null,
        product
      );

      res.status(201).json(product);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/products', authenticate, async (req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(products);
  } catch (error) {
    next(error);
  }
});

router.get('/products/:id', authenticate, async (req, res, next) => {
  try {
    const product = await prisma.product.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    res.json(product);
  } catch (error) {
    next(error);
  }
});

router.put(
  '/products/:id',
  authenticate,
  requirePermission('price.write'),
  validate(updateProductSchema),
  async (req, res, next) => {
    try {
      const { sku, name, uom } = req.body;

      // Check if product exists and belongs to organization
      const existingProduct = await prisma.product.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!existingProduct) {
        throw new AppError('Product not found', 404);
      }

      // Check for SKU uniqueness if SKU is being updated
      if (sku && sku !== existingProduct.sku) {
        const duplicate = await prisma.product.findFirst({
          where: {
            organizationId: req.user!.organizationId,
            sku,
            id: { not: req.params.id },
          },
        });

        if (duplicate) {
          throw new AppError('Product with this SKU already exists', 409);
        }
      }

      const product = await prisma.product.update({
        where: { id: req.params.id },
        data: {
          ...(sku && { sku }),
          ...(name && { name }),
          ...(uom && { uom }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'Product',
        product.id,
        existingProduct,
        product
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRODUCT',
        'UPDATE',
        product.id,
        existingProduct,
        product
      );

      res.json(product);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/products/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const product = await prisma.product.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!product) {
        throw new AppError('Product not found', 404);
      }

      // Check if product has associated price items
      const priceItemCount = await prisma.priceItem.count({
        where: { productId: product.id },
      });

      if (priceItemCount > 0) {
        throw new AppError(
          `Cannot delete product: it has ${priceItemCount} associated price item(s)`,
          409
        );
      }

      await prisma.product.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'Product',
        product.id,
        product,
        null
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRODUCT',
        'DELETE',
        product.id,
        product,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== MARKETS ==========

const createMarketSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  locale: z.string().optional(),
});

router.post(
  '/markets',
  authenticate,
  requirePermission('price.write'),
  validate(createMarketSchema),
  async (req, res, next) => {
    try {
      const { code, name, locale } = req.body;

      const market = await prisma.market.create({
        data: {
          organizationId: req.user!.organizationId,
          code,
          name,
          locale,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'Market',
        market.id,
        null,
        market
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'MARKET',
        'CREATE',
        market.id,
        null,
        market
      );

      res.status(201).json(market);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/markets', authenticate, async (req, res, next) => {
  try {
    const markets = await prisma.market.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(markets);
  } catch (error) {
    next(error);
  }
});

router.get('/markets/:id', authenticate, async (req, res, next) => {
  try {
    const market = await prisma.market.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
    });

    if (!market) {
      throw new AppError('Market not found', 404);
    }

    res.json(market);
  } catch (error) {
    next(error);
  }
});

const updateMarketSchema = z.object({
  code: z.string().min(1).optional(),
  name: z.string().min(1).optional(),
  locale: z.string().optional(),
});

router.put(
  '/markets/:id',
  authenticate,
  requirePermission('price.write'),
  validate(updateMarketSchema),
  async (req, res, next) => {
    try {
      const { code, name, locale } = req.body;

      // Check if market exists and belongs to organization
      const existingMarket = await prisma.market.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!existingMarket) {
        throw new AppError('Market not found', 404);
      }

      // Check for code uniqueness if code is being updated
      if (code && code !== existingMarket.code) {
        const duplicate = await prisma.market.findFirst({
          where: {
            organizationId: req.user!.organizationId,
            code,
            id: { not: req.params.id },
          },
        });

        if (duplicate) {
          throw new AppError('Market with this code already exists', 409);
        }
      }

      const market = await prisma.market.update({
        where: { id: req.params.id },
        data: {
          ...(code && { code }),
          ...(name && { name }),
          ...(locale !== undefined && { locale }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'Market',
        market.id,
        existingMarket,
        market
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'MARKET',
        'UPDATE',
        market.id,
        existingMarket,
        market
      );

      res.json(market);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/markets/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const market = await prisma.market.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!market) {
        throw new AppError('Market not found', 404);
      }

      // Check if market is used in price items (check JSON conditions field)
      // Note: This is a simplified check - we search for the market ID in the conditions JSON
      const priceItems = await prisma.priceItem.findMany({
        where: {
          priceList: {
            organizationId: req.user!.organizationId,
          },
          conditions: { not: null },
        },
        select: { conditions: true },
      });

      const isUsed = priceItems.some((item) => {
        const conditions = item.conditions as any;
        return conditions?.marketId === market.id;
      });

      if (isUsed) {
        throw new AppError(
          'Cannot delete market: it is used in one or more price items',
          409
        );
      }

      await prisma.market.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'Market',
        market.id,
        market,
        null
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'MARKET',
        'DELETE',
        market.id,
        market,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== SEGMENTS ==========

const createSegmentSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
});

router.post(
  '/segments',
  authenticate,
  requirePermission('price.write'),
  validate(createSegmentSchema),
  async (req, res, next) => {
    try {
      const { code, name } = req.body;

      const segment = await prisma.segment.create({
        data: {
          organizationId: req.user!.organizationId,
          code,
          name,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'Segment',
        segment.id,
        null,
        segment
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'SEGMENT',
        'CREATE',
        segment.id,
        null,
        segment
      );

      res.status(201).json(segment);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/segments', authenticate, async (req, res, next) => {
  try {
    const segments = await prisma.segment.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(segments);
  } catch (error) {
    next(error);
  }
});

router.get('/segments/:id', authenticate, async (req, res, next) => {
  try {
    const segment = await prisma.segment.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
    });

    if (!segment) {
      throw new AppError('Segment not found', 404);
    }

    res.json(segment);
  } catch (error) {
    next(error);
  }
});

const updateSegmentSchema = z.object({
  code: z.string().min(1).optional(),
  name: z.string().min(1).optional(),
});

router.put(
  '/segments/:id',
  authenticate,
  requirePermission('price.write'),
  validate(updateSegmentSchema),
  async (req, res, next) => {
    try {
      const { code, name } = req.body;

      // Check if segment exists and belongs to organization
      const existingSegment = await prisma.segment.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!existingSegment) {
        throw new AppError('Segment not found', 404);
      }

      // Check for code uniqueness if code is being updated
      if (code && code !== existingSegment.code) {
        const duplicate = await prisma.segment.findFirst({
          where: {
            organizationId: req.user!.organizationId,
            code,
            id: { not: req.params.id },
          },
        });

        if (duplicate) {
          throw new AppError('Segment with this code already exists', 409);
        }
      }

      const segment = await prisma.segment.update({
        where: { id: req.params.id },
        data: {
          ...(code && { code }),
          ...(name && { name }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'Segment',
        segment.id,
        existingSegment,
        segment
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'SEGMENT',
        'UPDATE',
        segment.id,
        existingSegment,
        segment
      );

      res.json(segment);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/segments/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const segment = await prisma.segment.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!segment) {
        throw new AppError('Segment not found', 404);
      }

      // Check if segment is used in price items (check JSON conditions field)
      const priceItems = await prisma.priceItem.findMany({
        where: {
          priceList: {
            organizationId: req.user!.organizationId,
          },
          conditions: { not: null },
        },
        select: { conditions: true },
      });

      const isUsed = priceItems.some((item) => {
        const conditions = item.conditions as any;
        return conditions?.segmentId === segment.id;
      });

      if (isUsed) {
        throw new AppError(
          'Cannot delete segment: it is used in one or more price items',
          409
        );
      }

      await prisma.segment.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'Segment',
        segment.id,
        segment,
        null
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'SEGMENT',
        'DELETE',
        segment.id,
        segment,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== PLANTS ==========

const createPlantSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  orgUnitId: z.string().cuid().optional(),
});

router.post(
  '/plants',
  authenticate,
  requirePermission('price.write'),
  validate(createPlantSchema),
  async (req, res, next) => {
    try {
      const { code, name, orgUnitId } = req.body;

      const plant = await prisma.plant.create({
        data: {
          organizationId: req.user!.organizationId,
          code,
          name,
          orgUnitId,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'Plant',
        plant.id,
        null,
        plant
      );

      res.status(201).json(plant);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/plants', authenticate, async (req, res, next) => {
  try {
    const plants = await prisma.plant.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
      include: {
        orgUnit: true,
      },
    });

    res.json(plants);
  } catch (error) {
    next(error);
  }
});

export default router;

