import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';

export const createLifecycleConfig = async (
  organizationId: string,
  name: string,
  description?: string,
  isDefault: boolean = false
) => {
  // If this is set as default, unset other defaults
  if (isDefault) {
    await prisma.lifecycleConfig.updateMany({
      where: {
        organizationId,
        isDefault: true,
      },
      data: { isDefault: false },
    });
  }

  return prisma.lifecycleConfig.create({
    data: {
      organizationId,
      name,
      description,
      isDefault,
    },
  });
};

export const getLifecycleConfigs = async (organizationId: string) => {
  return prisma.lifecycleConfig.findMany({
    where: { organizationId },
    include: {
      stages: {
        orderBy: { order: 'asc' },
        include: {
          approvalSteps: {
            orderBy: { order: 'asc' },
            include: {
              requiredRole: true,
            },
          },
        },
      },
      transitions: {
        include: {
          fromStage: true,
          toStage: true,
        },
      },
    },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
};

export const getLifecycleConfigById = async (id: string, organizationId: string) => {
  const config = await prisma.lifecycleConfig.findFirst({
    where: {
      id,
      organizationId,
    },
    include: {
      stages: {
        orderBy: { order: 'asc' },
        include: {
          approvalSteps: {
            orderBy: { order: 'asc' },
            include: {
              requiredRole: true,
            },
          },
        },
      },
      transitions: {
        include: {
          fromStage: true,
          toStage: true,
        },
      },
    },
  });

  if (!config) {
    throw new AppError('Lifecycle configuration not found', 404);
  }

  return config;
};

export const getDefaultLifecycleConfig = async (organizationId: string) => {
  return prisma.lifecycleConfig.findFirst({
    where: {
      organizationId,
      isDefault: true,
    },
    include: {
      stages: {
        orderBy: { order: 'asc' },
        include: {
          approvalSteps: {
            orderBy: { order: 'asc' },
            include: {
              requiredRole: true,
            },
          },
        },
      },
      transitions: {
        include: {
          fromStage: true,
          toStage: true,
        },
      },
    },
  });
};

export const createLifecycleStage = async (
  lifecycleConfigId: string,
  name: string,
  key: string,
  order: number,
  description?: string,
  isInitial: boolean = false,
  isFinal: boolean = false,
  requiresApproval: boolean = false
) => {
  // Validate unique key and order
  const existing = await prisma.lifecycleStage.findFirst({
    where: {
      lifecycleConfigId,
      OR: [
        { key },
        { order },
      ],
    },
  });

  if (existing) {
    throw new AppError(
      `Stage with key "${key}" or order ${order} already exists in this lifecycle`,
      400
    );
  }

  return prisma.lifecycleStage.create({
    data: {
      lifecycleConfigId,
      name,
      key,
      order,
      description,
      isInitial,
      isFinal,
      requiresApproval,
    },
  });
};

export const createApprovalStep = async (
  lifecycleConfigId: string,
  stageId: string,
  name: string,
  order: number,
  requiredRoleId?: string,
  requiredPermission?: string,
  minApprovers: number = 1,
  allowSelfApproval: boolean = false,
  timeoutHours?: number,
  description?: string
) => {
  // Validate unique order within stage
  const existing = await prisma.approvalStep.findFirst({
    where: {
      lifecycleConfigId,
      stageId,
      order,
    },
  });

  if (existing) {
    throw new AppError(
      `Approval step with order ${order} already exists in this stage`,
      400
    );
  }

  return prisma.approvalStep.create({
    data: {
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
    },
    include: {
      requiredRole: true,
    },
  });
};

export const createLifecycleTransition = async (
  lifecycleConfigId: string,
  fromStageId: string,
  toStageId: string,
  requiresApproval: boolean = false,
  autoTransition: boolean = false,
  conditions?: any
) => {
  // Validate unique transition
  const existing = await prisma.lifecycleTransition.findFirst({
    where: {
      lifecycleConfigId,
      fromStageId,
      toStageId,
    },
  });

  if (existing) {
    throw new AppError('This transition already exists', 400);
  }

  return prisma.lifecycleTransition.create({
    data: {
      lifecycleConfigId,
      fromStageId,
      toStageId,
      requiresApproval,
      autoTransition,
      conditions: conditions || null,
    },
    include: {
      fromStage: true,
      toStage: true,
    },
  });
};

export const getNextStage = async (
  versionId: string,
  organizationId: string
): Promise<string | null> => {
  const version = await prisma.priceBookVersion.findUnique({
    where: { id: versionId },
    include: {
      priceBook: {
        include: {
          lifecycleConfig: {
            include: {
              stages: {
                orderBy: { order: 'asc' },
              },
              transitions: true,
            },
          },
        },
      },
      currentStage: true,
      approvalSteps: {
        include: {
          approvalStep: true,
        },
      },
    },
  });

  if (!version || !version.priceBook.lifecycleConfig) {
    return null;
  }

  const config = version.priceBook.lifecycleConfig;
  const currentStage = version.currentStage;

  if (!currentStage) {
    // Find initial stage
    const initialStage = config.stages.find((s) => s.isInitial);
    return initialStage?.id || null;
  }

  // Find transitions from current stage
  const transitions = config.transitions.filter((t) => t.fromStageId === currentStage.id);

  // Check if all required approvals are done
  for (const transition of transitions) {
    if (transition.requiresApproval) {
      const stageApprovalSteps = config.stages
        .find((s) => s.id === transition.fromStageId)
        ?.approvalSteps || [];

      const allApproved = stageApprovalSteps.every((step) => {
        const versionStep = version.approvalSteps.find((vs) => vs.approvalStepId === step.id);
        return versionStep?.status === 'APPROVED';
      });

      if (allApproved || transition.autoTransition) {
        return transition.toStageId;
      }
    } else {
      return transition.toStageId;
    }
  }

  return null;
};

export const canTransitionVersion = async (
  versionId: string,
  targetStageId: string,
  userId: string,
  organizationId: string
): Promise<{ canTransition: boolean; reason?: string }> => {
  const version = await prisma.priceBookVersion.findUnique({
    where: { id: versionId },
    include: {
      priceBook: {
        include: {
          lifecycleConfig: {
            include: {
              stages: true,
              transitions: true,
            },
          },
        },
      },
      currentStage: true,
      approvalSteps: {
        include: {
          approvalStep: {
            include: {
              requiredRole: true,
            },
          },
        },
      },
    },
  });

  if (!version || !version.priceBook.lifecycleConfig) {
    return { canTransition: false, reason: 'No lifecycle configuration found' };
  }

  const currentStage = version.currentStage;
  if (!currentStage) {
    return { canTransition: false, reason: 'Version has no current stage' };
  }

  // Check if transition exists
  const transition = version.priceBook.lifecycleConfig.transitions.find(
    (t) => t.fromStageId === currentStage.id && t.toStageId === targetStageId
  );

  if (!transition) {
    return { canTransition: false, reason: 'Transition not allowed' };
  }

  // Check if approval is required
  if (transition.requiresApproval) {
    const targetStage = version.priceBook.lifecycleConfig.stages.find(
      (s) => s.id === targetStageId
    );

    if (targetStage?.requiresApproval) {
      // Check if all approval steps for current stage are completed
      const currentStageApprovalSteps = version.priceBook.lifecycleConfig.stages
        .find((s) => s.id === currentStage.id)
        ?.approvalSteps || [];

      const allApproved = currentStageApprovalSteps.every((step) => {
        const versionStep = version.approvalSteps.find((vs) => vs.approvalStepId === step.id);
        return versionStep?.status === 'APPROVED';
      });

      if (!allApproved) {
        return {
          canTransition: false,
          reason: 'All required approvals must be completed before transitioning',
        };
      }
    }
  }

  return { canTransition: true };
};

export const transitionVersion = async (
  versionId: string,
  targetStageId: string,
  userId: string,
  organizationId: string
) => {
  const check = await canTransitionVersion(versionId, targetStageId, userId, organizationId);

  if (!check.canTransition) {
    throw new AppError(check.reason || 'Cannot transition version', 400);
  }

  const targetStage = await prisma.lifecycleStage.findUnique({
    where: { id: targetStageId },
    include: {
      approvalSteps: {
        orderBy: { order: 'asc' },
      },
    },
  });

  if (!targetStage) {
    throw new AppError('Target stage not found', 404);
  }

  // Update version to new stage
  const version = await prisma.priceBookVersion.update({
    where: { id: versionId },
    data: { currentStageId: targetStageId },
    include: {
      priceBook: true,
    },
  });

  // If target stage requires approval, create approval step instances
  if (targetStage.requiresApproval && targetStage.approvalSteps.length > 0) {
    for (const step of targetStage.approvalSteps) {
      await prisma.versionApprovalStep.create({
        data: {
          versionId,
          approvalStepId: step.id,
          status: 'REQUESTED',
          requestedBy: userId,
        },
      });
    }
  }

  // Update version status based on stage
  let newStatus: 'DRAFT' | 'STAGED' | 'RELEASED' | 'ROLLED_BACK' = 'DRAFT';
  if (targetStage.key === 'STAGED' || targetStage.key === 'STAGE') {
    newStatus = 'STAGED';
  } else if (targetStage.key === 'RELEASED' || targetStage.isFinal) {
    newStatus = 'RELEASED';
  }

  await prisma.priceBookVersion.update({
    where: { id: versionId },
    data: { status: newStatus },
  });

  return version;
};

