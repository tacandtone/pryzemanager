import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import prisma from '../config/database';
import { logAudit } from '../services/audit.service';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// ========== ORG UNITS ==========

const createOrgUnitSchema = z.object({
  name: z.string().min(1),
  parentId: z.string().cuid().optional(),
});

router.post(
  '/org-units',
  authenticate,
  requirePermission('admin.users'),
  validate(createOrgUnitSchema),
  async (req, res, next) => {
    try {
      const { name, parentId } = req.body;

      let pathLtree = 'root';

      if (parentId) {
        const parent = await prisma.orgUnit.findFirst({
          where: {
            id: parentId,
            organizationId: req.user!.organizationId,
          },
        });

        if (!parent) {
          throw new AppError('Parent org unit not found', 404);
        }

        pathLtree = `${parent.pathLtree}.${name.toLowerCase().replace(/\s+/g, '_')}`;
      }

      const orgUnit = await prisma.orgUnit.create({
        data: {
          organizationId: req.user!.organizationId,
          name,
          parentId,
          pathLtree,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'CREATE',
        'OrgUnit',
        orgUnit.id,
        null,
        orgUnit
      );

      res.status(201).json(orgUnit);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/org-units', authenticate, async (req, res, next) => {
  try {
    const orgUnits = await prisma.orgUnit.findMany({
      where: { organizationId: req.user!.organizationId },
      include: {
        parent: true,
        children: true,
      },
      orderBy: { pathLtree: 'asc' },
    });

    res.json(orgUnits);
  } catch (error) {
    next(error);
  }
});

router.get('/org-units/:id', authenticate, async (req, res, next) => {
  try {
    const orgUnit = await prisma.orgUnit.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
      include: {
        parent: true,
        children: true,
        roleAssignments: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            role: true,
          },
        },
      },
    });

    if (!orgUnit) {
      throw new AppError('Org unit not found', 404);
    }

    res.json(orgUnit);
  } catch (error) {
    next(error);
  }
});

// ========== ROLE ASSIGNMENTS ==========

const assignRoleSchema = z.object({
  userId: z.string().cuid(),
  roleId: z.string().cuid(),
  orgUnitId: z.string().cuid(),
});

router.post(
  '/role-assignments',
  authenticate,
  requirePermission('admin.users'),
  validate(assignRoleSchema),
  async (req, res, next) => {
    try {
      const { userId, roleId, orgUnitId } = req.body;

      // Verify org unit belongs to organization
      const orgUnit = await prisma.orgUnit.findFirst({
        where: {
          id: orgUnitId,
          organizationId: req.user!.organizationId,
        },
      });

      if (!orgUnit) {
        throw new AppError('Org unit not found', 404);
      }

      const assignment = await prisma.userRoleAssignment.create({
        data: {
          userId,
          roleId,
          orgUnitId,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          role: true,
          orgUnit: true,
        },
      });

      await logAudit(
        req.user!.organizationId,
        req.user!.userId,
        'ASSIGN_ROLE',
        'UserRoleAssignment',
        assignment.id,
        null,
        assignment
      );

      res.status(201).json(assignment);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/role-assignments', authenticate, async (req, res, next) => {
  try {
    const assignments = await prisma.userRoleAssignment.findMany({
      where: {
        orgUnit: {
          organizationId: req.user!.organizationId,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        role: true,
        orgUnit: true,
      },
    });

    res.json(assignments);
  } catch (error) {
    next(error);
  }
});

// ========== ROLES ==========

router.get('/roles', authenticate, async (req, res, next) => {
  try {
    const roles = await prisma.role.findMany({
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    res.json(roles);
  } catch (error) {
    next(error);
  }
});

export default router;

