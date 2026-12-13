import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getJwtSecret } from '../config/env';
import { UserModel, UserRole } from '../models/user.model';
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

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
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

  let decodedPayload: TokenPayload;
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!isTokenPayload(decoded)) {
      next(new AppError('Invalid authentication token payload', 401));
      return;
    }
    decodedPayload = decoded;
  } catch {
    next(new AppError('Invalid or expired authentication token', 401));
    return;
  }

  try {
    let resolvedEmail = decodedPayload.email;
    let resolvedRole = decodedPayload.role;

    if (mongoose.connection.readyState === 1) {
      const dbUser = await UserModel.findById(decodedPayload.sub).select('email role');
      if (!dbUser) {
        next(new AppError('Authentication user no longer exists', 401));
        return;
      }
      resolvedEmail = dbUser.email;
      resolvedRole = dbUser.role;
    }

    req.user = {
      userId: decodedPayload.sub,
      email: resolvedEmail,
      role: resolvedRole,
    };

    next();
  } catch (error) {
    next(error);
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
