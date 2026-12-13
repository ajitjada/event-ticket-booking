import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { errorHandler } from '../src/middleware/error.middleware';
import { AppError } from '../src/utils/app-error';

describe('Centralized Error Handler Middleware', () => {
  const createMockResponse = (): Response => {
    const res = {} as Response;
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  it('should format operational AppError with its statusCode and message', () => {
    const err = new AppError('Invalid request payload', 400);
    const req = {} as Request;
    const res = createMockResponse();
    const next = jest.fn() as NextFunction;

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid request payload',
    });
  });

  it('should format Mongoose ValidationError as 400', () => {
    const validationError = new mongoose.Error.ValidationError();
    validationError.addError(
      'email',
      new mongoose.Error.ValidatorError({ message: 'Email is invalid' }),
    );
    const req = {} as Request;
    const res = createMockResponse();
    const next = jest.fn() as NextFunction;

    errorHandler(validationError, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Email is invalid',
    });
  });

  it('should format Mongo duplicate key error (11000) as 409', () => {
    const duplicateError = Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    const req = {} as Request;
    const res = createMockResponse();
    const next = jest.fn() as NextFunction;

    errorHandler(duplicateError, req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Resource already exists',
    });
  });

  it('should format malformed JSON SyntaxError as 400', () => {
    const syntaxError = Object.assign(new SyntaxError('Unexpected token'), {
      status: 400,
      body: '{invalid',
    });
    const req = {} as Request;
    const res = createMockResponse();
    const next = jest.fn() as NextFunction;

    errorHandler(syntaxError, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid JSON payload',
    });
  });

  it('should format Mongoose disconnected / buffering / server selection errors as 503', () => {
    const bufferingErr = new Error('Operation `users.findOne()` buffering timed out after 10000ms');
    bufferingErr.name = 'MongooseError';
    const req = {} as Request;
    const res = createMockResponse();
    const next = jest.fn() as NextFunction;

    errorHandler(bufferingErr, req, res, next);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message:
        'Database connection is unavailable. Check MONGODB_URI and database connectivity.',
    });

    const disconnectedErr = new Error('Client must be connected before running operations');
    disconnectedErr.name = 'MongoNotConnectedError';
    const res2 = createMockResponse();
    errorHandler(disconnectedErr, req, res2, next);

    expect(res2.status).toHaveBeenCalledWith(503);

    const noBufferErr = new Error(
      'Cannot call `users.findOne()` before initial connection is complete if `bufferCommands = false`.',
    );
    noBufferErr.name = 'MongooseError';
    const res3 = createMockResponse();
    errorHandler(noBufferErr, req, res3, next);

    expect(res3.status).toHaveBeenCalledWith(503);
  });

  it('should return 500 for unexpected non-operational errors', () => {
    const err = new Error('Unexpected internal failure');
    const req = {} as Request;
    const res = createMockResponse();
    const next = jest.fn() as NextFunction;

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal server error',
    });
  });
});
