import prisma from '../config/database';

export const logAudit = async (
  organizationId: string,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  before?: any,
  after?: any
) => {
  try {
    return await prisma.auditLog.create({
      data: {
        organizationId,
        actorId,
        action,
        entityType,
        entityId,
        before: before || null,
        after: after || null,
      },
    });
  } catch (error) {
    console.error('Failed to log audit:', error);
    // Don't throw - audit logging should not break operations
  }
};

export interface AuditLogFilters {
  entityType?: string;
  entityId?: string;
  actorId?: string;
  from?: Date;
  to?: Date;
  action?: string;
  search?: string; // Text search in before/after JSON
  versionId?: string; // Filter by version (current version only)
  includeReleased?: boolean; // Include changes from released versions
  limit?: number;
  offset?: number;
}

export const getAuditLogs = async (
  organizationId: string,
  filters: AuditLogFilters = {}
) => {
  const {
    entityType,
    entityId,
    actorId,
    from,
    to,
    action,
    search,
    versionId,
    includeReleased,
    limit = 50,
    offset = 0,
  } = filters;

  // Build base where clause
  const where: any = {
    organizationId,
    ...(entityType && { entityType }),
    ...(entityId && { entityId }),
    ...(actorId && { actorId }),
    ...(action && { action }),
    ...(from || to
      ? {
          timestamp: {
            ...(from && { gte: from }),
            ...(to && { lte: to }),
          },
        }
      : {}),
  };

  // If filtering by version, we need to get entity IDs from that version's changes
  let entityIdsFromVersion: string[] | undefined;
  if (versionId) {
    const version = await prisma.priceBookVersion.findUnique({
      where: { id: versionId },
      include: {
        changes: true,
        priceBook: true,
      },
    });

    if (version && version.priceBook.organizationId === organizationId) {
      // Get entity IDs from this version's changes
      entityIdsFromVersion = version.changes
        .filter((c) => 
          c.kind === 'PRICE_ITEM' || 
          c.kind === 'ADDER' || 
          c.kind === 'BUNDLE' ||
          c.kind === 'MARKET' ||
          c.kind === 'SEGMENT' ||
          c.kind === 'PRODUCT'
        )
        .map((c) => c.entityId);

      // If includeReleased is true, also get entity IDs from all released versions
      if (includeReleased) {
        const releasedVersions = await prisma.priceBookVersion.findMany({
          where: {
            priceBookId: version.priceBookId,
            status: 'RELEASED',
            version: { lte: version.version },
          },
          include: { changes: true },
        });

        const releasedEntityIds = releasedVersions.flatMap((v) =>
          v.changes
            .filter((c) => 
              c.kind === 'PRICE_ITEM' || 
              c.kind === 'ADDER' || 
              c.kind === 'BUNDLE' ||
              c.kind === 'MARKET' ||
              c.kind === 'SEGMENT' ||
              c.kind === 'PRODUCT'
            )
            .map((c) => c.entityId)
        );

        entityIdsFromVersion = [...new Set([...entityIdsFromVersion, ...releasedEntityIds])];
      }

      // If no entity IDs found, return empty result
      if (entityIdsFromVersion.length === 0) {
        return [];
      }
    }
  }

  // Add entity ID filter if version filtering is active
  if (entityIdsFromVersion && entityIdsFromVersion.length > 0) {
    where.entityId = { in: entityIdsFromVersion };
  }

  // Filter by price-related entity types
  if (!entityType) {
    where.entityType = { in: ['PriceItem', 'PartPriceItem', 'PriceAdder', 'Bundle', 'Product', 'Market', 'Segment'] };
  }

  let logs = await prisma.auditLog.findMany({
    where,
    orderBy: { timestamp: 'desc' },
    take: limit,
    skip: offset,
    include: {
      actor: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  // Apply text search if provided (search in before/after JSON)
  if (search) {
    const searchLower = search.toLowerCase();
    logs = logs.filter((log) => {
      const beforeStr = JSON.stringify(log.before || {}).toLowerCase();
      const afterStr = JSON.stringify(log.after || {}).toLowerCase();
      return beforeStr.includes(searchLower) || afterStr.includes(searchLower);
    });
  }

  return logs;
};

export const getAuditLogById = async (id: string) => {
  return prisma.auditLog.findUnique({
    where: { id },
    include: {
      actor: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });
};

export const getEntityHistory = async (
  organizationId: string,
  entityType: string,
  entityId: string
) => {
  return prisma.auditLog.findMany({
    where: {
      organizationId,
      entityType,
      entityId,
    },
    orderBy: { timestamp: 'desc' },
    include: {
      actor: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });
};

