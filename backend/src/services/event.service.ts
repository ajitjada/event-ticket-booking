import mongoose from 'mongoose';
import { BookingModel } from '../models/booking.model';
import { EventModel } from '../models/event.model';
import { AppError } from '../utils/app-error';
import { isDuplicateKeyError } from '../utils/mongo-errors';
import {
  CreateEventInput,
  ListEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedEventsDto {
  events: EventDto[];
  pagination: PaginationMeta;
}

interface EventLike {
  _id: unknown;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class EventService {
  private toEventDto(event: EventLike): EventDto {
    return {
      id: String(event._id),
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: event.dateTime,
      ticketPrice: event.ticketPrice,
      totalSeats: event.totalSeats,
      availableSeats: event.availableSeats,
    };
  }

  public async createEvent(input: CreateEventInput): Promise<EventDto> {
    const normalizedCode = input.eventCode.trim().toUpperCase();

    const existing = await EventModel.findOne({ eventCode: normalizedCode });
    if (existing) {
      throw new AppError('Event code already exists', 409);
    }

    const availableSeats = input.availableSeats ?? input.totalSeats;
    if (availableSeats > input.totalSeats) {
      throw new AppError('Available seats cannot exceed total seats', 400);
    }

    try {
      const created = await EventModel.create({
        eventCode: normalizedCode,
        name: input.name.trim(),
        venue: input.venue.trim(),
        category: input.category.trim(),
        dateTime: new Date(input.dateTime),
        ticketPrice: input.ticketPrice,
        totalSeats: input.totalSeats,
        availableSeats,
      });

      return this.toEventDto(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError('Event code already exists', 409);
      }
      throw error;
    }
  }

  public async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const existing = await EventModel.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    const updatePayload: Record<string, unknown> = {};

    if (input.eventCode !== undefined) {
      const normalizedCode = input.eventCode.trim().toUpperCase();
      const duplicate = await EventModel.findOne({
        eventCode: normalizedCode,
        _id: { $ne: id },
      });
      if (duplicate) {
        throw new AppError('Event code already exists', 409);
      }
      updatePayload.eventCode = normalizedCode;
    }

    if (input.name !== undefined) {
      updatePayload.name = input.name.trim();
    }
    if (input.venue !== undefined) {
      updatePayload.venue = input.venue.trim();
    }
    if (input.category !== undefined) {
      updatePayload.category = input.category.trim();
    }
    if (input.dateTime !== undefined) {
      updatePayload.dateTime = new Date(input.dateTime);
    }
    if (input.ticketPrice !== undefined) {
      updatePayload.ticketPrice = input.ticketPrice;
    }

    const nextTotalSeats = input.totalSeats ?? existing.totalSeats;
    const nextAvailableSeats = input.availableSeats ?? existing.availableSeats;

    const inventoryBookedSeats = Math.max(0, existing.totalSeats - existing.availableSeats);
    let confirmedBookedSeats = 0;

    if (mongoose.Types.ObjectId.isValid(id)) {
      const agg = await BookingModel.aggregate<{ totalBooked: number }>([
        {
          $match: {
            event: new mongoose.Types.ObjectId(id),
            status: 'confirmed',
          },
        },
        {
          $group: {
            _id: null,
            totalBooked: { $sum: '$tickets' },
          },
        },
      ]);
      confirmedBookedSeats = agg[0]?.totalBooked ?? 0;
    }

    const bookedSeats = Math.max(inventoryBookedSeats, confirmedBookedSeats);
    if (nextTotalSeats < bookedSeats) {
      throw new AppError(
        `Total seats cannot be less than already booked seats (${bookedSeats})`,
        400,
      );
    }

    if (nextAvailableSeats > nextTotalSeats) {
      throw new AppError('Available seats cannot exceed total seats', 400);
    }

    if (nextTotalSeats - nextAvailableSeats < bookedSeats) {
      throw new AppError(
        `Available seats cannot exceed unbooked capacity (${nextTotalSeats - bookedSeats})`,
        400,
      );
    }

    if (input.totalSeats !== undefined) {
      updatePayload.totalSeats = input.totalSeats;
    }
    if (input.availableSeats !== undefined) {
      updatePayload.availableSeats = input.availableSeats;
    }

    try {
      const updated = await EventModel.findByIdAndUpdate(id, updatePayload, {
        new: true,
        runValidators: true,
      });

      if (!updated) {
        throw new AppError('Event not found', 404);
      }

      return this.toEventDto(updated);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError('Event code already exists', 409);
      }
      throw error;
    }
  }

  public async deleteEvent(id: string): Promise<void> {
    const hasBookings = await BookingModel.exists({ event: id });
    if (hasBookings) {
      throw new AppError('Cannot delete an event that has existing bookings', 409);
    }

    const deleted = await EventModel.findByIdAndDelete(id);
    if (!deleted) {
      throw new AppError('Event not found', 404);
    }
  }

  public async getEventById(id: string): Promise<EventDto> {
    const event = await EventModel.findById(id);
    if (!event) {
      throw new AppError('Event not found', 404);
    }
    return this.toEventDto(event);
  }

  public async addSeats(id: string, seats: number): Promise<EventDto> {
    const updated = await EventModel.findByIdAndUpdate(
      id,
      { $inc: { totalSeats: seats, availableSeats: seats } },
      { new: true, runValidators: true },
    );

    if (!updated) {
      throw new AppError('Event not found', 404);
    }

    return this.toEventDto(updated);
  }

  public async listUpcomingEvents(query: ListEventsQuery): Promise<PaginatedEventsDto> {
    const now = new Date();
    const dateFilter: Record<string, Date> = { $gt: now };

    if (query.startDate) {
      const start = new Date(query.startDate);
      if (start > now) {
        dateFilter.$gte = start;
      }
    }

    if (query.endDate) {
      dateFilter.$lte = new Date(query.endDate);
    }

    const filter: Record<string, unknown> = {
      dateTime: dateFilter,
    };

    if (query.name) {
      filter.name = { $regex: escapeRegex(query.name.trim()), $options: 'i' };
    }
    if (query.venue) {
      filter.venue = { $regex: escapeRegex(query.venue.trim()), $options: 'i' };
    }
    if (query.category) {
      filter.category = { $regex: escapeRegex(query.category.trim()), $options: 'i' };
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (query.minPrice !== undefined) {
        priceFilter.$gte = query.minPrice;
      }
      if (query.maxPrice !== undefined) {
        priceFilter.$lte = query.maxPrice;
      }
      filter.ticketPrice = priceFilter;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ?? 'dateTime';
    const sortOrder = query.sortOrder === 'desc' ? -1 : 1;

    const [events, total] = await Promise.all([
      EventModel.find(filter)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit),
      EventModel.countDocuments(filter),
    ]);

    return {
      events: events.map((event) => this.toEventDto(event)),
      pagination: {
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
