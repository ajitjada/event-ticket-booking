import { Calendar, MapPin, X } from 'lucide-react';
import { BookingActionData, EventItem } from '../types';
import { formatCurrency, formatEventDate } from '../utils/format';
import { BookingForm } from './BookingForm';

interface BookTicketsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBookingSuccess: (eventId: string, result: BookingActionData) => void;
}

export function BookTicketsModal({
  event,
  onClose,
  onBookingSuccess,
}: BookTicketsModalProps) {
  if (!event) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="inline-flex rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
              {event.eventCode}
            </span>
            <h2 id="book-modal-title" className="mt-2 text-xl font-bold text-white">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-4 grid grid-cols-1 gap-2 text-sm text-slate-300 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-400" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-400" />
            <span>{formatEventDate(event.dateTime)}</span>
          </div>
          <div>
            <span className="text-slate-400">Price / Ticket: </span>
            <span className="font-semibold text-white">{formatCurrency(event.ticketPrice)}</span>
          </div>
          <div>
            <span className="text-slate-400">Available Seats: </span>
            <span className="font-semibold text-emerald-400">{event.availableSeats}</span>
          </div>
        </div>

        <BookingForm
          event={event}
          onBookingSuccess={(result) => onBookingSuccess(event.id, result)}
        />
      </div>
    </div>
  );
}
