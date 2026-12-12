import { NextFunction, Request, Response } from 'express';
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
