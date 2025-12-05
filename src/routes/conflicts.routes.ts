import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import * as conflictService from '../services/conflict-detection.service';
import prisma from '../config/database';

const router = Router();

// Get conflicts for a draft version
router.get('/versions/:id/conflicts', authenticate, async (req, res, next) => {
  try {
    const version = await prisma.priceBookVersion.findUnique({
      where: { id: req.params.id },
      include: {
        priceBook: true,
      },
    });

    if (!version) {
      return res.status(404).json({ error: 'Version not found' });
    }

    // Verify user has access to this version's organization
    if (version.priceBook.organizationId !== req.user!.organizationId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const conflicts = await conflictService.getConflicts(req.params.id);
    res.json(conflicts);
  } catch (error) {
    next(error);
  }
});

// Resolve conflicts and update draft version
router.post(
  '/versions/:id/resolve-conflicts',
  authenticate,
  validate(
    z.object({
      baseVersionId: z.string().cuid(),
      resolutions: z.array(
        z.object({
          entityId: z.string(),
          kind: z.enum(['PRICE_ITEM', 'ADDER', 'BUNDLE']),
          resolution: z.enum(['KEEP_DRAFT', 'USE_BASE']),
        })
      ),
    })
  ),
  async (req, res, next) => {
    try {
      const version = await prisma.priceBookVersion.findUnique({
        where: { id: req.params.id },
        include: {
          priceBook: true,
        },
      });

      if (!version) {
        return res.status(404).json({ error: 'Version not found' });
      }

      // Verify user has access to this version's organization
      if (version.priceBook.organizationId !== req.user!.organizationId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      await conflictService.resolveConflictsAndUpdate(
        req.params.id,
        req.body.baseVersionId,
        req.body.resolutions
      );

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

