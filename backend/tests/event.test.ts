import jwt from 'jsonwebtoken';
import request from 'supertest';

process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-tdd';
process.env.JWT_EXPIRES_IN = '1h';

jest.mock('../src/models/event.model', () => ({
  __esModule: true,
  EventModel: {
    findOne: jest.fn(),
    create: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
  },
}));

jest.mock('../src/models/booking.model', () => ({
  __esModule: true,
  BookingModel: {
    exists: jest.fn(),
    aggregate: jest.fn(),
  },
}));

import app from '../src/app';
import { BookingModel } from '../src/models/booking.model';
import { EventModel } from '../src/models/event.model';

const mockedEventModel = EventModel as unknown as {
  findOne: jest.Mock;
  create: jest.Mock;
  findById: jest.Mock;
  findByIdAndUpdate: jest.Mock;
  findByIdAndDelete: jest.Mock;
  find: jest.Mock;
  countDocuments: jest.Mock;
};

const mockedBookingModel = BookingModel as unknown as {
  exists: jest.Mock;
  aggregate: jest.Mock;
};

function createToken(role: 'user' | 'admin', id = '507f1f77bcf86cd799439099'): string {
  return jwt.sign(
    { sub: id, email: `${role}@example.com`, role },
    process.env.JWT_SECRET as string,
    { expiresIn: '1h' },
  );
}

function buildFutureIso(daysAhead = 7): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function setupFindChain(events: unknown[], total = events.length) {
  const limitMock = jest.fn().mockResolvedValue(events);
  const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
  const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
  mockedEventModel.find.mockReturnValue({ sort: sortMock });
  mockedEventModel.countDocuments.mockResolvedValue(total);
  return { sortMock, skipMock, limitMock };
}

describe('Event Management API (/api/events)', () => {
  const adminToken = createToken('admin', '507f1f77bcf86cd799439001');
  const userToken = createToken('user', '507f1f77bcf86cd799439002');
  const validEventId = '507f1f77bcf86cd799439011';

  beforeEach(() => {
    jest.clearAllMocks();
    mockedBookingModel.exists.mockResolvedValue(null);
    mockedBookingModel.aggregate.mockResolvedValue([]);
  });

  describe('POST /api/events (Create Event)', () => {
    const validPayload = {
      eventCode: 'rock-2026',
      name: 'Rock Night Live',
      venue: 'Grand Arena',
      category: 'Music',
      dateTime: buildFutureIso(10),
      ticketPrice: 75,
      totalSeats: 500,
    };

    it('1. Admin can create an event', async () => {
      mockedEventModel.findOne.mockResolvedValue(null);
      mockedEventModel.create.mockImplementation(async (data) => ({
        _id: validEventId,
        ...data,
      }));

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.event).toEqual(
        expect.objectContaining({
          id: validEventId,
          eventCode: 'ROCK-2026',
          name: 'Rock Night Live',
          venue: 'Grand Arena',
          category: 'Music',
          ticketPrice: 75,
          totalSeats: 500,
          availableSeats: 500,
        }),
      );
    });

    it('2. Normal user cannot create an event (403)', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validPayload);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(mockedEventModel.create).not.toHaveBeenCalled();
    });

    it('3. should reject duplicate event codes with 409', async () => {
      mockedEventModel.findOne.mockResolvedValue({
        _id: validEventId,
        eventCode: 'ROCK-2026',
      });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(mockedEventModel.create).not.toHaveBeenCalled();
    });

    it('4. should reject missing event fields with 400', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Incomplete Event',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(mockedEventModel.create).not.toHaveBeenCalled();
    });

    it('5. should reject invalid ticket prices with 400', async () => {
      const negativePriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, ticketPrice: -25 });

      expect(negativePriceRes.status).toBe(400);
      expect(negativePriceRes.body.success).toBe(false);

      const nonNumericPriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, ticketPrice: 'free' });

      expect(nonNumericPriceRes.status).toBe(400);
      expect(nonNumericPriceRes.body.success).toBe(false);
    });

    it('6. should reject negative or invalid seat counts with 400', async () => {
      const zeroSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, totalSeats: 0 });
      expect(zeroSeatsRes.status).toBe(400);

      const negativeAvailableRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, availableSeats: -1 });
      expect(negativeAvailableRes.status).toBe(400);

      const fractionalSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, totalSeats: 10.5 });
      expect(fractionalSeatsRes.status).toBe(400);

      const exceedingAvailableRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, totalSeats: 50, availableSeats: 60 });
      expect(exceedingAvailableRes.status).toBe(400);

      const pastDateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          dateTime: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        });
      expect(pastDateRes.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id (Update Event)', () => {
    const existingEvent = {
      _id: validEventId,
      eventCode: 'ROCK-2026',
      name: 'Rock Night Live',
      venue: 'Grand Arena',
      category: 'Music',
      dateTime: new Date(buildFutureIso(10)),
      ticketPrice: 75,
      totalSeats: 500,
      availableSeats: 500,
    };

    it('7. Admin can update event details', async () => {
      mockedEventModel.findById.mockResolvedValue(existingEvent);
      mockedEventModel.findOne.mockResolvedValue(null);
      mockedEventModel.findByIdAndUpdate.mockResolvedValue({
        ...existingEvent,
        name: 'Rock Night Reloaded',
        ticketPrice: 90,
      });

      const response = await request(app)
        .put(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Rock Night Reloaded',
          ticketPrice: 90,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.event.name).toBe('Rock Night Reloaded');
      expect(response.body.data.event.ticketPrice).toBe(90);
    });

    it('8. should reject updating an event with another event existing code (409)', async () => {
      mockedEventModel.findById.mockResolvedValue(existingEvent);
      mockedEventModel.findOne.mockResolvedValue({
        _id: '507f1f77bcf86cd799439022',
        eventCode: 'JAZZ-2026',
      });

      const response = await request(app)
        .put(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'jazz-2026',
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(mockedEventModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('10a. Normal user cannot update events (403)', async () => {
      const response = await request(app)
        .put(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Title' });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(mockedEventModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /api/events/:id (Delete Event)', () => {
    it('9. Admin can delete an event without existing bookings', async () => {
      mockedBookingModel.exists.mockResolvedValue(null);
      mockedEventModel.findByIdAndDelete.mockResolvedValue({
        _id: validEventId,
        eventCode: 'ROCK-2026',
      });

      const response = await request(app)
        .delete(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should reject deleting an event that has existing bookings (409)', async () => {
      mockedBookingModel.exists.mockResolvedValue({ _id: '507f1f77bcf86cd799439088' });

      const response = await request(app)
        .delete(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(mockedEventModel.findByIdAndDelete).not.toHaveBeenCalled();
    });

    it('10b. Normal user cannot delete events (403)', async () => {
      const response = await request(app)
        .delete(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(mockedEventModel.findByIdAndDelete).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/events (List, Search, Filter, Pagination & Sorting)', () => {
    const sampleUpcomingEvent = {
      _id: validEventId,
      eventCode: 'CONF-2026',
      name: 'Tech Summit 2026',
      venue: 'Convention Center',
      category: 'Technology',
      dateTime: new Date(buildFutureIso(14)),
      ticketPrice: 120,
      totalSeats: 300,
      availableSeats: 250,
    };

    it('11. Authenticated users can list upcoming events (unauthenticated rejected with 401)', async () => {
      const unauthRes = await request(app).get('/api/events');
      expect(unauthRes.status).toBe(401);

      setupFindChain([sampleUpcomingEvent], 1);

      const authRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(authRes.status).toBe(200);
      expect(authRes.body.success).toBe(true);
      expect(authRes.body.data.events).toHaveLength(1);
      expect(authRes.body.data.events[0]).toEqual(
        expect.objectContaining({
          id: validEventId,
          eventCode: 'CONF-2026',
          name: 'Tech Summit 2026',
        }),
      );
      expect(authRes.body.data.pagination).toEqual({
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      });
    });

    it('12. Past events should not appear in the upcoming events listing', async () => {
      setupFindChain([sampleUpcomingEvent], 1);
      const pastStartDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();

      const beforeRequest = Date.now();
      const response = await request(app)
        .get('/api/events')
        .query({ startDate: pastStartDate })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      const filterArg = mockedEventModel.find.mock.calls[0][0];
      expect(filterArg.dateTime).toBeDefined();
      expect(filterArg.dateTime.$gt).toBeInstanceOf(Date);
      expect(filterArg.dateTime.$gt.getTime()).toBeGreaterThanOrEqual(beforeRequest - 1000);
    });

    it('13. should search by event name', async () => {
      setupFindChain([sampleUpcomingEvent], 1);

      const response = await request(app)
        .get('/api/events')
        .query({ name: 'Tech Summit' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      const filterArg = mockedEventModel.find.mock.calls[0][0];
      expect(filterArg.name).toEqual({ $regex: 'Tech Summit', $options: 'i' });
    });

    it('14. should search by venue', async () => {
      setupFindChain([sampleUpcomingEvent], 1);

      const response = await request(app)
        .get('/api/events')
        .query({ venue: 'Convention' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      const filterArg = mockedEventModel.find.mock.calls[0][0];
      expect(filterArg.venue).toEqual({ $regex: 'Convention', $options: 'i' });
    });

    it('15. should search by category', async () => {
      setupFindChain([sampleUpcomingEvent], 1);

      const response = await request(app)
        .get('/api/events')
        .query({ category: 'Technology' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      const filterArg = mockedEventModel.find.mock.calls[0][0];
      expect(filterArg.category).toEqual({ $regex: 'Technology', $options: 'i' });
    });

    it('16. should search by date range', async () => {
      setupFindChain([sampleUpcomingEvent], 1);
      const startDate = buildFutureIso(5);
      const endDate = buildFutureIso(20);

      const response = await request(app)
        .get('/api/events')
        .query({ startDate, endDate })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      const filterArg = mockedEventModel.find.mock.calls[0][0];
      expect(filterArg.dateTime.$gte).toEqual(new Date(startDate));
      expect(filterArg.dateTime.$lte).toEqual(new Date(endDate));
    });

    it('17. should search by minimum and maximum ticket price', async () => {
      setupFindChain([sampleUpcomingEvent], 1);

      const response = await request(app)
        .get('/api/events')
        .query({ minPrice: '50', maxPrice: '150' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      const filterArg = mockedEventModel.find.mock.calls[0][0];
      expect(filterArg.ticketPrice).toEqual({ $gte: 50, $lte: 150 });

      const invalidPriceRange = await request(app)
        .get('/api/events')
        .query({ minPrice: '200', maxPrice: '50' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(invalidPriceRange.status).toBe(400);
    });

    it('18. should support pagination and sorting', async () => {
      const { sortMock, skipMock, limitMock } = setupFindChain([sampleUpcomingEvent], 15);

      const response = await request(app)
        .get('/api/events')
        .query({
          page: '2',
          limit: '5',
          sortBy: 'ticketPrice',
          sortOrder: 'desc',
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(sortMock).toHaveBeenCalledWith({ ticketPrice: -1 });
      expect(skipMock).toHaveBeenCalledWith(5);
      expect(limitMock).toHaveBeenCalledWith(5);
      expect(response.body.data.pagination).toEqual({
        total: 15,
        page: 2,
        limit: 5,
        totalPages: 3,
      });
    });
  });

  describe('POST /api/events/:id/add-seats (Add Seats)', () => {
    it('25. Only admin can add seats (normal user rejected with 403, unauthenticated with 401)', async () => {
      const unauthRes = await request(app)
        .post(`/api/events/${validEventId}/add-seats`)
        .send({ seats: 20 });
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .post(`/api/events/${validEventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 20 });
      expect(userRes.status).toBe(403);
      expect(mockedEventModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('26. Validate seats as a positive whole number (400)', async () => {
      for (const invalidSeats of [0, -10, 5.5, '25', undefined]) {
        const res = await request(app)
          .post(`/api/events/${validEventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(invalidSeats === undefined ? {} : { seats: invalidSeats });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
      expect(mockedEventModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('27. Admin can increase availableSeats and totalSeats atomically', async () => {
      mockedEventModel.findByIdAndUpdate.mockResolvedValue({
        _id: validEventId,
        eventCode: 'ROCK-2026',
        name: 'Rock Night Live',
        venue: 'Grand Arena',
        category: 'Music',
        dateTime: new Date(buildFutureIso(10)),
        ticketPrice: 75,
        totalSeats: 550,
        availableSeats: 470,
      });

      const response = await request(app)
        .post(`/api/events/${validEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockedEventModel.findByIdAndUpdate).toHaveBeenCalledWith(
        validEventId,
        { $inc: { totalSeats: 50, availableSeats: 50 } },
        { new: true, runValidators: true },
      );
      expect(response.body.data.event.totalSeats).toBe(550);
      expect(response.body.data.event.availableSeats).toBe(470);
    });

    it('should return 404 when adding seats to a non-existent event', async () => {
      mockedEventModel.findByIdAndUpdate.mockResolvedValue(null);

      const response = await request(app)
        .post(`/api/events/${validEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/events/:id & Edge Cases (404 / Seat Consistency)', () => {
    it('should return event details by id (200), 404 when missing, and 400 on invalid ObjectId', async () => {
      mockedEventModel.findById.mockResolvedValue({
        _id: validEventId,
        eventCode: 'ROCK-2026',
        name: 'Rock Night Live',
        venue: 'Grand Arena',
        category: 'Music',
        dateTime: new Date(buildFutureIso(10)),
        ticketPrice: 75,
        totalSeats: 500,
        availableSeats: 450,
      });

      const foundRes = await request(app)
        .get(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(foundRes.status).toBe(200);
      expect(foundRes.body.data.event.eventCode).toBe('ROCK-2026');

      mockedEventModel.findById.mockResolvedValue(null);
      const missingRes = await request(app)
        .get(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(missingRes.status).toBe(404);

      const invalidIdRes = await request(app)
        .get('/api/events/not-an-object-id')
        .set('Authorization', `Bearer ${userToken}`);
      expect(invalidIdRes.status).toBe(400);
    });

    it('should reject updating event when missing (404) or when availableSeats would exceed totalSeats (400)', async () => {
      mockedEventModel.findById.mockResolvedValue(null);
      const missingUpdate = await request(app)
        .put(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New Name' });
      expect(missingUpdate.status).toBe(404);

      mockedEventModel.findById.mockResolvedValue({
        _id: validEventId,
        eventCode: 'ROCK-2026',
        totalSeats: 100,
        availableSeats: 80,
      });
      const invalidSeatUpdate = await request(app)
        .put(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 50 });
      expect(invalidSeatUpdate.status).toBe(400);
      expect(mockedEventModel.findByIdAndUpdate).not.toHaveBeenCalled();

      // Test Case 14: Event capacity cannot become less than existing bookings (20 booked)
      mockedBookingModel.aggregate.mockResolvedValue([{ totalBooked: 20 }]);
      const belowBookedUpdate = await request(app)
        .put(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 15, availableSeats: 15 });
      expect(belowBookedUpdate.status).toBe(400);
      expect(mockedEventModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('should return 404 when deleting a non-existent event and totalPages 0 when listing is empty', async () => {
      mockedEventModel.findByIdAndDelete.mockResolvedValue(null);
      const missingDelete = await request(app)
        .delete(`/api/events/${validEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingDelete.status).toBe(404);

      setupFindChain([], 0);
      const emptyList = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(emptyList.status).toBe(200);
      expect(emptyList.body.data.pagination).toEqual({
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
      });
    });

    it('12. Admin routes reject missing and invalid JWT tokens with 401', async () => {
      const postNoToken = await request(app).post('/api/events').send({});
      expect(postNoToken.status).toBe(401);

      const postInvalidToken = await request(app)
        .post('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .send({});
      expect(postInvalidToken.status).toBe(401);

      const putNoToken = await request(app).put(`/api/events/${validEventId}`).send({});
      expect(putNoToken.status).toBe(401);

      const deleteInvalidToken = await request(app)
        .delete(`/api/events/${validEventId}`)
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(deleteInvalidToken.status).toBe(401);
    });
  });
});
