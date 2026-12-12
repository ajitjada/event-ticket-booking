import mongoose from 'mongoose';
import { BookingModel, BookingStatus } from '../models/booking.model';
import { EventModel } from '../models/event.model';
import { AppError } from '../utils/app-error';
import { CreateBookingInput } from '../validators/booking.validator';

export interface BookingDto {
  id: string;
  user: string;
  event: unknown;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt?: Date;
}

export interface CreateBookingResult {
  booking: BookingDto;
  availableSeats: number;
}

interface BookingLike {
  _id: unknown;
  user: unknown;
  event: unknown;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt?: Date;
}

export class BookingService {
  private toBookingDto(booking: BookingLike): BookingDto {
    return {
      id: String(booking._id),
      user: String(booking.user),
      event:
        typeof booking.event === 'object' &&
        booking.event !== null &&
        '_id' in booking.event
          ? booking.event
          : String(booking.event),
      tickets: booking.tickets,
      totalPrice: booking.totalPrice,
      status: booking.status,
      bookedAt: booking.bookedAt,
      ...(booking.cancelledAt ? { cancelledAt: booking.cancelledAt } : {}),
    };
  }

  private async runInTransaction<T>(
    work: (session: mongoose.ClientSession) => Promise<T>,
  ): Promise<T> {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  public async createBooking(
    userId: string,
    input: CreateBookingInput,
  ): Promise<CreateBookingResult> {
    return this.runInTransaction(async (session) => {
      const now = new Date();

      const updatedEvent = await EventModel.findOneAndUpdate(
        {
          _id: input.eventId,
          dateTime: { $gt: now },
          availableSeats: { $gte: input.tickets },
        },
        {
          $inc: { availableSeats: -input.tickets },
        },
        {
          new: true,
          session,
        },
      );

      if (!updatedEvent) {
        const event = await EventModel.findById(input.eventId).session(session);
        if (!event) {
          throw new AppError('Event not found', 404);
        }
        if (event.dateTime <= now) {
          throw new AppError('Cannot book tickets for a past event', 400);
        }
        if (event.availableSeats === 0) {
          throw new AppError('Event is sold out', 400);
        }
        throw new AppError('Not enough available seats', 400);
      }

      const totalPrice = Number((input.tickets * updatedEvent.ticketPrice).toFixed(2));
      const bookedAt = new Date();

      const [createdBooking] = await BookingModel.create(
        [
          {
            user: userId,
            event: input.eventId,
            tickets: input.tickets,
            totalPrice,
            status: 'confirmed',
            bookedAt,
          },
        ],
        { session },
      );

      return {
        booking: this.toBookingDto(createdBooking),
        availableSeats: updatedEvent.availableSeats,
      };
    });
  }

  public async getUserBookings(userId: string): Promise<BookingDto[]> {
    const bookings = await BookingModel.find({ user: userId })
      .populate('event')
      .sort({ bookedAt: -1 });

    return bookings.map((booking) => this.toBookingDto(booking));
  }

  public async getBookingById(bookingId: string, userId: string): Promise<BookingDto> {
    const booking = await BookingModel.findById(bookingId).populate('event');
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (String(booking.user) !== userId) {
      throw new AppError('Forbidden: you cannot access another user booking', 403);
    }

    return this.toBookingDto(booking);
  }

  public async cancelBooking(bookingId: string, userId: string): Promise<CreateBookingResult> {
    return this.runInTransaction(async (session) => {
      const booking = await BookingModel.findById(bookingId).session(session);
      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      if (String(booking.user) !== userId) {
        throw new AppError('Forbidden: you can only cancel your own booking', 403);
      }

      if (booking.status === 'cancelled') {
        throw new AppError('Booking is already cancelled', 400);
      }

      const event = await EventModel.findById(booking.event).session(session);
      if (!event) {
        throw new AppError('Event not found', 404);
      }

      if (event.dateTime <= new Date()) {
        throw new AppError('Cannot cancel booking after the event has started', 400);
      }

      const cancelledBooking = await BookingModel.findOneAndUpdate(
        {
          _id: bookingId,
          user: userId,
          status: 'confirmed',
        },
        {
          $set: { status: 'cancelled', cancelledAt: new Date() },
        },
        { new: true, session },
      );

      if (!cancelledBooking) {
        throw new AppError('Booking is already cancelled', 400);
      }

      const restoredEvent = await EventModel.findOneAndUpdate(
        {
          _id: booking.event,
          $expr: {
            $lte: [{ $add: ['$availableSeats', booking.tickets] }, '$totalSeats'],
          },
        },
        {
          $inc: { availableSeats: booking.tickets },
        },
        { new: true, session },
      );

      if (!restoredEvent) {
        throw new AppError('Available seats cannot exceed total seats', 400);
      }

      return {
        booking: this.toBookingDto(cancelledBooking),
        availableSeats: restoredEvent.availableSeats,
      };
    });
  }
}
