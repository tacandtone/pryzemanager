import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { logAudit } from '../services/audit.service';
import { ApprovalState } from '@prisma/client';
import { checkPermission } from '../services/rbac.service';

const router = Router();

// Get approval steps for a version
router.get('/versions/:id/approval-steps', authenticate, async (req, res, next) => {
  try {
    const version = await prisma.priceBookVersion.findUnique({
      where: { id: req.params.id },
      include: {
        approvalSteps: {
          include: {
            approvalStep: {
              include: {
                requiredRole: true,
                stage: true,
              },
            },
          },
          orderBy: {
            approvalStep: {
              order: 'asc',
            },
          },
        },
        currentStage: {
          include: {
            approvalSteps: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });

    if (!version) {
      throw new AppError('Version not found', 404);
    }

    res.json({
      version,
      approvalSteps: version.approvalSteps,
      currentStage: version.currentStage,
    });
  } catch (error) {
    next(error);
  }
});

// Approve an approval step
router.post(
  '/versions/:id/approval-steps/:stepId/approve',
  authenticate,
  validate(z.object({ comment: z.string().optional() })),
  async (req, res, next) => {
    try {
      const version = await prisma.priceBookVersion.findUnique({
        where: { id: req.params.id },
        include: {
          approvalSteps: {
            include: {
              approvalStep: {
                include: {
                  requiredRole: true,
                },
              },
            },
          },
          priceBook: {
            include: {
              organization: true,
            },
          },
        },
      });

      if (!version) {
        throw new AppError('Version not found', 404);
      }

      const versionStep = version.approvalSteps.find(
        (vs) => vs.approvalStepId === req.params.stepId
      );

      if (!versionStep) {
        throw new AppError('Approval step not found', 404);
      }

      if (versionStep.status !== 'REQUESTED') {
        throw new AppError('Approval step has already been decided', 400);
      }

      // Check permissions
      const approvalStep = versionStep.approvalStep;
      if (approvalStep.requiredRoleId) {
        // Check if user has the required role
        const hasRole = await prisma.userRoleAssignment.findFirst({
          where: {
            userId: req.user!.userId,
            roleId: approvalStep.requiredRoleId,
            orgUnit: {
              organizationId: req.user!.organizationId,
            },
          },
        });

        if (!hasRole) {
          throw new AppError('You do not have the required role to approve this step', 403);
        }
      }

      if (approvalStep.requiredPermission) {
        const hasPermission = await checkPermission(
          req.user!.userId,
          req.user!.organizationId,
          approvalStep.requiredPermission
        );

        if (!hasPermission) {
          throw new AppError(
            'You do not have the required permission to approve this step',
            403
          );
        }
      }

      // Check self-approval
      if (!approvalStep.allowSelfApproval && version.createdBy === req.user!.userId) {
        throw new AppError('Self-approval is not allowed for this step', 400);
      }

      // Update approval step
      const updated = await prisma.versionApprovalStep.update({
        where: { id: versionStep.id },
        data: {
          status: 'APPROVED',
          completedBy: req.user!.userId,
          completedAt: new Date(),
          comment: req.body.comment || versionStep.comment,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'APPROVE',
        'VersionApprovalStep',
        updated.id,
        { status: 'REQUESTED' },
        { status: 'APPROVED' }
      );

      res.json(updated);
    } catch (error) {
      next(error);
    }
  }
);

// Reject an approval step
router.post(
  '/versions/:id/approval-steps/:stepId/reject',
  authenticate,
  validate(z.object({ comment: z.string().optional() })),
  async (req, res, next) => {
    try {
      const version = await prisma.priceBookVersion.findUnique({
        where: { id: req.params.id },
        include: {
          approvalSteps: {
            include: {
              approvalStep: true,
            },
          },
        },
      });

      if (!version) {
        throw new AppError('Version not found', 404);
      }

      const versionStep = version.approvalSteps.find(
        (vs) => vs.approvalStepId === req.params.stepId
      );

      if (!versionStep) {
        throw new AppError('Approval step not found', 404);
      }

      if (versionStep.status !== 'REQUESTED') {
        throw new AppError('Approval step has already been decided', 400);
      }

      // Update approval step
      const updated = await prisma.versionApprovalStep.update({
        where: { id: versionStep.id },
        data: {
          status: 'REJECTED',
          completedBy: req.user!.userId,
          completedAt: new Date(),
          comment: req.body.comment || versionStep.comment,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'REJECT',
        'VersionApprovalStep',
        updated.id,
        { status: 'REQUESTED' },
        { status: 'REJECTED' }
      );

      res.json(updated);
    } catch (error) {
      next(error);
    }
  }
);

export default router;

