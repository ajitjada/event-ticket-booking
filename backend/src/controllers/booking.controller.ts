import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/booking.service';
import { AppError } from '../utils/app-error';

export class BookingController {
  private readonly bookingService: BookingService;

  constructor(bookingService: BookingService = new BookingService()) {
    this.bookingService = bookingService;
  }

  public createBooking = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(new AppError('Authentication required', 401));
        return;
      }

      const result = await this.bookingService.createBooking(req.user.userId, req.body);
      res.status(201).json({
        success: true,
        message: 'Tickets booked successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  public getMyBookings = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(new AppError('Authentication required', 401));
        return;
      }

      const bookings = await this.bookingService.getUserBookings(req.user.userId);
      res.status(200).json({
        success: true,
        data: { bookings },
      });
    } catch (error) {
      next(error);
    }
  };

  public getBookingById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(new AppError('Authentication required', 401));
        return;
      }

      const booking = await this.bookingService.getBookingById(
        String(req.params.id),
        req.user.userId,
      );
      res.status(200).json({
        success: true,
        data: { booking },
      });
    } catch (error) {
      next(error);
    }
  };

  public cancelBooking = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(new AppError('Authentication required', 401));
        return;
      }

      const result = await this.bookingService.cancelBooking(
        String(req.params.id),
        req.user.userId,
      );
      res.status(200).json({
        success: true,
        message: 'Booking cancelled successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}
