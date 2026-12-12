import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { getJwtSecret } from '../config/env';
import { UserRole } from '../models/user.model';
import { AppError } from '../utils/app-error';

interface TokenPayload extends JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

function isTokenPayload(decoded: string | JwtPayload): decoded is TokenPayload {
  return (
    typeof decoded === 'object' &&
    decoded !== null &&
    typeof decoded.sub === 'string' &&
    typeof decoded.email === 'string' &&
    (decoded.role === 'user' || decoded.role === 'admin')
  );
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError('Authentication token is required', 401));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError('Authentication token is required', 401));
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!isTokenPayload(decoded)) {
      next(new AppError('Invalid authentication token payload', 401));
      return;
    }

    req.user = {
      userId: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch {
    next(new AppError('Invalid or expired authentication token', 401));
  }
}

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Forbidden: insufficient permissions', 403));
      return;
    }

    next();
  };
}
