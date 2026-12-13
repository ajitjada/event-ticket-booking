import { FormEvent, useState } from 'react';
import { CreateEventPayload, EventItem, UpdateEventPayload } from '../types';
import { toDateTimeLocalValue } from '../utils/format';
import { StatusAlert } from './StatusAlert';

interface EventFormProps {
  mode: 'create' | 'edit';
  initialEvent?: EventItem;
  isSubmitting: boolean;
  apiError: string | null;
  onDismissError?: () => void;
  onSubmit: (payload: CreateEventPayload | UpdateEventPayload) => Promise<void>;
  onCancel: () => void;
}

export function EventForm({
  mode,
  initialEvent,
  isSubmitting,
  apiError,
  onDismissError,
  onSubmit,
  onCancel,
}: EventFormProps) {
  const [eventCode, setEventCode] = useState(initialEvent?.eventCode ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? '');
  const [dateTime, setDateTime] = useState(
    initialEvent ? toDateTimeLocalValue(initialEvent.dateTime) : '',
  );
  const [ticketPrice, setTicketPrice] = useState(
    initialEvent !== undefined ? String(initialEvent.ticketPrice) : '',
  );
  const [totalSeats, setTotalSeats] = useState(
    initialEvent !== undefined ? String(initialEvent.totalSeats) : '',
  );
  const [availableSeats, setAvailableSeats] = useState(
    initialEvent !== undefined ? String(initialEvent.availableSeats) : '',
  );
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFieldError(null);

    if (
      eventCode.trim().length < 2 ||
      name.trim().length < 2 ||
      venue.trim().length < 2 ||
      category.trim().length < 2
    ) {
      setFieldError('Event code, name, venue, and category must each be at least 2 characters.');
      return;
    }

    if (!dateTime || Number.isNaN(Date.parse(dateTime))) {
      setFieldError('Please provide a valid date and time.');
      return;
    }

    if (new Date(dateTime).getTime() <= Date.now()) {
      setFieldError('Event date and time must be in the future.');
      return;
    }

    const parsedPrice = Number(ticketPrice);
    if (ticketPrice.trim() === '' || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFieldError('Ticket price must be a non-negative number.');
      return;
    }

    const parsedTotalSeats = Number(totalSeats);
    if (
      totalSeats.trim() === '' ||
      !Number.isInteger(parsedTotalSeats) ||
      parsedTotalSeats < 1
    ) {
      setFieldError('Total seats must be a whole number of at least 1.');
      return;
    }

    const bookedSeats =
      mode === 'edit' && initialEvent
        ? Math.max(0, initialEvent.totalSeats - initialEvent.availableSeats)
        : 0;

    if (mode === 'edit' && parsedTotalSeats < bookedSeats) {
      setFieldError(`Total seats cannot be less than already booked seats (${bookedSeats}).`);
      return;
    }

    let parsedAvailableSeats: number | undefined;
    if (availableSeats.trim() !== '') {
      parsedAvailableSeats = Number(availableSeats);
      if (!Number.isInteger(parsedAvailableSeats) || parsedAvailableSeats < 0) {
        setFieldError('Available seats must be a non-negative whole number.');
        return;
      }
      if (parsedAvailableSeats > parsedTotalSeats) {
        setFieldError('Available seats cannot exceed total seats.');
        return;
      }
      if (mode === 'edit' && parsedTotalSeats - parsedAvailableSeats < bookedSeats) {
        setFieldError(
          `Available seats cannot exceed remaining unbooked capacity (${parsedTotalSeats - bookedSeats}).`,
        );
        return;
      }
    }

    const payload: CreateEventPayload = {
      eventCode: eventCode.trim().toUpperCase(),
      name: name.trim(),
      venue: venue.trim(),
      category: category.trim(),
      dateTime: new Date(dateTime).toISOString(),
      ticketPrice: parsedPrice,
      totalSeats: parsedTotalSeats,
      ...(parsedAvailableSeats !== undefined ? { availableSeats: parsedAvailableSeats } : {}),
    };

    await onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {apiError && (
        <StatusAlert variant="error" message={apiError} onClose={onDismissError} />
      )}
      {fieldError && (
        <StatusAlert
          variant="error"
          message={fieldError}
          onClose={() => setFieldError(null)}
        />
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="eventCode" className="block text-sm font-medium text-slate-200">
            Event Code
          </label>
          <input
            id="eventCode"
            type="text"
            required
            placeholder="e.g. ROCK-2026"
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm uppercase text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div>
          <label htmlFor="category" className="block text-sm font-medium text-slate-200">
            Category
          </label>
          <input
            id="category"
            type="text"
            required
            placeholder="e.g. Music, Tech, Sports"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="name" className="block text-sm font-medium text-slate-200">
            Event Name
          </label>
          <input
            id="name"
            type="text"
            required
            placeholder="Enter event title"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div>
          <label htmlFor="venue" className="block text-sm font-medium text-slate-200">
            Venue
          </label>
          <input
            id="venue"
            type="text"
            required
            placeholder="Enter venue name"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div>
          <label htmlFor="dateTime" className="block text-sm font-medium text-slate-200">
            Date &amp; Time
          </label>
          <input
            id="dateTime"
            type="datetime-local"
            required
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div>
          <label htmlFor="ticketPrice" className="block text-sm font-medium text-slate-200">
            Ticket Price (USD)
          </label>
          <input
            id="ticketPrice"
            type="number"
            min={0}
            step="0.01"
            required
            placeholder="0.00"
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div>
          <label htmlFor="totalSeats" className="block text-sm font-medium text-slate-200">
            Total Seats
          </label>
          <input
            id="totalSeats"
            type="number"
            min={1}
            step={1}
            required
            placeholder="100"
            value={totalSeats}
            onChange={(e) => setTotalSeats(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div>
          <label htmlFor="availableSeats" className="block text-sm font-medium text-slate-200">
            Available Seats{' '}
            <span className="text-xs text-slate-400">
              ({mode === 'create' ? 'optional, defaults to total seats' : 'must be <= total seats'})
            </span>
          </label>
          <input
            id="availableSeats"
            type="number"
            min={0}
            step={1}
            placeholder={totalSeats || '100'}
            value={availableSeats}
            onChange={(e) => setAvailableSeats(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-5">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50"
        >
          {isSubmitting
            ? mode === 'create'
              ? 'Creating Event...'
              : 'Saving Changes...'
            : mode === 'create'
              ? 'Create Event'
              : 'Update Event'}
        </button>
      </div>
    </form>
  );
}
