import { Calendar, MapPin, Tag, Ticket, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EventItem } from '../types';
import { formatCurrency, formatEventDate, isEventStarted } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const started = isEventStarted(event.dateTime);
  const soldOut = event.availableSeats <= 0;
  const bookingDisabled = started || soldOut;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg transition hover:border-indigo-500/40 hover:bg-slate-900">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-300">
            <Tag className="h-3 w-3" />
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-400">{event.eventCode}</span>
        </div>

        <h3 className="mt-3 line-clamp-2 text-lg font-bold text-white transition group-hover:text-indigo-300">
          <Link to={`/events/${event.id}`}>{event.name}</Link>
        </h3>

        <div className="mt-4 space-y-2 text-sm text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatEventDate(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {soldOut ? (
                <span className="font-semibold text-rose-400">Sold Out</span>
              ) : (
                <>
                  <span className="font-semibold text-emerald-400">{event.availableSeats}</span>
                  <span className="text-slate-400"> / {event.totalSeats} seats left</span>
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 border-t border-slate-800 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="block text-xs text-slate-400">Ticket Price</span>
            <span className="text-xl font-bold text-white">
              {formatCurrency(event.ticketPrice)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/events/${event.id}`}
              className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              Details
            </Link>
            <button
              type="button"
              disabled={bookingDisabled}
              onClick={() => onBookClick(event)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>{soldOut ? 'Sold Out' : started ? 'Started' : 'Book'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
