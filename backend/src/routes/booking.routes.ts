import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { bookingIdParamSchema, createBookingSchema } from '../validators/booking.validator';

const router = Router();
const bookingController = new BookingController();

router.use(authenticate);

router.get('/', bookingController.getMyBookings);
router.get('/:id', validateRequest(bookingIdParamSchema), bookingController.getBookingById);
router.post('/', validateRequest(createBookingSchema), bookingController.createBooking);
router.patch(
  '/:id/cancel',
  validateRequest(bookingIdParamSchema),
  bookingController.cancelBooking,
);

export default router;
