import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { extractApiErrorMessage } from '../services/api';
import { createBooking } from '../services/booking.service';
import { BookingActionData, EventItem } from '../types';
import { formatCurrency, isEventStarted } from '../utils/format';
import { StatusAlert } from './StatusAlert';

interface BookingFormProps {
  event: EventItem;
  onBookingSuccess: (result: BookingActionData) => void;
}

export function BookingForm({ event, onBookingSuccess }: BookingFormProps) {
  const [ticketsInput, setTicketsInput] = useState<string>('1');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<BookingActionData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const started = isEventStarted(event.dateTime);
  const soldOut = event.availableSeats <= 0;
  const bookingDisabled = started || soldOut;

  const parsedTickets = Number(ticketsInput);
  const isWholePositive =
    ticketsInput.trim() !== '' &&
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1;

  const estimatedTotal = isWholePositive ? parsedTickets * event.ticketPrice : 0;

  const validateQuantity = (rawValue: string): number | null => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      setValidationError('Please enter a ticket quantity.');
      return null;
    }

    const num = Number(trimmed);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      setValidationError('Ticket quantity must be a whole number.');
      return null;
    }

    if (num < 1) {
      setValidationError('Minimum ticket quantity is 1.');
      return null;
    }

    if (num > event.availableSeats) {
      setValidationError(
        `Only ${event.availableSeats} ${event.availableSeats === 1 ? 'seat' : 'seats'} available.`,
      );
      return null;
    }

    setValidationError(null);
    return num;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setSuccessInfo(null);

    if (bookingDisabled) {
      return;
    }

    const quantity = validateQuantity(ticketsInput);
    if (quantity === null) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createBooking(event.id, quantity);
      setSuccessInfo(result);
      setTicketsInput('1');
      onBookingSuccess(result);
    } catch (error) {
      setApiError(extractApiErrorMessage(error, 'Failed to complete booking.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {successInfo && (
        <div className="space-y-2">
          <StatusAlert
            variant="success"
            message={`Confirmed ${successInfo.booking.tickets} ${
              successInfo.booking.tickets === 1 ? 'ticket' : 'tickets'
            } for ${formatCurrency(successInfo.booking.totalPrice)}. Remaining seats: ${successInfo.availableSeats}.`}
          />
          <Link
            to="/bookings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            View in My Bookings &rarr;
          </Link>
        </div>
      )}

      {apiError && (
        <StatusAlert variant="error" message={apiError} onClose={() => setApiError(null)} />
      )}

      {started && (
        <StatusAlert
          variant="info"
          message="This event has already started. Ticket booking is closed."
        />
      )}

      {!started && soldOut && (
        <StatusAlert
          variant="info"
          message="This event is currently sold out. Check back later if seats open up."
        />
      )}

      <div>
        <label
          htmlFor={`tickets-${event.id}`}
          className="block text-sm font-medium text-slate-200"
        >
          Ticket Quantity
        </label>
        <div className="mt-1.5 flex items-center gap-3">
          <input
            id={`tickets-${event.id}`}
            type="number"
            min={1}
            max={Math.max(1, event.availableSeats)}
            step={1}
            disabled={bookingDisabled || isSubmitting}
            value={ticketsInput}
            onChange={(e) => {
              setTicketsInput(e.target.value);
              if (validationError) {
                validateQuantity(e.target.value);
              }
            }}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
        {validationError && (
          <p className="mt-1.5 text-xs font-medium text-rose-400">{validationError}</p>
        )}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm">
        <span className="text-slate-400">Total Price</span>
        <span className="text-lg font-bold text-white">{formatCurrency(estimatedTotal)}</span>
      </div>

      <button
        type="submit"
        disabled={bookingDisabled || isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
      >
        <Ticket className="h-4 w-4" />
        <span>
          {isSubmitting
            ? 'Booking Tickets...'
            : soldOut
              ? 'Sold Out'
              : started
                ? 'Event Started'
                : 'Confirm Booking'}
        </span>
      </button>
    </form>
  );
}
