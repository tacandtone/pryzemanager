import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { ChangeKind } from '@prisma/client';

export interface Conflict {
  entityId: string;
  kind: ChangeKind;
  draftChange: {
    id: string;
    changeType: 'CREATE' | 'UPDATE' | 'DELETE';
    before: any;
    after: any;
  };
  baseChange: {
    id: string;
    changeType: 'CREATE' | 'UPDATE' | 'DELETE';
    before: any;
    after: any;
  };
  resolution?: 'KEEP_DRAFT' | 'USE_BASE' | null;
}

/**
 * Detect conflicts between a draft version and a newly released base version
 */
export const detectConflicts = async (
  draftVersionId: string,
  baseVersionId: string
): Promise<Conflict[]> => {
  const [draftVersion, baseVersion] = await Promise.all([
    prisma.priceBookVersion.findUnique({
      where: { id: draftVersionId },
      include: { changes: true },
    }),
    prisma.priceBookVersion.findUnique({
      where: { id: baseVersionId },
      include: { changes: true },
    }),
  ]);

  if (!draftVersion || !baseVersion) {
    throw new AppError('Version not found', 404);
  }

  if (draftVersion.status !== 'DRAFT') {
    throw new AppError('Can only detect conflicts for DRAFT versions', 400);
  }

  if (baseVersion.status !== 'RELEASED') {
    throw new AppError('Base version must be RELEASED', 400);
  }

  const conflicts: Conflict[] = [];

  // Group changes by entityId and kind
  const draftChangesByEntity = new Map<string, any>();
  draftVersion.changes.forEach((change) => {
    const key = `${change.kind}:${change.entityId}`;
    draftChangesByEntity.set(key, change);
  });

  const baseChangesByEntity = new Map<string, any>();
  baseVersion.changes.forEach((change) => {
    const key = `${change.kind}:${change.entityId}`;
    baseChangesByEntity.set(key, change);
  });

  // Find conflicts: same entity modified in both versions
  for (const [key, draftChange] of draftChangesByEntity.entries()) {
    const baseChange = baseChangesByEntity.get(key);

    if (baseChange) {
      // Conflict detected - same entity changed in both versions
      conflicts.push({
        entityId: draftChange.entityId,
        kind: draftChange.kind,
        draftChange: {
          id: draftChange.id,
          changeType: draftChange.changeType,
          before: draftChange.before,
          after: draftChange.after,
        },
        baseChange: {
          id: baseChange.id,
          changeType: baseChange.changeType,
          before: baseChange.before,
          after: baseChange.after,
        },
      });
    }
  }

  return conflicts;
};

/**
 * Mark draft versions that need updating after a release
 */
export const markDraftVersionsForUpdate = async (
  releasedVersionId: string,
  organizationId: string
): Promise<void> => {
  const releasedVersion = await prisma.priceBookVersion.findUnique({
    where: { id: releasedVersionId },
    include: { priceBook: true },
  });

  if (!releasedVersion || releasedVersion.status !== 'RELEASED') {
    return;
  }

  // Find all DRAFT versions in the same price book that need updating
  const draftVersions = await prisma.priceBookVersion.findMany({
    where: {
      priceBookId: releasedVersion.priceBookId,
      status: 'DRAFT',
      id: { not: releasedVersionId },
      priceBook: {
        organizationId,
      },
    },
  });

  for (const draft of draftVersions) {
    // Check if this draft is based on an older version
    const needsUpdate =
      !draft.basedOnVersionId ||
      draft.basedOnVersionId !== releasedVersionId;

    if (needsUpdate) {
      // Detect conflicts
      const conflicts = await detectConflicts(draft.id, releasedVersionId);

      await prisma.priceBookVersion.update({
        where: { id: draft.id },
        data: {
          needsUpdate: true,
          conflictCount: conflicts.length,
        },
      });
    }
  }
};

/**
 * Resolve conflicts and update draft version to be based on new release
 */
export const resolveConflictsAndUpdate = async (
  draftVersionId: string,
  baseVersionId: string,
  resolutions: Array<{
    entityId: string;
    kind: ChangeKind;
    resolution: 'KEEP_DRAFT' | 'USE_BASE';
  }>
): Promise<void> => {
  const draftVersion = await prisma.priceBookVersion.findUnique({
    where: { id: draftVersionId },
    include: { changes: true },
  });

  if (!draftVersion || draftVersion.status !== 'DRAFT') {
    throw new AppError('Version not found or not DRAFT', 404);
  }

  const conflicts = await detectConflicts(draftVersionId, baseVersionId);

  // Create a map of resolutions
  const resolutionMap = new Map<string, 'KEEP_DRAFT' | 'USE_BASE'>();
  resolutions.forEach((r) => {
    resolutionMap.set(`${r.kind}:${r.entityId}`, r.resolution);
  });

  // Process each conflict
  for (const conflict of conflicts) {
    const resolution = resolutionMap.get(`${conflict.kind}:${conflict.entityId}`);

    if (!resolution) {
      throw new AppError(
        `No resolution provided for ${conflict.kind}:${conflict.entityId}`,
        400
      );
    }

    if (resolution === 'USE_BASE') {
      // Replace draft change with base change
      await prisma.priceBookChange.update({
        where: { id: conflict.draftChange.id },
        data: {
          changeType: conflict.baseChange.changeType,
          before: conflict.baseChange.before,
          after: conflict.baseChange.after,
        },
      });
    }
    // If KEEP_DRAFT, do nothing - keep the draft change as is
  }

  // Add any new changes from base that don't conflict
  const baseVersion = await prisma.priceBookVersion.findUnique({
    where: { id: baseVersionId },
    include: { changes: true },
  });

  if (baseVersion) {
    const draftEntityKeys = new Set(
      draftVersion.changes.map((c) => `${c.kind}:${c.entityId}`)
    );

    for (const baseChange of baseVersion.changes) {
      const key = `${baseChange.kind}:${baseChange.entityId}`;
      if (!draftEntityKeys.has(key)) {
        // This is a new change in base that doesn't exist in draft - add it
        await prisma.priceBookChange.create({
          data: {
            versionId: draftVersionId,
            kind: baseChange.kind,
            changeType: baseChange.changeType,
            entityId: baseChange.entityId,
            before: baseChange.before,
            after: baseChange.after,
          },
        });
      }
    }
  }

  // Update draft version to be based on new release
  await prisma.priceBookVersion.update({
    where: { id: draftVersionId },
    data: {
      basedOnVersionId: baseVersionId,
      needsUpdate: false,
      conflictCount: 0,
    },
  });
};

/**
 * Get conflicts for a draft version
 */
export const getConflicts = async (
  draftVersionId: string
): Promise<Conflict[]> => {
  const draftVersion = await prisma.priceBookVersion.findUnique({
    where: { id: draftVersionId },
    include: {
      basedOnVersion: {
        include: { changes: true },
      },
      changes: true,
    },
  });

  if (!draftVersion || draftVersion.status !== 'DRAFT') {
    throw new AppError('Version not found or not DRAFT', 404);
  }

  if (!draftVersion.basedOnVersionId || !draftVersion.needsUpdate) {
    return [];
  }

  return detectConflicts(draftVersionId, draftVersion.basedOnVersionId);
};

