import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { validateRequest } from '../src/middleware/validate.middleware';
import { AppError } from '../src/utils/app-error';

describe('Request Validation Middleware', () => {
  const schema = z.object({
    body: z.object({
      name: z.string().min(1, 'Name is required'),
    }),
  });

  it('should call next() without error when request matches schema', () => {
    const req = {
      body: { name: 'Concert' },
      query: {},
      params: {},
    } as Request;
    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    validateRequest(schema)(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('should forward a 400 AppError when validation fails', () => {
    const req = {
      body: { name: '' },
      query: {},
      params: {},
    } as Request;
    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    validateRequest(schema)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const passedError = (next as jest.Mock).mock.calls[0][0];
    expect(passedError).toBeInstanceOf(AppError);
    expect(passedError.statusCode).toBe(400);
  });
});
