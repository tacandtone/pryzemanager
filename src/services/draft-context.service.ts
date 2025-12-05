import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import * as versioningService from './versioning.service';
import { ChangeKind, ChangeType } from '@prisma/client';
import { redisClient, cachePrefix } from '../config/redis';

/**
 * Get the active draft version for a user
 */
export const getActiveDraftVersion = async (
  userId: string,
  organizationId: string
): Promise<string | null> => {
  // Check Redis cache first
  const cacheKey = `${cachePrefix}draft-context:${userId}:${organizationId}`;
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      // Verify version still exists and is DRAFT
      const version = await prisma.priceBookVersion.findFirst({
        where: {
          id: cached,
          status: 'DRAFT',
          priceBook: {
            organizationId,
          },
        },
      });
      if (version) {
        return cached;
      } else {
        // Version no longer exists or is not DRAFT, clear cache
        await redisClient.del(cacheKey);
      }
    }
  } catch (error) {
    console.error('Error reading draft context from cache:', error);
  }

  // Fallback: find the most recent DRAFT version for the user
  const activeVersion = await prisma.priceBookVersion.findFirst({
    where: {
      createdBy: userId,
      status: 'DRAFT',
      priceBook: {
        organizationId,
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Cache the result
  if (activeVersion) {
    try {
      await redisClient.setex(cacheKey, 3600, activeVersion.id); // Cache for 1 hour
    } catch (error) {
      console.error('Error caching draft context:', error);
    }
  }

  return activeVersion?.id || null;
};

/**
 * Set the active draft version for a user
 */
export const setActiveDraftVersion = async (
  userId: string,
  organizationId: string,
  versionId: string | null
): Promise<void> => {
  const cacheKey = `${cachePrefix}draft-context:${userId}:${organizationId}`;

  if (!versionId) {
    // Clear active draft
    await redisClient.del(cacheKey);
    return;
  }

  // Verify version exists and is DRAFT
  const version = await prisma.priceBookVersion.findFirst({
    where: {
      id: versionId,
      status: 'DRAFT',
      priceBook: {
        organizationId,
      },
    },
  });

  if (!version) {
    throw new AppError('Version not found or not a DRAFT version', 404);
  }

  // Store in cache
  try {
    await redisClient.setex(cacheKey, 3600, versionId); // Cache for 1 hour
  } catch (error) {
    console.error('Error caching draft context:', error);
    throw new AppError('Failed to set active draft version', 500);
  }
};

/**
 * Automatically capture a change to the active draft version
 */
export const captureChangeToActiveDraft = async (
  userId: string,
  organizationId: string,
  kind: ChangeKind,
  changeType: ChangeType,
  entityId: string,
  before?: any,
  after?: any
): Promise<void> => {
  const activeVersionId = await getActiveDraftVersion(userId, organizationId);

  if (!activeVersionId) {
    // No active draft version - changes go directly to production
    // This is the default behavior when no draft is selected
    return;
  }

  // Check if this change already exists in the version
  const existingChange = await prisma.priceBookChange.findFirst({
    where: {
      versionId: activeVersionId,
      kind,
      entityId,
    },
  });

  if (existingChange) {
    // Update existing change
    if (changeType === 'DELETE') {
      // If deleting, update the change to DELETE
      await prisma.priceBookChange.update({
        where: { id: existingChange.id },
        data: {
          changeType: 'DELETE',
          before: before || existingChange.before,
          after: null,
        },
      });
    } else if (changeType === 'UPDATE') {
      // Update the change with new after data
      await prisma.priceBookChange.update({
        where: { id: existingChange.id },
        data: {
          changeType: 'UPDATE',
          before: before || existingChange.before,
          after: after || existingChange.after,
        },
      });
    } else {
      // CREATE - update the after data
      await prisma.priceBookChange.update({
        where: { id: existingChange.id },
        data: {
          changeType: 'CREATE',
          before: null,
          after: after || existingChange.after,
        },
      });
    }
  } else {
    // Create new change
    await versioningService.addChange(
      activeVersionId,
      kind,
      changeType,
      entityId,
      before,
      after
    );
  }
};

/**
 * Check if changes should be captured (user has active draft)
 */
export const shouldCaptureChanges = async (
  userId: string,
  organizationId: string
): Promise<boolean> => {
  const activeVersionId = await getActiveDraftVersion(userId, organizationId);
  return !!activeVersionId;
};

/**
 * Get all draft versions for a user in an organization
 */
export const getAllDraftVersions = async (
  userId: string,
  organizationId: string
) => {
  return prisma.priceBookVersion.findMany({
    where: {
      status: 'DRAFT',
      priceBook: {
        organizationId,
      },
    },
    include: {
      priceBook: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

