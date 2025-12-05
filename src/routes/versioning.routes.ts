import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import * as versioningService from '../services/versioning.service';
import { logAudit } from '../services/audit.service';

const router = Router();

// ========== PRICE BOOKS ==========

const createPriceBookSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

router.post(
  '/price-books',
  authenticate,
  requirePermission('release.manage'),
  validate(createPriceBookSchema),
  async (req, res, next) => {
    try {
      const { name, description } = req.body;

      const priceBook = await versioningService.createPriceBook(
        req.user!.organizationId,
        name,
        description
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'PriceBook',
        priceBook.id,
        null,
        priceBook
      );

      res.status(201).json(priceBook);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/price-books', authenticate, async (req, res, next) => {
  try {
    const priceBooks = await versioningService.getPriceBooks(req.user!.organizationId);
    res.json(priceBooks);
  } catch (error) {
    next(error);
  }
});

router.get('/price-books/:id', authenticate, async (req, res, next) => {
  try {
    const priceBook = await versioningService.getPriceBookById(req.params.id);
    res.json(priceBook);
  } catch (error) {
    next(error);
  }
});

// ========== VERSIONS ==========

const createVersionSchema = z.object({
  priceBookId: z.string().cuid(),
  notes: z.string().optional(),
});

router.post(
  '/versions',
  authenticate,
  requirePermission('release.manage'),
  validate(createVersionSchema),
  async (req, res, next) => {
    try {
      const { priceBookId, notes } = req.body;

      const version = await versioningService.createVersion(
        priceBookId,
        req.user!.userId,
        notes
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'PriceBookVersion',
        version.id,
        null,
        version
      );

      res.status(201).json(version);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/versions/:id', authenticate, async (req, res, next) => {
  try {
    const version = await versioningService.getVersion(req.params.id);
    res.json(version);
  } catch (error) {
    next(error);
  }
});

// ========== CHANGES ==========

const addChangeSchema = z.object({
  versionId: z.string().cuid(),
  kind: z.enum(['PRICE_ITEM', 'ADDER', 'BUNDLE']),
  changeType: z.enum(['CREATE', 'UPDATE', 'DELETE']),
  entityId: z.string().cuid(),
  before: z.any().optional(),
  after: z.any().optional(),
});

router.post(
  '/changes',
  authenticate,
  requirePermission('release.manage'),
  validate(addChangeSchema),
  async (req, res, next) => {
    try {
      const { versionId, kind, changeType, entityId, before, after } = req.body;

      const change = await versioningService.addChange(
        versionId,
        kind,
        changeType,
        entityId,
        before,
        after
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'PriceBookChange',
        change.id,
        null,
        change
      );

      res.status(201).json(change);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/versions/:id/changes', authenticate, async (req, res, next) => {
  try {
    const changes = await versioningService.getVersionChanges(req.params.id);
    res.json(changes);
  } catch (error) {
    next(error);
  }
});

// ========== STAGE ==========

router.post(
  '/versions/:id/stage',
  authenticate,
  requirePermission('release.manage'),
  async (req, res, next) => {
    try {
      const version = await versioningService.stageVersion(req.params.id);

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'STAGE',
        'PriceBookVersion',
        version.id,
        { status: 'DRAFT' },
        { status: 'STAGED' }
      );

      res.json(version);
    } catch (error) {
      next(error);
    }
  }
);

// ========== RELEASE ==========

const releaseSchema = z.object({
  scheduledAt: z.string().datetime().optional(),
});

router.post(
  '/versions/:id/release',
  authenticate,
  requirePermission('release.manage'),
  validate(releaseSchema),
  async (req, res, next) => {
    try {
      const { scheduledAt } = req.body;

      const release = await versioningService.releaseVersion(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId,
        scheduledAt ? new Date(scheduledAt) : undefined
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'RELEASE',
        'PriceBookVersion',
        req.params.id,
        null,
        release
      );

      res.json(release);
    } catch (error) {
      next(error);
    }
  }
);

// ========== ROLLBACK ==========

router.post(
  '/versions/:id/rollback',
  authenticate,
  requirePermission('release.manage'),
  async (req, res, next) => {
    try {
      const release = await versioningService.rollbackVersion(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'ROLLBACK',
        'PriceBookVersion',
        req.params.id,
        null,
        release
      );

      res.json(release);
    } catch (error) {
      next(error);
    }
  }
);

// ========== RELEASES ==========

router.get('/releases', authenticate, async (req, res, next) => {
  try {
    const releases = await versioningService.getReleases(req.user!.organizationId);
    res.json(releases);
  } catch (error) {
    next(error);
  }
});

router.get('/releases/:id', authenticate, async (req, res, next) => {
  try {
    const release = await versioningService.getRelease(req.params.id);
    res.json(release);
  } catch (error) {
    next(error);
  }
});

export default router;

