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

function isTransactionUnsupportedError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const errObj = error as {
    code?: number;
    codeName?: string;
    message?: string;
    originalError?: { code?: number; message?: string };
  };

  if (errObj.code === 20 || errObj.originalError?.code === 20) {
    return true;
  }

  const messages = [errObj.message, errObj.originalError?.message].filter(
    (msg): msg is string => typeof msg === 'string',
  );

  return messages.some(
    (msg) =>
      msg.includes('Transaction numbers are only allowed on a replica set member') ||
      msg.includes('does not support retryable writes'),
  );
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

  private async supportsTransactions(): Promise<boolean> {
    const connection = mongoose.connection;
    if (connection.readyState !== 1 || !connection.db) {
      return true;
    }

    try {
      const hello = await connection.db.admin().command({ hello: 1 });
      return Boolean(hello.setName || hello.msg === 'isdbgrid');
    } catch {
      return false;
    }
  }

  private async runWithOptionalTransaction<T>(
    work: (session?: mongoose.ClientSession) => Promise<T>,
  ): Promise<T> {
    const canUseTransactions = await this.supportsTransactions();
    if (!canUseTransactions) {
      return work(undefined);
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    let fallbackWithoutTransaction = false;

    try {
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (error) {
      await session.abortTransaction();
      if (isTransactionUnsupportedError(error)) {
        fallbackWithoutTransaction = true;
      } else {
        throw error;
      }
    } finally {
      await session.endSession();
    }

    if (fallbackWithoutTransaction) {
      return work(undefined);
    }

    throw new AppError('Transaction failed unexpectedly', 500);
  }

  public async createBooking(
    userId: string,
    input: CreateBookingInput,
  ): Promise<CreateBookingResult> {
    return this.runWithOptionalTransaction(async (session) => {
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
        session ? { new: true, session } : { new: true },
      );

      if (!updatedEvent) {
        const event = session
          ? await EventModel.findById(input.eventId).session(session)
          : await EventModel.findById(input.eventId);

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

      let createdBooking: BookingLike;
      try {
        const createdDocs = await BookingModel.create(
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
          session ? { session } : undefined,
        );
        createdBooking = createdDocs[0];
      } catch (error) {
        if (!session) {
          await EventModel.updateOne(
            { _id: input.eventId },
            { $inc: { availableSeats: input.tickets } },
          );
        }
        throw error;
      }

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
    return this.runWithOptionalTransaction(async (session) => {
      const booking = session
        ? await BookingModel.findById(bookingId).session(session)
        : await BookingModel.findById(bookingId);

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      if (String(booking.user) !== userId) {
        throw new AppError('Forbidden: you can only cancel your own booking', 403);
      }

      if (booking.status === 'cancelled') {
        throw new AppError('Booking is already cancelled', 400);
      }

      const event = session
        ? await EventModel.findById(booking.event).session(session)
        : await EventModel.findById(booking.event);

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
        session ? { new: true, session } : { new: true },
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
        session ? { new: true, session } : { new: true },
      );

      if (!restoredEvent) {
        if (!session) {
          await BookingModel.updateOne(
            { _id: bookingId, status: 'cancelled' },
            { $set: { status: 'confirmed' }, $unset: { cancelledAt: 1 } },
          );
        }
        throw new AppError('Available seats cannot exceed total seats', 400);
      }

      return {
        booking: this.toBookingDto(cancelledBooking),
        availableSeats: restoredEvent.availableSeats,
      };
    });
  }
}
