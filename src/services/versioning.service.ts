import prisma from '../config/database';
import { releaseQueue } from '../config/redis';
import { AppError } from '../middleware/errorHandler';
import { ChangeKind, ChangeType } from '@prisma/client';
import { markDraftVersionsForUpdate } from './conflict-detection.service';

export const createPriceBook = async (
  organizationId: string,
  name: string,
  description?: string
) => {
  return prisma.priceBook.create({
    data: {
      organizationId,
      name,
      description,
    },
  });
};

export const getPriceBooks = async (organizationId: string) => {
  return prisma.priceBook.findMany({
    where: { organizationId },
    include: {
      versions: {
        orderBy: { version: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const getPriceBookById = async (id: string) => {
  return prisma.priceBook.findUnique({
    where: { id },
    include: {
      versions: {
        orderBy: { version: 'desc' },
      },
    },
  });
};

export const createVersion = async (
  priceBookId: string,
  createdBy: string,
  notes?: string
) => {
  const latestVersion = await prisma.priceBookVersion.findFirst({
    where: { priceBookId },
    orderBy: { version: 'desc' },
  });

  const nextVersion = (latestVersion?.version || 0) + 1;

  // Find the latest RELEASED version to use as base
  const latestReleasedVersion = await prisma.priceBookVersion.findFirst({
    where: {
      priceBookId,
      status: 'RELEASED',
    },
    orderBy: { version: 'desc' },
  });

  // Get price book with lifecycle config
  const priceBook = await prisma.priceBook.findUnique({
    where: { id: priceBookId },
    include: {
      lifecycleConfig: {
        include: {
          stages: {
            orderBy: { order: 'asc' },
            include: {
              approvalSteps: {
                orderBy: { order: 'asc' },
              },
            },
          },
        },
      },
    },
  });

  // Find initial stage if lifecycle config exists
  let initialStageId: string | null = null;
  if (priceBook?.lifecycleConfig) {
    const initialStage = priceBook.lifecycleConfig.stages.find((s) => s.isInitial);
    initialStageId = initialStage?.id || null;
  }

  const version = await prisma.priceBookVersion.create({
    data: {
      priceBookId,
      version: nextVersion,
      createdBy,
      notes,
      status: 'DRAFT',
      currentStageId: initialStageId,
      basedOnVersionId: latestReleasedVersion?.id || null,
    },
    include: {
      currentStage: {
        include: {
          approvalSteps: true,
        },
      },
    },
  });

  // If initial stage requires approval, create approval step instances
  if (version.currentStage?.requiresApproval && version.currentStage.approvalSteps.length > 0) {
    for (const step of version.currentStage.approvalSteps) {
      await prisma.versionApprovalStep.create({
        data: {
          versionId: version.id,
          approvalStepId: step.id,
          status: 'REQUESTED',
          requestedBy: createdBy,
        },
      });
    }
  }

  return version;
};

export const getVersion = async (versionId: string) => {
  return prisma.priceBookVersion.findUnique({
    where: { id: versionId },
    include: {
      changes: {
        orderBy: { createdAt: 'asc' },
      },
      priceBook: {
        include: {
          lifecycleConfig: {
            include: {
              stages: {
                orderBy: { order: 'asc' },
                include: {
                  approvalSteps: {
                    orderBy: { order: 'asc' },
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
};

export const addChange = async (
  versionId: string,
  kind: ChangeKind,
  changeType: ChangeType,
  entityId: string,
  before?: any,
  after?: any
) => {
  const version = await prisma.priceBookVersion.findUnique({
    where: { id: versionId },
  });

  if (!version) {
    throw new AppError('Version not found', 404);
  }

  if (version.status !== 'DRAFT') {
    throw new AppError('Can only add changes to DRAFT versions', 400);
  }

  return prisma.priceBookChange.create({
    data: {
      versionId,
      kind,
      changeType,
      entityId,
      before: before || null,
      after: after || null,
    },
  });
};

export const getVersionChanges = async (versionId: string) => {
  return prisma.priceBookChange.findMany({
    where: { versionId },
    orderBy: { createdAt: 'asc' },
  });
};

/**
 * Detects conflicts for a version's changes before staging
 */
const detectConflicts = async (
  versionId: string,
  priceBookId: string,
  changes: Array<{
    id: string;
    kind: ChangeKind;
    changeType: ChangeType;
    entityId: string;
    before: any;
    after: any;
  }>
): Promise<void> => {
  const conflicts: string[] = [];

  // Get the price book to access organizationId
  const priceBook = await prisma.priceBook.findUnique({
    where: { id: priceBookId },
  });

  if (!priceBook) {
    throw new AppError('Price book not found', 404);
  }

  // Check for concurrent version conflicts
  // Find other STAGED or RELEASED versions that might conflict
  const otherVersions = await prisma.priceBookVersion.findMany({
    where: {
      priceBookId,
      id: { not: versionId },
      status: { in: ['STAGED', 'RELEASED'] },
    },
    include: {
      changes: true,
    },
  });

  // Build a map of entity IDs that are modified by other versions
  const conflictingEntities = new Map<string, string[]>(); // entityId -> [version numbers]
  for (const otherVersion of otherVersions) {
    for (const change of otherVersion.changes) {
      if (!conflictingEntities.has(change.entityId)) {
        conflictingEntities.set(change.entityId, []);
      }
      conflictingEntities.get(change.entityId)!.push(
        `v${otherVersion.version} (${otherVersion.status})`
      );
    }
  }

  // Check each change for conflicts
  for (const change of changes) {
    const entityKey = `${change.kind}:${change.entityId}`;

    // Check for concurrent version conflicts
    if (conflictingEntities.has(change.entityId)) {
      const conflictingVersions = conflictingEntities.get(change.entityId)!;
      conflicts.push(
        `${change.kind} ${change.entityId} is already modified in ${conflictingVersions.join(', ')}`
      );
    }

    // Check entity existence conflicts
    if (change.changeType === 'UPDATE' || change.changeType === 'DELETE') {
      // Entity must exist for UPDATE/DELETE operations
      let entityExists = false;

      if (change.kind === 'PRICE_ITEM') {
        const exists = await prisma.priceItem.findUnique({
          where: { id: change.entityId },
        });
        entityExists = !!exists;
      } else if (change.kind === 'ADDER') {
        const exists = await prisma.priceAdder.findUnique({
          where: { id: change.entityId },
        });
        entityExists = !!exists;
      } else if (change.kind === 'BUNDLE') {
        const exists = await prisma.bundle.findUnique({
          where: { id: change.entityId },
        });
        entityExists = !!exists;
      }

      if (!entityExists) {
        conflicts.push(
          `Cannot ${change.changeType} ${change.kind} ${change.entityId}: entity does not exist`
        );
      }
    } else if (change.changeType === 'CREATE') {
      // For CREATE, check if entity with this ID already exists
      let entityExists = false;

      if (change.kind === 'PRICE_ITEM') {
        const exists = await prisma.priceItem.findUnique({
          where: { id: change.entityId },
        });
        entityExists = !!exists;
      } else if (change.kind === 'ADDER') {
        const exists = await prisma.priceAdder.findUnique({
          where: { id: change.entityId },
        });
        entityExists = !!exists;
      } else if (change.kind === 'BUNDLE') {
        const exists = await prisma.bundle.findUnique({
          where: { id: change.entityId },
        });
        entityExists = !!exists;
      }

      if (entityExists) {
        conflicts.push(
          `Cannot CREATE ${change.kind} ${change.entityId}: entity already exists`
        );
      }

      // Validate foreign key references and constraints
      if (change.after) {
        const afterData = change.after as any;

        // Validate foreign key references
        if (change.kind === 'PRICE_ITEM') {
          // Check priceListId exists
          if (afterData.priceListId) {
            const priceList = await prisma.priceList.findUnique({
              where: { id: afterData.priceListId },
            });
            if (!priceList) {
              conflicts.push(
                `Cannot CREATE PRICE_ITEM: priceList ${afterData.priceListId} does not exist`
              );
            } else if (priceList.organizationId !== priceBook.organizationId) {
              conflicts.push(
                `Cannot CREATE PRICE_ITEM: priceList ${afterData.priceListId} belongs to different organization`
              );
            }
          }

          // Check productId exists
          if (afterData.productId) {
            const product = await prisma.product.findUnique({
              where: { id: afterData.productId },
            });
            if (!product) {
              conflicts.push(
                `Cannot CREATE PRICE_ITEM: product ${afterData.productId} does not exist`
              );
            } else if (product.organizationId !== priceBook.organizationId) {
              conflicts.push(
                `Cannot CREATE PRICE_ITEM: product ${afterData.productId} belongs to different organization`
              );
            }
          }
        } else if (change.kind === 'ADDER') {
          // PriceAdder only needs organizationId (already validated by priceBook)
          // No additional foreign key checks needed
        } else if (change.kind === 'BUNDLE') {
          // Check unique constraint: organizationId + code
          if (afterData.code) {
            const existing = await prisma.bundle.findUnique({
              where: {
                organizationId_code: {
                  organizationId: priceBook.organizationId,
                  code: afterData.code,
                },
              },
            });
            if (existing) {
              conflicts.push(
                `Cannot CREATE BUNDLE: code "${afterData.code}" already exists in organization`
              );
            }
          }
        }
      }
    }
  }

  // If conflicts found, throw error with details
  if (conflicts.length > 0) {
    throw new AppError(
      `Cannot stage version: ${conflicts.length} conflict(s) detected:\n${conflicts.join('\n')}`,
      409 // 409 Conflict
    );
  }
};

export const stageVersion = async (versionId: string) => {
  const version = await prisma.priceBookVersion.findUnique({
    where: { id: versionId },
    include: {
      changes: true,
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
    },
  });

  if (!version) throw new AppError('Version not found', 404);
  if (version.status !== 'DRAFT') {
    throw new AppError('Only DRAFT versions can be staged', 400);
  }

  if (version.changes.length === 0) {
    throw new AppError('Cannot stage version with no changes', 400);
  }

  // Detect conflicts before staging
  await detectConflicts(
    versionId,
    version.priceBookId,
    version.changes
  );

  // If lifecycle config exists, transition to STAGED stage
  if (version.priceBook.lifecycleConfig && version.currentStage) {
    const stagedStage = version.priceBook.lifecycleConfig.stages.find(
      (s) => s.key === 'STAGED' || s.key === 'STAGE'
    );

    if (stagedStage) {
      // Check if transition is allowed
      const transition = version.priceBook.lifecycleConfig.transitions.find(
        (t) => t.fromStageId === version.currentStage!.id && t.toStageId === stagedStage.id
      );

      if (transition) {
        // Use lifecycle transition
        const { transitionVersion } = await import('./lifecycle.service');
        return transitionVersion(
          versionId,
          stagedStage.id,
          version.createdBy,
          version.priceBook.organizationId
        );
      }
    }
  }

  // Fallback to simple status update if no lifecycle config
  return prisma.priceBookVersion.update({
    where: { id: versionId },
    data: { status: 'STAGED' },
  });
};

export const releaseVersion = async (
  versionId: string,
  organizationId: string,
  initiatedBy: string,
  scheduledAt?: Date
) => {
  const version = await prisma.priceBookVersion.findUnique({
    where: { id: versionId },
  });

  if (!version) throw new AppError('Version not found', 404);
  if (version.status !== 'STAGED') {
    throw new AppError('Only STAGED versions can be released', 400);
  }

  const release = await prisma.release.create({
    data: {
      organizationId,
      versionId,
      initiatedBy,
      status: 'PENDING',
    },
  });

  // Queue background job
  const delay = scheduledAt ? scheduledAt.getTime() - Date.now() : 0;
  await releaseQueue.add(
    'processRelease',
    { releaseId: release.id },
    { delay: Math.max(0, delay) }
  );

  if (scheduledAt) {
    await prisma.priceBookVersion.update({
      where: { id: versionId },
      data: { scheduledReleaseAt: scheduledAt },
    });
  }

  return release;
};

export const rollbackVersion = async (
  versionId: string,
  organizationId: string,
  initiatedBy: string
) => {
  const version = await prisma.priceBookVersion.findUnique({
    where: { id: versionId },
    include: { changes: true },
  });

  if (!version) throw new AppError('Version not found', 404);
  if (version.status !== 'RELEASED') {
    throw new AppError('Only RELEASED versions can be rolled back', 400);
  }

  // Create a new version with inverse changes
  const newVersion = await createVersion(
    version.priceBookId,
    initiatedBy,
    `Rollback of version ${version.version}`
  );

  // Create inverse changes
  for (const change of version.changes) {
    let inverseChangeType: ChangeType;
    let inverseBefore = change.after;
    let inverseAfter = change.before;

    if (change.changeType === 'CREATE') {
      inverseChangeType = 'DELETE';
    } else if (change.changeType === 'DELETE') {
      inverseChangeType = 'CREATE';
    } else {
      inverseChangeType = 'UPDATE';
    }

    await addChange(
      newVersion.id,
      change.kind,
      inverseChangeType,
      change.entityId,
      inverseBefore,
      inverseAfter
    );
  }

  // Mark original as rolled back
  await prisma.priceBookVersion.update({
    where: { id: versionId },
    data: { status: 'ROLLED_BACK' },
  });

  // Auto-stage and release the rollback version
  await stageVersion(newVersion.id);
  return releaseVersion(newVersion.id, organizationId, initiatedBy);
};

export const getRelease = async (releaseId: string) => {
  return prisma.release.findUnique({
    where: { id: releaseId },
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

export const getReleases = async (organizationId: string) => {
  return prisma.release.findMany({
    where: { organizationId },
    include: {
      version: {
        include: {
          priceBook: true,
        },
      },
    },
    orderBy: { initiatedAt: 'desc' },
  });
};

