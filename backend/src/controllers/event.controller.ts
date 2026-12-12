import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/event.service';
import { listEventsQuerySchema } from '../validators/event.validator';

export class EventController {
  private readonly eventService: EventService;

  constructor(eventService: EventService = new EventService()) {
    this.eventService = eventService;
  }

  public createEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(req.body);
      res.status(201).json({
        success: true,
        message: 'Event created successfully',
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  public updateEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.updateEvent(String(req.params.id), req.body);
      res.status(200).json({
        success: true,
        message: 'Event updated successfully',
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  public deleteEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(200).json({
        success: true,
        message: 'Event deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  public getEventById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.getEventById(String(req.params.id));
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  public listUpcomingEvents = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = listEventsQuerySchema.parse({ query: req.query });
      const result = await this.eventService.listUpcomingEvents(parsed.query);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  public addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.addSeats(String(req.params.id), req.body.seats);
      res.status(200).json({
        success: true,
        message: 'Seats added successfully',
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };
}
