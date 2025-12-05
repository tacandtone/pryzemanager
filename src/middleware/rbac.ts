import { Response, NextFunction } from 'express';
import { Request } from 'express';
import { checkPermission } from '../services/rbac.service';
import { AppError } from './errorHandler';

export const requirePermission = (permission: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }

      const hasPermission = await checkPermission(
        req.user.userId,
        req.user.organizationId,
        permission
      );

      if (!hasPermission) {
        throw new AppError(
          `Forbidden: Missing permission '${permission}'`,
          403
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

export const requireAnyPermission = (permissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }

      for (const permission of permissions) {
        const hasPermission = await checkPermission(
          req.user.userId,
          req.user.organizationId,
          permission
        );

        if (hasPermission) {
          return next();
        }
      }

      throw new AppError(
        `Forbidden: Missing required permissions`,
        403
      );
    } catch (error) {
      next(error);
    }
  };
};

