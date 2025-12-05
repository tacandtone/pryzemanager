import { Router } from 'express';
import { z } from 'zod';
import { validateQuery } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import * as auditService from '../services/audit.service';

const router = Router();

const auditQuerySchema = z.object({
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  actorId: z.string().optional(),
  action: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  search: z.string().optional(),
  versionId: z.string().cuid().optional(),
  includeReleased: z.string().transform((val) => val === 'true').optional(),
  limit: z.string().regex(/^\d+$/).optional(),
  offset: z.string().regex(/^\d+$/).optional(),
});

router.get(
  '/audit',
  authenticate,
  requirePermission('audit.view'),
  validateQuery(auditQuerySchema),
  async (req, res, next) => {
    try {
      const {
        entityType,
        entityId,
        actorId,
        action,
        from,
        to,
        search,
        versionId,
        includeReleased,
        limit,
        offset,
      } = req.query;

      const filters: auditService.AuditLogFilters = {
        entityType: entityType as string | undefined,
        entityId: entityId as string | undefined,
        actorId: actorId as string | undefined,
        action: action as string | undefined,
        from: from ? new Date(from as string) : undefined,
        to: to ? new Date(to as string) : undefined,
        search: search as string | undefined,
        versionId: versionId as string | undefined,
        includeReleased: includeReleased === 'true',
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
      };

      const logs = await auditService.getAuditLogs(req.user!.organizationId, filters);

      res.json(logs);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/audit/:id', authenticate, requirePermission('audit.view'), async (req, res, next) => {
  try {
    const log = await auditService.getAuditLogById(req.params.id);
    res.json(log);
  } catch (error) {
    next(error);
  }
});

router.get(
  '/audit/entity/:entityType/:entityId',
  authenticate,
  requirePermission('audit.view'),
  async (req, res, next) => {
    try {
      const { entityType, entityId } = req.params;

      const history = await auditService.getEntityHistory(
        req.user!.organizationId,
        entityType,
        entityId
      );

      res.json(history);
    } catch (error) {
      next(error);
    }
  }
);

export default router;

