import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-tdd';
process.env.JWT_EXPIRES_IN = '1h';

jest.mock('../src/models/event.model', () => ({
  __esModule: true,
  EventModel: {
    findOne: jest.fn(),
    create: jest.fn(),
    findById: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
  },
}));

jest.mock('../src/models/booking.model', () => ({
  __esModule: true,
  BookingModel: {
    create: jest.fn(),
    find: jest.fn(),
    findById: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
  },
}));

import app from '../src/app';
import { BookingModel } from '../src/models/booking.model';
import { EventModel } from '../src/models/event.model';

const mockedEventModel = EventModel as unknown as {
  findById: jest.Mock;
  findOneAndUpdate: jest.Mock;
  updateOne: jest.Mock;
};

const mockedBookingModel = BookingModel as unknown as {
  create: jest.Mock;
  find: jest.Mock;
  findById: jest.Mock;
  findOneAndUpdate: jest.Mock;
  updateOne: jest.Mock;
};

function createToken(role: 'user' | 'admin', id: string): string {
  return jwt.sign(
    { sub: id, email: `${role}@example.com`, role },
    process.env.JWT_SECRET as string,
    { expiresIn: '1h' },
  );
}

function buildSessionSpy() {
  const mockSession = {
    startTransaction: jest.fn(),
    commitTransaction: jest.fn().mockResolvedValue(undefined),
    abortTransaction: jest.fn().mockResolvedValue(undefined),
    endSession: jest.fn().mockResolvedValue(undefined),
  };
  jest.spyOn(mongoose, 'startSession').mockResolvedValue(mockSession as never);
  return mockSession;
}

describe('Ticket Booking API (/api/bookings) - Feature 1: Create Booking', () => {
  const userId = '507f1f77bcf86cd799439011';
  const eventId = '507f1f77bcf86cd799439021';
  const bookingId = '507f1f77bcf86cd799439031';
  const userToken = createToken('user', userId);
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('1, 4, 11, 12, 13, 14, 15. Authenticated user can book minimum 1+ tickets, reducing seats and saving refs, quantity, totalPrice, bookedAt, confirmed status', async () => {
    const mockSession = buildSessionSpy();
    const bookedAt = new Date();

    mockedEventModel.findOneAndUpdate.mockResolvedValue({
      _id: eventId,
      eventCode: 'CONCERT-1',
      name: 'Live Concert',
      venue: 'Main Hall',
      category: 'Music',
      dateTime: futureDate,
      ticketPrice: 75.5,
      totalSeats: 100,
      availableSeats: 97,
    });

    mockedBookingModel.create.mockImplementation(async (docs) => [
      {
        _id: bookingId,
        ...docs[0],
        bookedAt,
      },
    ]);

    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 3 });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);

    // Verify atomic conditional update on EventModel with session
    expect(mockedEventModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: eventId,
        dateTime: expect.objectContaining({ $gt: expect.any(Date) }),
        availableSeats: { $gte: 3 },
      }),
      { $inc: { availableSeats: -3 } },
      { new: true, session: mockSession },
    );

    // Verify BookingModel.create received user, event, tickets, calculated totalPrice, confirmed status, bookedAt, and session
    expect(mockedBookingModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          user: userId,
          event: eventId,
          tickets: 3,
          totalPrice: 226.5,
          status: 'confirmed',
          bookedAt: expect.any(Date),
        }),
      ],
      { session: mockSession },
    );

    expect(response.body.data.booking).toEqual(
      expect.objectContaining({
        id: bookingId,
        user: userId,
        event: eventId,
        tickets: 3,
        totalPrice: 226.5,
        status: 'confirmed',
      }),
    );
    expect(response.body.data.booking.bookedAt).toBeDefined();
    expect(response.body.data.availableSeats).toBe(97);
    expect(mockSession.startTransaction).toHaveBeenCalledTimes(1);
    expect(mockSession.commitTransaction).toHaveBeenCalledTimes(1);
    expect(mockSession.abortTransaction).not.toHaveBeenCalled();
    expect(mockSession.endSession).toHaveBeenCalledTimes(1);

    // Also verify minimum quantity = 1 succeeds
    mockedEventModel.findOneAndUpdate.mockResolvedValue({
      _id: eventId,
      ticketPrice: 50,
      totalSeats: 100,
      availableSeats: 96,
    });
    const minQtyRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 1 });
    expect(minQtyRes.status).toBe(201);
    expect(minQtyRes.body.data.booking.tickets).toBe(1);
    expect(minQtyRes.body.data.booking.totalPrice).toBe(50);
  });

  it('should reject unauthenticated booking requests with 401', async () => {
    const response = await request(app).post('/api/bookings').send({ eventId, tickets: 2 });
    expect(response.status).toBe(401);
  });

  it('2. Booking request must contain tickets (400)', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(mockedEventModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('3, 5, 6, 7. Reject zero, negative, non-numeric, and decimal ticket quantities (400)', async () => {
    for (const invalidTickets of [0, -2, 1.5, '2', null]) {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId, tickets: invalidTickets });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    }
    expect(mockedEventModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('8. Reject tickets exceeding available seats without decreasing seats', async () => {
    const mockSession = buildSessionSpy();
    mockedEventModel.findOneAndUpdate.mockResolvedValue(null);
    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: eventId,
        dateTime: futureDate,
        totalSeats: 100,
        availableSeats: 2,
      }),
    });

    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 5 });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(mockedBookingModel.create).not.toHaveBeenCalled();
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
    expect(mockSession.commitTransaction).not.toHaveBeenCalled();
  });

  it('9. Reject booking for past events without decreasing seats', async () => {
    const mockSession = buildSessionSpy();
    mockedEventModel.findOneAndUpdate.mockResolvedValue(null);
    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: eventId,
        dateTime: new Date(Date.now() - 60 * 60 * 1000),
        totalSeats: 100,
        availableSeats: 50,
      }),
    });

    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 2 });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(mockedBookingModel.create).not.toHaveBeenCalled();
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
  });

  it('10. Reject booking when event is sold out without decreasing seats', async () => {
    const mockSession = buildSessionSpy();
    mockedEventModel.findOneAndUpdate.mockResolvedValue(null);
    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: eventId,
        dateTime: futureDate,
        totalSeats: 100,
        availableSeats: 0,
      }),
    });

    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 1 });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(mockedBookingModel.create).not.toHaveBeenCalled();
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
  });

  it('should abort transaction and roll back if booking persistence fails after seat update', async () => {
    const mockSession = buildSessionSpy();
    mockedEventModel.findOneAndUpdate.mockResolvedValue({
      _id: eventId,
      ticketPrice: 50,
      totalSeats: 100,
      availableSeats: 98,
    });
    mockedBookingModel.create.mockRejectedValue(new Error('Database write failure'));

    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 2 });

    expect(response.status).toBe(500);
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
    expect(mockSession.commitTransaction).not.toHaveBeenCalled();
    expect(mockSession.endSession).toHaveBeenCalledTimes(1);
  });
});

describe('Ticket Booking API (/api/bookings) - Feature 2: View & Cancellation', () => {
  const ownerId = '507f1f77bcf86cd799439011';
  const otherUserId = '507f1f77bcf86cd799439099';
  const eventId = '507f1f77bcf86cd799439021';
  const bookingId = '507f1f77bcf86cd799439031';
  const ownerToken = createToken('user', ownerId);
  const otherUserToken = createToken('user', otherUserId);
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 60 * 60 * 1000);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('16. User can view their own bookings (list and detail)', async () => {
    const mockBookings = [
      {
        _id: bookingId,
        user: ownerId,
        event: {
          _id: eventId,
          eventCode: 'EVT-1',
          name: 'Jazz Night',
          venue: 'Arena',
          category: 'Music',
          dateTime: futureDate,
          ticketPrice: 50,
        },
        tickets: 2,
        totalPrice: 100,
        status: 'confirmed',
        bookedAt: new Date(),
      },
    ];

    const sortMock = jest.fn().mockResolvedValue(mockBookings);
    const populateMock = jest.fn().mockReturnValue({ sort: sortMock });
    mockedBookingModel.find.mockReturnValue({ populate: populateMock });

    const listRes = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(mockedBookingModel.find).toHaveBeenCalledWith({ user: ownerId });
    expect(listRes.body.data.bookings).toHaveLength(1);
    expect(listRes.body.data.bookings[0].id).toBe(bookingId);

    const detailPopulateMock = jest.fn().mockResolvedValue(mockBookings[0]);
    mockedBookingModel.findById.mockReturnValue({ populate: detailPopulateMock });

    const detailRes = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.booking.id).toBe(bookingId);
  });

  it("17. User cannot view another user's booking (403)", async () => {
    const populateMock = jest.fn().mockResolvedValue({
      _id: bookingId,
      user: ownerId,
      event: eventId,
      tickets: 2,
      totalPrice: 100,
      status: 'confirmed',
      bookedAt: new Date(),
    });
    mockedBookingModel.findById.mockReturnValue({ populate: populateMock });

    const response = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${otherUserToken}`);

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
  });

  it('18, 21, 22. Booking owner can cancel before event starts, restoring available seats and marking status cancelled', async () => {
    const mockSession = buildSessionSpy();
    const cancelledAt = new Date();

    mockedBookingModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: bookingId,
        user: ownerId,
        event: eventId,
        tickets: 3,
        totalPrice: 150,
        status: 'confirmed',
        bookedAt: new Date(),
      }),
    });

    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: eventId,
        dateTime: futureDate,
        totalSeats: 100,
        availableSeats: 90,
      }),
    });

    mockedBookingModel.findOneAndUpdate.mockResolvedValue({
      _id: bookingId,
      user: ownerId,
      event: eventId,
      tickets: 3,
      totalPrice: 150,
      status: 'cancelled',
      bookedAt: new Date(),
      cancelledAt,
    });

    mockedEventModel.findOneAndUpdate.mockResolvedValue({
      _id: eventId,
      totalSeats: 100,
      availableSeats: 93,
    });

    const response = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.booking.status).toBe('cancelled');
    expect(response.body.data.availableSeats).toBe(93);

    expect(mockedBookingModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: bookingId, user: ownerId, status: 'confirmed' },
      { $set: { status: 'cancelled', cancelledAt: expect.any(Date) } },
      { new: true, session: mockSession },
    );

    expect(mockedEventModel.findOneAndUpdate).toHaveBeenCalledWith(
      {
        _id: eventId,
        $expr: {
          $lte: [{ $add: ['$availableSeats', 3] }, '$totalSeats'],
        },
      },
      { $inc: { availableSeats: 3 } },
      { new: true, session: mockSession },
    );

    expect(mockSession.commitTransaction).toHaveBeenCalledTimes(1);
    expect(mockSession.abortTransaction).not.toHaveBeenCalled();
  });

  it('19. Another user cannot cancel the booking (403)', async () => {
    const mockSession = buildSessionSpy();
    mockedBookingModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: bookingId,
        user: ownerId,
        event: eventId,
        tickets: 2,
        status: 'confirmed',
      }),
    });

    const response = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);

    expect(response.status).toBe(403);
    expect(mockedBookingModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(mockedEventModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
  });

  it('20. Reject cancellation after event starts (400)', async () => {
    const mockSession = buildSessionSpy();
    mockedBookingModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: bookingId,
        user: ownerId,
        event: eventId,
        tickets: 2,
        status: 'confirmed',
      }),
    });

    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: eventId,
        dateTime: pastDate,
        totalSeats: 100,
        availableSeats: 90,
      }),
    });

    const response = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(400);
    expect(mockedBookingModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(mockedEventModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
  });

  it('23. Reject cancelling an already cancelled booking and never restore seats twice', async () => {
    const mockSession = buildSessionSpy();
    mockedBookingModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: bookingId,
        user: ownerId,
        event: eventId,
        tickets: 2,
        status: 'cancelled',
      }),
    });

    const response = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(400);
    expect(mockedEventModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
  });

  it('24. Seats must never exceed totalSeats on cancellation (aborts transaction if guard fails)', async () => {
    const mockSession = buildSessionSpy();
    mockedBookingModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: bookingId,
        user: ownerId,
        event: eventId,
        tickets: 15,
        status: 'confirmed',
      }),
    });

    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: eventId,
        dateTime: futureDate,
        totalSeats: 100,
        availableSeats: 95,
      }),
    });

    mockedBookingModel.findOneAndUpdate.mockResolvedValue({
      _id: bookingId,
      user: ownerId,
      event: eventId,
      tickets: 15,
      status: 'cancelled',
    });

    // Guarded atomic update rejects because 95 + 15 > 100
    mockedEventModel.findOneAndUpdate.mockResolvedValue(null);

    const response = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(400);
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
    expect(mockSession.commitTransaction).not.toHaveBeenCalled();
  });

  it('should prevent overbooking under concurrent booking requests and return 404 for missing resources', async () => {
    // 1. Concurrent booking race simulation: 3 seats left, two users concurrently request 3 seats
    const mockSession1 = {
      startTransaction: jest.fn(),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      abortTransaction: jest.fn().mockResolvedValue(undefined),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    const mockSession2 = {
      startTransaction: jest.fn(),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      abortTransaction: jest.fn().mockResolvedValue(undefined),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    jest
      .spyOn(mongoose, 'startSession')
      .mockResolvedValueOnce(mockSession1 as never)
      .mockResolvedValueOnce(mockSession2 as never)
      .mockResolvedValueOnce(mockSession1 as never)
      .mockResolvedValueOnce(mockSession2 as never);

    let remainingSeats = 3;
    mockedEventModel.findOneAndUpdate.mockImplementation(async (filter) => {
      const requested = filter.availableSeats?.$gte ?? 0;
      if (remainingSeats >= requested) {
        remainingSeats -= requested;
        return {
          _id: eventId,
          ticketPrice: 50,
          totalSeats: 10,
          availableSeats: remainingSeats,
        };
      }
      return null;
    });
    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        _id: eventId,
        dateTime: futureDate,
        totalSeats: 10,
        availableSeats: 0,
      }),
    });
    mockedBookingModel.create.mockImplementation(async (docs) => [
      { _id: bookingId, ...docs[0], bookedAt: new Date() },
    ]);

    const [firstRes, secondRes] = await Promise.all([
      request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ eventId, tickets: 3 }),
      request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ eventId, tickets: 3 }),
    ]);

    const statuses = [firstRes.status, secondRes.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 400]);
    expect(remainingSeats).toBe(0);
    expect(mockedBookingModel.create).toHaveBeenCalledTimes(1);

    // 2. Booking non-existent event -> 404
    mockedEventModel.findOneAndUpdate.mockResolvedValue(null);
    mockedEventModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue(null),
    });
    const missingEventBookRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ eventId, tickets: 1 });
    expect(missingEventBookRes.status).toBe(404);

    // 3. Get missing booking -> 404
    mockedBookingModel.findById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(null),
    });
    const missingGetRes = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(missingGetRes.status).toBe(404);

    // 4. Cancel missing booking -> 404
    mockedBookingModel.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue(null),
    });
    const missingCancelRes = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(missingCancelRes.status).toBe(404);
  });
});

describe('Ticket Booking API (/api/bookings) - Standalone MongoDB Fallback & Compensation', () => {
  const userId = '507f1f77bcf86cd799439011';
  const eventId = '507f1f77bcf86cd799439021';
  const bookingId = '507f1f77bcf86cd799439031';
  const userToken = createToken('user', userId);
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('should fall back to atomic operations when MongoDB does not support transactions (code 20)', async () => {
    const mockSession = buildSessionSpy();
    const standaloneTxError = Object.assign(
      new Error('Transaction numbers are only allowed on a replica set member or mongos'),
      { code: 20, codeName: 'IllegalOperation' },
    );

    mockedEventModel.findOneAndUpdate
      .mockRejectedValueOnce(standaloneTxError)
      .mockResolvedValueOnce({
        _id: eventId,
        ticketPrice: 45,
        totalSeats: 150,
        availableSeats: 149,
      });

    mockedBookingModel.create.mockImplementation(async (docs) => [
      {
        _id: bookingId,
        ...docs[0],
        bookedAt: new Date(),
      },
    ]);

    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 1 });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.booking.tickets).toBe(1);
    expect(response.body.data.booking.totalPrice).toBe(45);
    expect(response.body.data.availableSeats).toBe(149);
    expect(mockSession.abortTransaction).toHaveBeenCalledTimes(1);
    expect(mockSession.endSession).toHaveBeenCalledTimes(1);
    expect(mockedEventModel.findOneAndUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        _id: eventId,
        availableSeats: { $gte: 1 },
      }),
      { $inc: { availableSeats: -1 } },
      { new: true },
    );
  });

  it('should compensate by restoring seats if booking creation fails in standalone fallback mode', async () => {
    buildSessionSpy();
    const standaloneTxError = Object.assign(
      new Error('Transaction numbers are only allowed on a replica set member or mongos'),
      { code: 20 },
    );

    mockedEventModel.findOneAndUpdate
      .mockRejectedValueOnce(standaloneTxError)
      .mockResolvedValueOnce({
        _id: eventId,
        ticketPrice: 45,
        totalSeats: 150,
        availableSeats: 148,
      });
    mockedEventModel.updateOne.mockResolvedValue({ modifiedCount: 1 });
    mockedBookingModel.create.mockRejectedValue(new Error('Unexpected write failure'));

    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ eventId, tickets: 2 });

    expect(response.status).toBe(500);
    expect(mockedEventModel.updateOne).toHaveBeenCalledWith(
      { _id: eventId },
      { $inc: { availableSeats: 2 } },
    );
  });

  it('should support standalone cancellation and revert status if seat restoration fails', async () => {
    buildSessionSpy();
    const standaloneTxError = Object.assign(
      new Error('Transaction numbers are only allowed on a replica set member or mongos'),
      { code: 20 },
    );

    mockedBookingModel.findById
      .mockReturnValueOnce({
        session: jest.fn().mockRejectedValue(standaloneTxError),
      })
      .mockResolvedValueOnce({
        _id: bookingId,
        user: userId,
        event: eventId,
        tickets: 10,
        status: 'confirmed',
      });

    mockedEventModel.findById.mockResolvedValueOnce({
      _id: eventId,
      dateTime: futureDate,
      totalSeats: 100,
      availableSeats: 95,
    });

    mockedBookingModel.findOneAndUpdate.mockResolvedValueOnce({
      _id: bookingId,
      user: userId,
      event: eventId,
      tickets: 10,
      status: 'cancelled',
    });

    mockedEventModel.findOneAndUpdate.mockResolvedValueOnce(null);
    mockedBookingModel.updateOne.mockResolvedValue({ modifiedCount: 1 });

    const response = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(400);
    expect(mockedBookingModel.updateOne).toHaveBeenCalledWith(
      { _id: bookingId, status: 'cancelled' },
      { $set: { status: 'confirmed' }, $unset: { cancelledAt: 1 } },
    );
  });
});
