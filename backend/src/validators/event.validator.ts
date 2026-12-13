import mongoose from 'mongoose';
import { z } from 'zod';

const validDateString = z
  .string({ message: 'Date is required' })
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format');

const futureDateString = validDateString.refine(
  (val) => Date.parse(val) > Date.now(),
  'Event date and time must be in the future',
);

const validObjectId = z
  .string({ message: 'Event ID is required' })
  .refine((val) => mongoose.isValidObjectId(val), 'Invalid event ID format');

const eventCodeField = z
  .string({ message: 'Event code is required' })
  .trim()
  .min(2, 'Event code must be at least 2 characters long')
  .max(50, 'Event code cannot exceed 50 characters');

const eventNameField = z
  .string({ message: 'Event name is required' })
  .trim()
  .min(2, 'Event name must be at least 2 characters long')
  .max(150, 'Event name cannot exceed 150 characters');

const venueField = z
  .string({ message: 'Venue is required' })
  .trim()
  .min(2, 'Venue must be at least 2 characters long')
  .max(200, 'Venue cannot exceed 200 characters');

const categoryField = z
  .string({ message: 'Category is required' })
  .trim()
  .min(2, 'Category must be at least 2 characters long')
  .max(100, 'Category cannot exceed 100 characters');

const ticketPriceField = z
  .number({ message: 'Ticket price must be a valid number' })
  .finite('Ticket price must be a finite number')
  .min(0, 'Ticket price cannot be negative');

const totalSeatsField = z
  .number({ message: 'Total seats must be a valid number' })
  .int('Total seats must be an integer')
  .min(1, 'Total seats must be at least 1');

const availableSeatsField = z
  .number({ message: 'Available seats must be a valid number' })
  .int('Available seats must be an integer')
  .min(0, 'Available seats cannot be negative');

export const createEventSchema = z.object({
  body: z
    .object({
      eventCode: eventCodeField,
      name: eventNameField,
      venue: venueField,
      category: categoryField,
      dateTime: futureDateString,
      ticketPrice: ticketPriceField,
      totalSeats: totalSeatsField,
      availableSeats: availableSeatsField.optional(),
    })
    .refine(
      (data) => data.availableSeats === undefined || data.availableSeats <= data.totalSeats,
      {
        message: 'Available seats cannot exceed total seats',
        path: ['availableSeats'],
      },
    ),
});

export const updateEventSchema = z.object({
  params: z.object({
    id: validObjectId,
  }),
  body: z
    .object({
      eventCode: eventCodeField.optional(),
      name: eventNameField.optional(),
      venue: venueField.optional(),
      category: categoryField.optional(),
      dateTime: futureDateString.optional(),
      ticketPrice: ticketPriceField.optional(),
      totalSeats: totalSeatsField.optional(),
      availableSeats: availableSeatsField.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    })
    .refine(
      (data) =>
        data.availableSeats === undefined ||
        data.totalSeats === undefined ||
        data.availableSeats <= data.totalSeats,
      {
        message: 'Available seats cannot exceed total seats',
        path: ['availableSeats'],
      },
    ),
});

export const eventIdParamSchema = z.object({
  params: z.object({
    id: validObjectId,
  }),
});

export const addSeatsSchema = z.object({
  params: z.object({
    id: validObjectId,
  }),
  body: z.object({
    seats: z
      .number({ message: 'Seats must be a valid number' })
      .int('Seats must be a whole number')
      .min(1, 'Seats must be at least 1'),
  }),
});

export const listEventsQuerySchema = z.object({
  query: z
    .object({
      name: z.string().trim().optional(),
      venue: z.string().trim().optional(),
      category: z.string().trim().optional(),
      startDate: validDateString.optional(),
      endDate: validDateString.optional(),
      minPrice: z.coerce.number().finite().min(0, 'minPrice cannot be negative').optional(),
      maxPrice: z.coerce.number().finite().min(0, 'maxPrice cannot be negative').optional(),
      page: z.coerce.number().int().min(1, 'page must be at least 1').optional(),
      limit: z.coerce.number().int().min(1).max(100, 'limit cannot exceed 100').optional(),
      sortBy: z
        .enum(['dateTime', 'ticketPrice', 'name', 'createdAt', 'availableSeats'])
        .optional(),
      sortOrder: z.enum(['asc', 'desc']).optional(),
    })
    .refine(
      (data) =>
        data.minPrice === undefined ||
        data.maxPrice === undefined ||
        data.minPrice <= data.maxPrice,
      {
        message: 'minPrice cannot be greater than maxPrice',
        path: ['minPrice'],
      },
    )
    .refine(
      (data) =>
        data.startDate === undefined ||
        data.endDate === undefined ||
        Date.parse(data.startDate) <= Date.parse(data.endDate),
      {
        message: 'startDate cannot be after endDate',
        path: ['startDate'],
      },
    ),
});

export type CreateEventInput = z.infer<typeof createEventSchema>['body'];
export type UpdateEventInput = z.infer<typeof updateEventSchema>['body'];
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>['query'];
