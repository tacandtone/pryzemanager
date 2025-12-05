import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { ApprovalState } from '@prisma/client';

export const requestApproval = async (
  organizationId: string,
  subjectType: string,
  subjectId: string,
  requestedBy: string,
  comment?: string
) => {
  // Check if there's already a pending approval
  const existing = await prisma.approval.findFirst({
    where: {
      organizationId,
      subjectType,
      subjectId,
      state: 'REQUESTED',
    },
  });

  if (existing) {
    throw new AppError('An approval is already pending for this item', 400);
  }

  return prisma.approval.create({
    data: {
      organizationId,
      subjectType,
      subjectId,
      requestedBy,
      comment,
      state: 'REQUESTED',
    },
  });
};

export const getApproval = async (approvalId: string) => {
  return prisma.approval.findUnique({
    where: { id: approvalId },
    include: {
      version: {
        include: {
          priceBook: true,
          changes: true,
        },
      },
    },
  });
};

export const getPendingApprovals = async (organizationId: string) => {
  return prisma.approval.findMany({
    where: {
      organizationId,
      state: 'REQUESTED',
    },
    include: {
      version: {
        include: {
          priceBook: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const getApprovalsBySubject = async (
  organizationId: string,
  subjectType: string,
  subjectId: string
) => {
  return prisma.approval.findMany({
    where: {
      organizationId,
      subjectType,
      subjectId,
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const decideApproval = async (
  approvalId: string,
  decidedBy: string,
  state: ApprovalState,
  comment?: string
) => {
  const approval = await prisma.approval.findUnique({
    where: { id: approvalId },
  });

  if (!approval) {
    throw new AppError('Approval not found', 404);
  }

  if (approval.state !== 'REQUESTED') {
    throw new AppError('Approval has already been decided', 400);
  }

  if (state === 'REQUESTED') {
    throw new AppError('Invalid approval state', 400);
  }

  return prisma.approval.update({
    where: { id: approvalId },
    data: {
      state,
      decidedBy,
      decidedAt: new Date(),
      comment: comment || approval.comment,
    },
  });
};

export const approveApproval = async (
  approvalId: string,
  decidedBy: string,
  comment?: string
) => {
  return decideApproval(approvalId, decidedBy, 'APPROVED', comment);
};

export const rejectApproval = async (
  approvalId: string,
  decidedBy: string,
  comment?: string
) => {
  return decideApproval(approvalId, decidedBy, 'REJECTED', comment);
};

export const checkApprovalStatus = async (
  subjectType: string,
  subjectId: string
): Promise<boolean> => {
  const approval = await prisma.approval.findFirst({
    where: {
      subjectType,
      subjectId,
      state: 'APPROVED',
    },
  });

  return !!approval;
};

