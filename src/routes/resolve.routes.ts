import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { resolvePrice } from '../services/pricing.service';

const router = Router();

const resolveSchema = z.object({
  productId: z.string().cuid(),
  orgUnitId: z.string().cuid().optional(),
  marketId: z.string().cuid().optional(),
  segmentId: z.string().cuid().optional(),
  plantId: z.string().cuid().optional(),
  locale: z.string().optional(),
  at: z.string().datetime().optional(),
});

router.post(
  '/resolve',
  authenticate,
  requirePermission('price.read'),
  validate(resolveSchema),
  async (req, res, next) => {
    try {
      const { productId, orgUnitId, marketId, segmentId, plantId, locale, at } = req.body;

      const price = await resolvePrice({
        productId,
        organizationId: req.user!.organizationId,
        orgUnitId,
        marketId,
        segmentId,
        plantId,
        locale,
        at: at ? new Date(at) : undefined,
      });

      if (!price) {
        return res.status(404).json({ error: 'No price found for the given criteria' });
      }

      res.json(price);
    } catch (error) {
      next(error);
    }
  }
);

export default router;

