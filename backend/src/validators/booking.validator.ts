import mongoose from 'mongoose';
import { z } from 'zod';

const validObjectId = (label: string) =>
  z
    .string({ message: `${label} is required` })
    .refine((val) => mongoose.isValidObjectId(val), `Invalid ${label} format`);

export const createBookingSchema = z.object({
  body: z.object({
    eventId: validObjectId('eventId'),
    tickets: z
      .number({ message: 'Tickets must be a valid number' })
      .int('Tickets must be a whole number')
      .min(1, 'Minimum ticket quantity is 1'),
  }),
});

export const bookingIdParamSchema = z.object({
  params: z.object({
    id: validObjectId('bookingId'),
  }),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>['body'];
