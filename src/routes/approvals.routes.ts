import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import * as approvalService from '../services/approval.service';
import { logAudit } from '../services/audit.service';

const router = Router();

// Request approval
const requestApprovalSchema = z.object({
  subjectType: z.string().min(1),
  subjectId: z.string().cuid(),
  comment: z.string().optional(),
});

router.post(
  '/approvals',
  authenticate,
  requirePermission('release.manage'),
  validate(requestApprovalSchema),
  async (req, res, next) => {
    try {
      const { subjectType, subjectId, comment } = req.body;

      const approval = await approvalService.requestApproval(
        req.user!.organizationId,
        subjectType,
        subjectId,
        req.user!.userId,
        comment
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'REQUEST_APPROVAL',
        'Approval',
        approval.id,
        null,
        approval
      );

      res.status(201).json(approval);
    } catch (error) {
      next(error);
    }
  }
);

// Get pending approvals
router.get('/approvals/pending', authenticate, async (req, res, next) => {
  try {
    const approvals = await approvalService.getPendingApprovals(req.user!.organizationId);
    res.json(approvals);
  } catch (error) {
    next(error);
  }
});

// Get approval by ID
router.get('/approvals/:id', authenticate, async (req, res, next) => {
  try {
    const approval = await approvalService.getApproval(req.params.id);
    res.json(approval);
  } catch (error) {
    next(error);
  }
});

// Approve
const decideSchema = z.object({
  comment: z.string().optional(),
});

router.post(
  '/approvals/:id/approve',
  authenticate,
  requirePermission('release.manage'),
  validate(decideSchema),
  async (req, res, next) => {
    try {
      const { comment } = req.body;

      const approval = await approvalService.approveApproval(
        req.params.id,
        req.user!.userId,
        comment
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'APPROVE',
        'Approval',
        approval.id,
        { state: 'REQUESTED' },
        { state: 'APPROVED' }
      );

      res.json(approval);
    } catch (error) {
      next(error);
    }
  }
);

// Reject
router.post(
  '/approvals/:id/reject',
  authenticate,
  requirePermission('release.manage'),
  validate(decideSchema),
  async (req, res, next) => {
    try {
      const { comment } = req.body;

      const approval = await approvalService.rejectApproval(
        req.params.id,
        req.user!.userId,
        comment
      );

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'REJECT',
        'Approval',
        approval.id,
        { state: 'REQUESTED' },
        { state: 'REJECTED' }
      );

      res.json(approval);
    } catch (error) {
      next(error);
    }
  }
);

export default router;

