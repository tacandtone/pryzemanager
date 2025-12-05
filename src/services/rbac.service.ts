import prisma from '../config/database';
import { redisClient, cachePrefix } from '../config/redis';

export const checkPermission = async (
  userId: string,
  organizationId: string,
  permissionKey: string
): Promise<boolean> => {
  const cacheKey = `${cachePrefix}permissions:${userId}:${organizationId}`;

  try {
    // Try cache first
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      const permissions = JSON.parse(cached) as string[];
      return permissions.includes(permissionKey);
    }

    // Fetch from database
    const permissions = await getEffectivePermissions(userId, organizationId);

    // Cache for 5 minutes
    await redisClient.setex(cacheKey, 300, JSON.stringify(permissions));

    return permissions.includes(permissionKey);
  } catch (error) {
    console.error('Error checking permission:', error);
    // Fail open for cache errors, check database directly
    const permissions = await getEffectivePermissions(userId, organizationId);
    return permissions.includes(permissionKey);
  }
};

export const getEffectivePermissions = async (
  userId: string,
  organizationId: string
): Promise<string[]> => {
  // Get all role assignments for user in this org
  const assignments = await prisma.userRoleAssignment.findMany({
    where: {
      userId,
      orgUnit: {
        organizationId,
      },
    },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
      orgUnit: true,
    },
  });

  const permissionSet = new Set<string>();

  for (const assignment of assignments) {
    for (const rp of assignment.role.permissions) {
      permissionSet.add(rp.permission.key);
    }
  }

  return Array.from(permissionSet);
};

export const invalidatePermissionCache = async (
  userId: string,
  organizationId: string
): Promise<void> => {
  const cacheKey = `${cachePrefix}permissions:${userId}:${organizationId}`;
  await redisClient.del(cacheKey);
};

export const getUserRoles = async (userId: string, organizationId: string) => {
  return prisma.userRoleAssignment.findMany({
    where: {
      userId,
      orgUnit: {
        organizationId,
      },
    },
    include: {
      role: true,
      orgUnit: true,
    },
  });
};

