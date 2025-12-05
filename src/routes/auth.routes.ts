import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validator';
import { authLimiter } from '../middleware/rateLimiter';
import prisma from '../config/database';
import { hashPassword, comparePassword } from '../utils/hash';
import { signToken } from '../utils/jwt';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// Register schema
const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(8),
  organizationName: z.string().min(2),
  organizationSlug: z.string().min(2).regex(/^[a-z0-9-]+$/),
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  async (req, res, next) => {
    try {
      const { email, name, password, organizationName, organizationSlug } = req.body;

      // Check if user exists
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        throw new AppError('Email already registered', 400);
      }

      // Check if organization slug exists
      const existingOrg = await prisma.organization.findUnique({
        where: { slug: organizationSlug },
      });
      if (existingOrg) {
        throw new AppError('Organization slug already taken', 400);
      }

      const passwordHash = await hashPassword(password);

      // Create organization, user, and setup in transaction
      const result = await prisma.$transaction(async (tx) => {
        // Create organization
        const org = await tx.organization.create({
          data: { name: organizationName, slug: organizationSlug },
        });

        // Create root org unit
        const rootOrgUnit = await tx.orgUnit.create({
          data: {
            organizationId: org.id,
            name: 'Root',
            pathLtree: 'root',
            parentId: null,
          },
        });

        // Create user
        const user = await tx.user.create({
          data: {
            email,
            name,
            passwordHash,
            memberships: {
              create: {
                organizationId: org.id,
              },
            },
          },
        });

        // Assign ORG_ADMIN role
        const adminRole = await tx.role.findUnique({ where: { key: 'ORG_ADMIN' } });
        if (adminRole) {
          await tx.userRoleAssignment.create({
            data: {
              userId: user.id,
              roleId: adminRole.id,
              orgUnitId: rootOrgUnit.id,
            },
          });
        }

        return { user, org };
      });

      const token = signToken({
        userId: result.user.id,
        organizationId: result.org.id,
        email: result.user.email,
      });

      res.status(201).json({
        token,
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
        },
        organization: {
          id: result.org.id,
          name: result.org.name,
          slug: result.org.slug,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Login schema
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

router.post('/login', authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          include: {
            organization: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new AppError('Invalid credentials', 401);
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid credentials', 401);
    }

    const organizationId = user.memberships[0]?.organizationId;
    if (!organizationId) {
      throw new AppError('No organization membership found', 400);
    }

    const token = signToken({
      userId: user.id,
      organizationId,
      email: user.email,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      organization: {
        id: user.memberships[0].organization.id,
        name: user.memberships[0].organization.name,
        slug: user.memberships[0].organization.slug,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

