import mongoose from 'mongoose';
import { EventModel } from '../src/models/event.model';

describe('Event Mongoose Model Schema & Indexes', () => {
  it('should validate a valid event with all required fields and normalize eventCode', async () => {
    const event = new EventModel({
      eventCode: 'evt-2026-001',
      name: 'Summer Jazz Festival',
      venue: 'Central Amphitheater',
      category: 'Music',
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 49.99,
      totalSeats: 200,
      availableSeats: 200,
    });

    await expect(event.validate()).resolves.toBeUndefined();
    expect(event.eventCode).toBe('EVT-2026-001');
  });

  it('should fail validation for missing required fields, negative price, or invalid seats', async () => {
    const invalidEvent = new EventModel({
      ticketPrice: -15,
      totalSeats: 0,
      availableSeats: -5,
    });

    let caughtError: mongoose.Error.ValidationError | undefined;
    try {
      await invalidEvent.validate();
    } catch (error) {
      caughtError = error as mongoose.Error.ValidationError;
    }

    expect(caughtError).toBeInstanceOf(mongoose.Error.ValidationError);
    expect(caughtError?.errors.eventCode).toBeDefined();
    expect(caughtError?.errors.name).toBeDefined();
    expect(caughtError?.errors.venue).toBeDefined();
    expect(caughtError?.errors.category).toBeDefined();
    expect(caughtError?.errors.dateTime).toBeDefined();
    expect(caughtError?.errors.ticketPrice).toBeDefined();
    expect(caughtError?.errors.totalSeats).toBeDefined();
    expect(caughtError?.errors.availableSeats).toBeDefined();
  });

  it('should define unique eventCode index and query indexes', () => {
    const indexes = EventModel.schema.indexes();

    const eventCodeIndex = indexes.find(([fields]) => fields.eventCode === 1);
    expect(eventCodeIndex).toBeDefined();
    expect(eventCodeIndex?.[1]).toEqual(expect.objectContaining({ unique: true }));

    const dateTimeIndex = indexes.find(([fields]) => fields.dateTime === 1);
    expect(dateTimeIndex).toBeDefined();
  });
});
