import mongoose from 'mongoose';
import { BookingModel } from '../src/models/booking.model';

describe('Booking Mongoose Model Schema & Indexes', () => {
  it('should validate a valid confirmed booking with user, event, tickets, totalPrice, and bookedAt', async () => {
    const booking = new BookingModel({
      user: new mongoose.Types.ObjectId(),
      event: new mongoose.Types.ObjectId(),
      tickets: 2,
      totalPrice: 150,
    });

    await expect(booking.validate()).resolves.toBeUndefined();
    expect(booking.status).toBe('confirmed');
    expect(booking.bookedAt).toBeInstanceOf(Date);
  });

  it('should fail validation for missing required fields, non-integer tickets, or negative values', async () => {
    const invalidBooking = new BookingModel({
      tickets: 1.5,
      totalPrice: -10,
      status: 'pending',
    });

    let caughtError: mongoose.Error.ValidationError | undefined;
    try {
      await invalidBooking.validate();
    } catch (error) {
      caughtError = error as mongoose.Error.ValidationError;
    }

    expect(caughtError).toBeInstanceOf(mongoose.Error.ValidationError);
    expect(caughtError?.errors.user).toBeDefined();
    expect(caughtError?.errors.event).toBeDefined();
    expect(caughtError?.errors.tickets).toBeDefined();
    expect(caughtError?.errors.totalPrice).toBeDefined();
    expect(caughtError?.errors.status).toBeDefined();
  });

  it('should define user and event query indexes', () => {
    const indexes = BookingModel.schema.indexes();

    const userBookedAtIndex = indexes.find(
      ([fields]) => fields.user === 1 && fields.bookedAt === -1,
    );
    expect(userBookedAtIndex).toBeDefined();

    const eventStatusIndex = indexes.find(
      ([fields]) => fields.event === 1 && fields.status === 1,
    );
    expect(eventStatusIndex).toBeDefined();
  });
});
