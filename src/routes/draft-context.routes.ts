import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import * as draftContextService from '../services/draft-context.service';

const router = Router();

// Get active draft version for user
router.get('/draft-context/active', authenticate, async (req, res, next) => {
  try {
    const versionId = await draftContextService.getActiveDraftVersion(
      req.user!.userId,
      req.user!.organizationId
    );

    res.json({ versionId });
  } catch (error) {
    next(error);
  }
});

// Set active draft version
router.post(
  '/draft-context/active',
  authenticate,
  validate(z.object({ versionId: z.string().cuid().optional().nullable() })),
  async (req, res, next) => {
    try {
      const { versionId } = req.body;

      await draftContextService.setActiveDraftVersion(
        req.user!.userId,
        req.user!.organizationId,
        versionId || null
      );

      res.json({ success: true, versionId: versionId || null });
    } catch (error) {
      next(error);
    }
  }
);

// Get all draft versions for selection
router.get('/draft-context/drafts', authenticate, async (req, res, next) => {
  try {
    const drafts = await draftContextService.getAllDraftVersions(
      req.user!.userId,
      req.user!.organizationId
    );

    res.json(drafts);
  } catch (error) {
    next(error);
  }
});

export default router;

