import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import prisma from '../config/database';
import { logAudit } from '../services/audit.service';
import { AppError } from '../middleware/errorHandler';
import { PriceLevel, CalculationType } from '@prisma/client';
import { captureChangeToActiveDraft } from '../services/draft-context.service';

const router = Router();

// ========== PRICE LISTS ==========

const createPriceListSchema = z.object({
  name: z.string().min(1),
  level: z.enum(['CORPORATE', 'REGIONAL', 'LOCAL', 'PLANT']),
  orgUnitId: z.string().cuid().optional(),
  isActive: z.boolean().default(true),
});

router.post(
  '/price-lists',
  authenticate,
  requirePermission('price.write'),
  validate(createPriceListSchema),
  async (req, res, next) => {
    try {
      const { name, level, orgUnitId, isActive } = req.body;

      const priceList = await prisma.priceList.create({
        data: {
          organizationId: req.user!.organizationId,
          name,
          level: level as PriceLevel,
          orgUnitId,
          isActive,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'PriceList',
        priceList.id,
        null,
        priceList
      );

      res.status(201).json(priceList);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/price-lists', authenticate, async (req, res, next) => {
  try {
    const priceLists = await prisma.priceList.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
      include: {
        orgUnit: true,
        _count: {
          select: { priceItems: true },
        },
      },
    });

    res.json(priceLists);
  } catch (error) {
    next(error);
  }
});

router.get('/price-lists/:id', authenticate, async (req, res, next) => {
  try {
    const priceList = await prisma.priceList.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
      include: {
        priceItems: {
          include: {
            product: true,
          },
        },
        partPriceItems: {
          include: {
            part: {
              include: {
                product: true,
              },
            },
          },
        },
        orgUnit: true,
      },
    });

    if (!priceList) {
      throw new AppError('Price list not found', 404);
    }

    res.json(priceList);
  } catch (error) {
    next(error);
  }
});

router.put(
  '/price-lists/:id',
  authenticate,
  requirePermission('price.write'),
  validate(createPriceListSchema.partial()),
  async (req, res, next) => {
    try {
      const existingPriceList = await prisma.priceList.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!existingPriceList) {
        throw new AppError('Price list not found', 404);
      }

      const { level, ...updateData } = req.body;

      const priceList = await prisma.priceList.update({
        where: { id: req.params.id },
        data: {
          ...updateData,
          ...(level && { level: level as PriceLevel }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'PriceList',
        priceList.id,
        existingPriceList,
        priceList
      );

      res.json(priceList);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/price-lists/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const priceList = await prisma.priceList.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!priceList) {
        throw new AppError('Price list not found', 404);
      }

      await prisma.priceList.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'PriceList',
        priceList.id,
        priceList,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== PRICE ITEMS ==========

const createPriceItemSchema = z.object({
  priceListId: z.string().cuid(),
  productId: z.string().cuid(),
  currency: z.string().default('USD'),
  amount: z.number().positive(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  conditions: z.record(z.any()).optional(),
});

router.post(
  '/price-items',
  authenticate,
  requirePermission('price.write'),
  validate(createPriceItemSchema),
  async (req, res, next) => {
    try {
      const { priceListId, productId, currency, amount, startAt, endAt, conditions } = req.body;

      // Verify price list belongs to organization
      const priceList = await prisma.priceList.findFirst({
        where: {
          id: priceListId,
          organizationId: req.user!.organizationId,
        },
      });

      if (!priceList) {
        throw new AppError('Price list not found', 404);
      }

      const startDate = startAt ? new Date(startAt) : null;
      const endDate = endAt ? new Date(endAt) : null;

      // Find the previous price item for this product in this price list
      // that doesn't have an end date or has an end date after the new start date
      const previousPriceItem = await prisma.priceItem.findFirst({
        where: {
          productId,
          priceListId,
          OR: [
            { endAt: null },
            ...(startDate ? [{ endAt: { gte: startDate } }] : []),
          ],
        },
        orderBy: { startAt: 'desc' },
      });

      // Create the new price item
      const priceItem = await prisma.priceItem.create({
        data: {
          priceListId,
          productId,
          currency,
          amount,
          startAt: startDate,
          endAt: endDate,
          conditions: conditions || null,
        },
      });

      // Update the previous price item's end date to match the new start date
      if (previousPriceItem && startDate) {
        await prisma.priceItem.update({
          where: { id: previousPriceItem.id },
          data: { endAt: startDate },
        });

        await logAudit(
          req.user!.organizationId,
          req.user!.userId,
          'UPDATE',
          'PriceItem',
          previousPriceItem.id,
          previousPriceItem,
          { ...previousPriceItem, endAt: startDate }
        );
      }

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'PriceItem',
        priceItem.id,
        null,
        priceItem
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRICE_ITEM',
        'CREATE',
        priceItem.id,
        null,
        priceItem
      );

      res.status(201).json(priceItem);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/price-items', authenticate, async (req, res, next) => {
  try {
    const { priceListId, productId } = req.query;

    const priceItems = await prisma.priceItem.findMany({
      where: {
        priceList: {
          organizationId: req.user!.organizationId,
        },
        priceListId: priceListId as string | undefined,
        productId: productId as string | undefined,
      },
      include: {
        product: true,
        priceList: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(priceItems);
  } catch (error) {
    next(error);
  }
});

// Get the last price item for a product in a price list (for auto-populating start date)
router.get(
  '/price-items/last',
  authenticate,
  async (req, res, next) => {
    try {
      const { priceListId, productId } = req.query;

      if (!priceListId || !productId) {
        return res.json(null);
      }

      const lastPriceItem = await prisma.priceItem.findFirst({
        where: {
          productId: productId as string,
          priceListId: priceListId as string,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
        orderBy: { startAt: 'desc' },
      });

      res.json(lastPriceItem);
    } catch (error) {
      next(error);
    }
  }
);

// Get the last part price item for a part in a price list (for auto-populating start date)
router.get(
  '/part-price-items/last',
  authenticate,
  async (req, res, next) => {
    try {
      const { priceListId, partId } = req.query;

      if (!priceListId || !partId) {
        return res.json(null);
      }

      const lastPartPriceItem = await prisma.partPriceItem.findFirst({
        where: {
          partId: partId as string,
          priceListId: priceListId as string,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
        orderBy: { startAt: 'desc' },
      });

      res.json(lastPartPriceItem);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/price-items/:id', authenticate, async (req, res, next) => {
  try {
    const priceItem = await prisma.priceItem.findFirst({
      where: {
        id: req.params.id,
        priceList: {
          organizationId: req.user!.organizationId,
        },
      },
      include: {
        product: true,
        priceList: true,
      },
    });

    if (!priceItem) {
      throw new AppError('Price item not found', 404);
    }

    res.json(priceItem);
  } catch (error) {
    next(error);
  }
});

router.put(
  '/price-items/:id',
  authenticate,
  requirePermission('price.write'),
  validate(createPriceItemSchema.partial()),
  async (req, res, next) => {
    try {
      const existingPriceItem = await prisma.priceItem.findFirst({
        where: {
          id: req.params.id,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
      });

      if (!existingPriceItem) {
        throw new AppError('Price item not found', 404);
      }

      const { priceListId, productId, startAt, endAt, ...updateData } = req.body;

      const priceItem = await prisma.priceItem.update({
        where: { id: req.params.id },
        data: {
          ...updateData,
          ...(startAt !== undefined && { startAt: startAt ? new Date(startAt) : null }),
          ...(endAt !== undefined && { endAt: endAt ? new Date(endAt) : null }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'PriceItem',
        priceItem.id,
        existingPriceItem,
        priceItem
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRICE_ITEM',
        'UPDATE',
        priceItem.id,
        existingPriceItem,
        priceItem
      );

      res.json(priceItem);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/price-items/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const priceItem = await prisma.priceItem.findFirst({
        where: {
          id: req.params.id,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
      });

      if (!priceItem) {
        throw new AppError('Price item not found', 404);
      }

      await prisma.priceItem.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'PriceItem',
        priceItem.id,
        priceItem,
        null
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRICE_ITEM',
        'DELETE',
        priceItem.id,
        priceItem,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== ADDERS ==========

const createAdderSchema = z.object({
  key: z.string().min(1),
  description: z.string().optional(),
  calculation: z.enum(['ABSOLUTE', 'PCT']),
  value: z.number(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  conditions: z.record(z.any()).optional(),
});

router.post(
  '/adders',
  authenticate,
  requirePermission('price.write'),
  validate(createAdderSchema),
  async (req, res, next) => {
    try {
      const { key, description, calculation, value, startAt, endAt, conditions } = req.body;

      const adder = await prisma.priceAdder.create({
        data: {
          organizationId: req.user!.organizationId,
          key,
          description,
          calculation: calculation as CalculationType,
          value,
          startAt: startAt ? new Date(startAt) : null,
          endAt: endAt ? new Date(endAt) : null,
          conditions: conditions || null,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'PriceAdder',
        adder.id,
        null,
        adder
      );

      res.status(201).json(adder);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/adders', authenticate, async (req, res, next) => {
  try {
    const adders = await prisma.priceAdder.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(adders);
  } catch (error) {
    next(error);
  }
});

// ========== BUNDLES ==========

const createBundleSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  rules: z.object({
    components: z.array(
      z.object({
        sku: z.string(),
        qty: z.number(),
      })
    ),
    bundlePrice: z.number().optional(),
    allocation: z.enum(['proportional', 'fixed']).optional(),
  }),
});

router.post(
  '/bundles',
  authenticate,
  requirePermission('price.write'),
  validate(createBundleSchema),
  async (req, res, next) => {
    try {
      const { code, name, startAt, endAt, rules } = req.body;

      const bundle = await prisma.bundle.create({
        data: {
          organizationId: req.user!.organizationId,
          code,
          name,
          startAt: startAt ? new Date(startAt) : null,
          endAt: endAt ? new Date(endAt) : null,
          rules,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'Bundle',
        bundle.id,
        null,
        bundle
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'BUNDLE',
        'CREATE',
        bundle.id,
        null,
        bundle
      );

      res.status(201).json(bundle);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/bundles', authenticate, async (req, res, next) => {
  try {
    const bundles = await prisma.bundle.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(bundles);
  } catch (error) {
    next(error);
  }
});

router.get('/bundles/:id', authenticate, async (req, res, next) => {
  try {
    const bundle = await prisma.bundle.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
    });

    if (!bundle) {
      throw new AppError('Bundle not found', 404);
    }

    res.json(bundle);
  } catch (error) {
    next(error);
  }
});

router.put(
  '/bundles/:id',
  authenticate,
  requirePermission('price.write'),
  validate(createBundleSchema.partial()),
  async (req, res, next) => {
    try {
      const existingBundle = await prisma.bundle.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!existingBundle) {
        throw new AppError('Bundle not found', 404);
      }

      const { code, name, startAt, endAt, rules } = req.body;

      // Check for code uniqueness if code is being updated
      if (code && code !== existingBundle.code) {
        const duplicate = await prisma.bundle.findFirst({
          where: {
            organizationId: req.user!.organizationId,
            code,
            id: { not: req.params.id },
          },
        });

        if (duplicate) {
          throw new AppError('Bundle with this code already exists', 409);
        }
      }

      const bundle = await prisma.bundle.update({
        where: { id: req.params.id },
        data: {
          ...(code && { code }),
          ...(name && { name }),
          ...(startAt !== undefined && { startAt: startAt ? new Date(startAt) : null }),
          ...(endAt !== undefined && { endAt: endAt ? new Date(endAt) : null }),
          ...(rules && { rules }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'Bundle',
        bundle.id,
        existingBundle,
        bundle
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'BUNDLE',
        'UPDATE',
        bundle.id,
        existingBundle,
        bundle
      );

      res.json(bundle);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/bundles/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const bundle = await prisma.bundle.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.user!.organizationId,
        },
      });

      if (!bundle) {
        throw new AppError('Bundle not found', 404);
      }

      await prisma.bundle.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'Bundle',
        bundle.id,
        bundle,
        null
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'BUNDLE',
        'DELETE',
        bundle.id,
        bundle,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== PART PRICE ITEMS ==========

const createPartPriceItemSchema = z.object({
  priceListId: z.string().cuid(),
  partId: z.string().cuid(),
  currency: z.string().default('USD'),
  amount: z.number().positive(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  conditions: z.record(z.any()).optional(),
});

router.post(
  '/part-price-items',
  authenticate,
  requirePermission('price.write'),
  validate(createPartPriceItemSchema),
  async (req, res, next) => {
    try {
      const { priceListId, partId, currency, amount, startAt, endAt, conditions } = req.body;

      // Verify price list belongs to organization
      const priceList = await prisma.priceList.findFirst({
        where: {
          id: priceListId,
          organizationId: req.user!.organizationId,
        },
      });

      if (!priceList) {
        throw new AppError('Price list not found', 404);
      }

      // Verify part exists
      const part = await prisma.productPart.findFirst({
        where: { id: partId },
        include: {
          product: true,
        },
      });

      if (!part) {
        throw new AppError('Part not found', 404);
      }

      // Verify part's product belongs to organization
      if (part.product.organizationId !== req.user!.organizationId) {
        throw new AppError('Part does not belong to your organization', 403);
      }

      const startDate = startAt ? new Date(startAt) : null;
      const endDate = endAt ? new Date(endAt) : null;

      // Find the previous part price item for this part in this price list
      // that doesn't have an end date or has an end date after the new start date
      const previousPartPriceItem = await prisma.partPriceItem.findFirst({
        where: {
          partId,
          priceListId,
          OR: [
            { endAt: null },
            ...(startDate ? [{ endAt: { gte: startDate } }] : []),
          ],
        },
        orderBy: { startAt: 'desc' },
      });

      // Create the new part price item
      const priceItem = await prisma.partPriceItem.create({
        data: {
          priceListId,
          partId,
          currency,
          amount,
          startAt: startDate,
          endAt: endDate,
          conditions: conditions || null,
        },
      });

      // Update the previous part price item's end date to match the new start date
      if (previousPartPriceItem && startDate) {
        await prisma.partPriceItem.update({
          where: { id: previousPartPriceItem.id },
          data: { endAt: startDate },
        });

        await logAudit(
          req.user!.organizationId,
          req.user!.userId,
          'UPDATE',
          'PartPriceItem',
          previousPartPriceItem.id,
          previousPartPriceItem,
          { ...previousPartPriceItem, endAt: startDate }
        );
      }

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'PartPriceItem',
        priceItem.id,
        null,
        priceItem
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRICE_ITEM', // Part price items are also PRICE_ITEM kind
        'CREATE',
        priceItem.id,
        null,
        priceItem
      );

      res.status(201).json(priceItem);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/part-price-items', authenticate, async (req, res, next) => {
  try {
    const { priceListId, partId, productId } = req.query;

    const where: any = {
      priceList: {
        organizationId: req.user!.organizationId,
      },
    };

    if (priceListId) where.priceListId = priceListId as string;
    if (partId) where.partId = partId as string;
    if (productId) {
      where.part = {
        productId: productId as string,
      };
    }

    const priceItems = await prisma.partPriceItem.findMany({
      where,
      include: {
        part: {
          include: {
            product: true,
          },
        },
        priceList: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(priceItems);
  } catch (error) {
    next(error);
  }
});

router.get('/part-price-items/:id', authenticate, async (req, res, next) => {
  try {
    const priceItem = await prisma.partPriceItem.findFirst({
      where: {
        id: req.params.id,
        priceList: {
          organizationId: req.user!.organizationId,
        },
      },
      include: {
        part: {
          include: {
            product: true,
          },
        },
        priceList: true,
      },
    });

    if (!priceItem) {
      throw new AppError('Part price item not found', 404);
    }

    res.json(priceItem);
  } catch (error) {
    next(error);
  }
});

router.put(
  '/part-price-items/:id',
  authenticate,
  requirePermission('price.write'),
  validate(createPartPriceItemSchema.partial()),
  async (req, res, next) => {
    try {
      const existingPriceItem = await prisma.partPriceItem.findFirst({
        where: {
          id: req.params.id,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
      });

      if (!existingPriceItem) {
        throw new AppError('Part price item not found', 404);
      }

      const { startAt, endAt, ...updateData } = req.body;

      const priceItem = await prisma.partPriceItem.update({
        where: { id: req.params.id },
        data: {
          ...updateData,
          ...(startAt !== undefined && { startAt: startAt ? new Date(startAt) : null }),
          ...(endAt !== undefined && { endAt: endAt ? new Date(endAt) : null }),
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'UPDATE',
        'PartPriceItem',
        priceItem.id,
        existingPriceItem,
        priceItem
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRICE_ITEM', // Part price items are also PRICE_ITEM kind
        'UPDATE',
        priceItem.id,
        existingPriceItem,
        priceItem
      );

      res.json(priceItem);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/part-price-items/:id',
  authenticate,
  requirePermission('price.write'),
  async (req, res, next) => {
    try {
      const priceItem = await prisma.partPriceItem.findFirst({
        where: {
          id: req.params.id,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
      });

      if (!priceItem) {
        throw new AppError('Part price item not found', 404);
      }

      await prisma.partPriceItem.delete({
        where: { id: req.params.id },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'DELETE',
        'PartPriceItem',
        priceItem.id,
        priceItem,
        null
      );

      // Capture change to active draft version if one exists
      await captureChangeToActiveDraft(
        req.user!.userId,
        req.user!.organizationId,
        'PRICE_ITEM', // Part price items are also PRICE_ITEM kind
        'DELETE',
        priceItem.id,
        priceItem,
        null
      );

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ========== PRICE HISTORY ==========

router.get(
  '/price-items/:id/history',
  authenticate,
  async (req, res, next) => {
    try {
      const priceItem = await prisma.priceItem.findFirst({
        where: {
          id: req.params.id,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
        include: {
          product: true,
        },
      });

      if (!priceItem) {
        throw new AppError('Price item not found', 404);
      }

      // Get all price items for the same product in the same price list
      // Ordered by start date to show validity periods
      const allPriceItems = await prisma.priceItem.findMany({
        where: {
          productId: priceItem.productId,
          priceListId: priceItem.priceListId,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
        orderBy: [
          { startAt: 'asc' },
          { createdAt: 'asc' },
        ],
        include: {
          product: true,
        },
      });

      // Get audit logs to track who made changes
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          organizationId: req.user!.organizationId,
          entityType: 'PriceItem',
          entityId: { in: allPriceItems.map((item) => item.id) },
        },
        orderBy: { timestamp: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      });

      // Create a map of entityId -> latest audit log
      const auditMap = new Map<string, typeof auditLogs[0]>();
      for (const log of auditLogs) {
        if (!auditMap.has(log.entityId)) {
          auditMap.set(log.entityId, log);
        }
      }

      // Build history based on validity periods
      const history = allPriceItems.map((item) => {
        const auditLog = auditMap.get(item.id);
        return {
          id: item.id,
          startAt: item.startAt,
          endAt: item.endAt,
          amount: parseFloat(item.amount.toString()),
          currency: item.currency,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          actor: auditLog?.actor || null,
          action: auditLog?.action || 'UNKNOWN',
        };
      });

      // Get current price (the one without an end date or with end date in the future)
      const now = new Date();
      const currentPriceItem = allPriceItems.find(
        (item) => !item.endAt || new Date(item.endAt) >= now
      );

      res.json({
        priceItem: {
          id: priceItem.id,
          product: priceItem.product,
          currentAmount: currentPriceItem
            ? parseFloat(currentPriceItem.amount.toString())
            : parseFloat(priceItem.amount.toString()),
          currency: priceItem.currency,
        },
        history,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/part-price-items/:id/history',
  authenticate,
  async (req, res, next) => {
    try {
      const partPriceItem = await prisma.partPriceItem.findFirst({
        where: {
          id: req.params.id,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
        include: {
          part: {
            include: {
              product: true,
            },
          },
        },
      });

      if (!partPriceItem) {
        throw new AppError('Part price item not found', 404);
      }

      // Get all part price items for the same part in the same price list
      // Ordered by start date to show validity periods
      const allPartPriceItems = await prisma.partPriceItem.findMany({
        where: {
          partId: partPriceItem.partId,
          priceListId: partPriceItem.priceListId,
          priceList: {
            organizationId: req.user!.organizationId,
          },
        },
        orderBy: [
          { startAt: 'asc' },
          { createdAt: 'asc' },
        ],
        include: {
          part: {
            include: {
              product: true,
            },
          },
        },
      });

      // Get audit logs to track who made changes
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          organizationId: req.user!.organizationId,
          entityType: 'PartPriceItem',
          entityId: { in: allPartPriceItems.map((item) => item.id) },
        },
        orderBy: { timestamp: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      });

      // Create a map of entityId -> latest audit log
      const auditMap = new Map<string, typeof auditLogs[0]>();
      for (const log of auditLogs) {
        if (!auditMap.has(log.entityId)) {
          auditMap.set(log.entityId, log);
        }
      }

      // Build history based on validity periods
      const history = allPartPriceItems.map((item) => {
        const auditLog = auditMap.get(item.id);
        return {
          id: item.id,
          startAt: item.startAt,
          endAt: item.endAt,
          amount: parseFloat(item.amount.toString()),
          currency: item.currency,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          actor: auditLog?.actor || null,
          action: auditLog?.action || 'UNKNOWN',
        };
      });

      // Get current price (the one without an end date or with end date in the future)
      const now = new Date();
      const currentPartPriceItem = allPartPriceItems.find(
        (item) => !item.endAt || new Date(item.endAt) >= now
      );

      res.json({
        priceItem: {
          id: partPriceItem.id,
          part: partPriceItem.part,
          currentAmount: currentPartPriceItem
            ? parseFloat(currentPartPriceItem.amount.toString())
            : parseFloat(partPriceItem.amount.toString()),
          currency: partPriceItem.currency,
        },
        history,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

