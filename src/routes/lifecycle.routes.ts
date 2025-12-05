import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import * as lifecycleService from '../services/lifecycle.service';
import { logAudit } from '../services/audit.service';

const router = Router();

// ========== LIFECYCLE CONFIGS ==========

const createLifecycleConfigSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  isDefault: z.boolean().default(false),
});

router.post(
  '/lifecycle-configs',
  authenticate,
  requirePermission('release.manage'),
  validate(createLifecycleConfigSchema),
  async (req, res, next) => {
    try {
      const { name, description, isDefault } = req.body;

      const config = await lifecycleService.createLifecycleConfig(
        req.user!.organizationId,
        name,
        description,
        isDefault
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'LifecycleConfig',
        config.id,
        null,
        config
      );

      res.status(201).json(config);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/lifecycle-configs', authenticate, async (req, res, next) => {
  try {
    const configs = await lifecycleService.getLifecycleConfigs(req.user!.organizationId);
    res.json(configs);
  } catch (error) {
    next(error);
  }
});

router.get('/lifecycle-configs/:id', authenticate, async (req, res, next) => {
  try {
    const config = await lifecycleService.getLifecycleConfigById(
      req.params.id,
      req.user!.organizationId
    );
    res.json(config);
  } catch (error) {
    next(error);
  }
});

router.get('/lifecycle-configs/default', authenticate, async (req, res, next) => {
  try {
    const config = await lifecycleService.getDefaultLifecycleConfig(req.user!.organizationId);
    res.json(config);
  } catch (error) {
    next(error);
  }
});

// ========== LIFECYCLE STAGES ==========

const createStageSchema = z.object({
  lifecycleConfigId: z.string().cuid(),
  name: z.string().min(1),
  key: z.string().min(1),
  order: z.number().int().min(0),
  description: z.string().optional(),
  isInitial: z.boolean().default(false),
  isFinal: z.boolean().default(false),
  requiresApproval: z.boolean().default(false),
});

router.post(
  '/lifecycle-stages',
  authenticate,
  requirePermission('release.manage'),
  validate(createStageSchema),
  async (req, res, next) => {
    try {
      const { lifecycleConfigId, name, key, order, description, isInitial, isFinal, requiresApproval } =
        req.body;

      const stage = await lifecycleService.createLifecycleStage(
        lifecycleConfigId,
        name,
        key,
        order,
        description,
        isInitial,
        isFinal,
        requiresApproval
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'LifecycleStage',
        stage.id,
        null,
        stage
      );

      res.status(201).json(stage);
    } catch (error) {
      next(error);
    }
  }
);

// ========== APPROVAL STEPS ==========

const createApprovalStepSchema = z.object({
  lifecycleConfigId: z.string().cuid(),
  stageId: z.string().cuid(),
  name: z.string().min(1),
  order: z.number().int().min(0),
  requiredRoleId: z.string().cuid().optional(),
  requiredPermission: z.string().optional(),
  minApprovers: z.number().int().min(1).default(1),
  allowSelfApproval: z.boolean().default(false),
  timeoutHours: z.number().int().positive().optional(),
  description: z.string().optional(),
});

router.post(
  '/approval-steps',
  authenticate,
  requirePermission('release.manage'),
  validate(createApprovalStepSchema),
  async (req, res, next) => {
    try {
      const {
        lifecycleConfigId,
        stageId,
        name,
        order,
        requiredRoleId,
        requiredPermission,
        minApprovers,
        allowSelfApproval,
        timeoutHours,
        description,
      } = req.body;

      const step = await lifecycleService.createApprovalStep(
        lifecycleConfigId,
        stageId,
        name,
        order,
        requiredRoleId,
        requiredPermission,
        minApprovers,
        allowSelfApproval,
        timeoutHours,
        description
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'ApprovalStep',
        step.id,
        null,
        step
      );

      res.status(201).json(step);
    } catch (error) {
      next(error);
    }
  }
);

// ========== LIFECYCLE TRANSITIONS ==========

const createTransitionSchema = z.object({
  lifecycleConfigId: z.string().cuid(),
  fromStageId: z.string().cuid(),
  toStageId: z.string().cuid(),
  requiresApproval: z.boolean().default(false),
  autoTransition: z.boolean().default(false),
  conditions: z.any().optional(),
});

router.post(
  '/lifecycle-transitions',
  authenticate,
  requirePermission('release.manage'),
  validate(createTransitionSchema),
  async (req, res, next) => {
    try {
      const { lifecycleConfigId, fromStageId, toStageId, requiresApproval, autoTransition, conditions } =
        req.body;

      const transition = await lifecycleService.createLifecycleTransition(
        lifecycleConfigId,
        fromStageId,
        toStageId,
        requiresApproval,
        autoTransition,
        conditions
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'LifecycleTransition',
        transition.id,
        null,
        transition
      );

      res.status(201).json(transition);
    } catch (error) {
      next(error);
    }
  }
);

// ========== VERSION TRANSITIONS ==========

router.post(
  '/versions/:id/transition',
  authenticate,
  requirePermission('release.manage'),
  validate(z.object({ targetStageId: z.string().cuid() })),
  async (req, res, next) => {
    try {
      const { targetStageId } = req.body;

      const version = await lifecycleService.transitionVersion(
        req.params.id,
        targetStageId,
        req.user!.userId,
        req.user!.organizationId
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'TRANSITION',
        'PriceBookVersion',
        version.id,
        null,
        { targetStageId }
      );

      res.json(version);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/versions/:id/next-stage', authenticate, async (req, res, next) => {
  try {
    const nextStageId = await lifecycleService.getNextStage(
      req.params.id,
      req.user!.organizationId
    );
    res.json({ nextStageId });
  } catch (error) {
    next(error);
  }
});

export default router;

