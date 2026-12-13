import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';
import { isDuplicateKeyError } from '../utils/mongo-errors';

function isDatabaseUnavailableError(err: Error): boolean {
  const dbErrorNames = new Set([
    'MongooseServerSelectionError',
    'MongoNetworkError',
    'MongoNotConnectedError',
    'MongoServerSelectionError',
  ]);

  if (dbErrorNames.has(err.name)) {
    return true;
  }

  return (
    err.message.includes('buffering timed out') ||
    err.message.includes('Client must be connected before running operations') ||
    err.message.includes('before initial connection is complete')
  );
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError && err.isOperational) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const message = Object.values(err.errors)
      .map((item) => item.message)
      .join('; ');
    res.status(400).json({
      success: false,
      message: message || 'Validation error',
    });
    return;
  }

  if (isDuplicateKeyError(err)) {
    res.status(409).json({
      success: false,
      message: 'Resource already exists',
    });
    return;
  }

  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400 &&
    'body' in err
  ) {
    res.status(400).json({
      success: false,
      message: 'Invalid JSON payload',
    });
    return;
  }

  if (isDatabaseUnavailableError(err)) {
    if (env.nodeEnv !== 'test') {
      console.error('[DatabaseUnavailable]', err.message);
    }
    res.status(503).json({
      success: false,
      message: 'Database connection is unavailable. Check MONGODB_URI and database connectivity.',
    });
    return;
  }

  if (env.nodeEnv !== 'test') {
    console.error('[UnhandledError]', err);
  }

  res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
}
