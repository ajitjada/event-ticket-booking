import { ArrowLeft, Calendar, MapPin, Tag, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookingForm } from '../components/BookingForm';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { extractApiErrorMessage } from '../services/api';
import { fetchEventById } from '../services/event.service';
import { BookingActionData, EventItem } from '../types';
import { formatCurrency, formatEventDate } from '../utils/format';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvent = useCallback(async () => {
    if (!id) {
      setError('Invalid event identifier.');
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchEventById(id);
      setEvent(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load event details.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  const handleBookingSuccess = (result: BookingActionData) => {
    setEvent((prev) =>
      prev ? { ...prev, availableSeats: result.availableSeats } : prev,
    );
  };

  if (isLoading) {
    return <LoadingSpinner label="Loading event details..." />;
  }

  if (error || !event) {
    return (
      <div className="space-y-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 hover:text-indigo-300"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Upcoming Events</span>
        </Link>
        <StatusAlert variant="error" message={error || 'Event not found.'} />
      </div>
    );
  }

  const occupancyPercent =
    event.totalSeats > 0
      ? Math.round(((event.totalSeats - event.availableSeats) / event.totalSeats) * 100)
      : 100;

  return (
    <div className="space-y-6">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 hover:text-indigo-300"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Upcoming Events</span>
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Event Info Card */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl lg:col-span-2 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
              <Tag className="h-3.5 w-3.5" />
              {event.category}
            </span>
            <span className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1 font-mono text-xs text-slate-300">
              Code: {event.eventCode}
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {event.name}
          </h1>

          <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-5 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
              <div>
                <span className="block text-xs text-slate-400">Venue</span>
                <span className="text-sm font-semibold text-white">{event.venue}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
              <div>
                <span className="block text-xs text-slate-400">Date &amp; Time</span>
                <span className="text-sm font-semibold text-white">
                  {formatEventDate(event.dateTime)}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
              <div>
                <span className="block text-xs text-slate-400">Seat Availability</span>
                <span className="text-sm font-semibold text-white">
                  {event.availableSeats} available / {event.totalSeats} total
                </span>
              </div>
            </div>

            <div>
              <span className="block text-xs text-slate-400">Price per Ticket</span>
              <span className="text-xl font-bold text-emerald-400">
                {formatCurrency(event.ticketPrice)}
              </span>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Booking Capacity</span>
              <span>{occupancyPercent}% booked</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{ width: `${Math.min(100, Math.max(0, occupancyPercent))}%` }}
              />
            </div>
          </div>
        </section>

        {/* Booking Panel */}
        <aside className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
          <h2 className="text-lg font-bold text-white">Reserve Tickets</h2>
          <p className="mt-1 mb-5 text-xs text-slate-400">
            Instant seat confirmation at {formatCurrency(event.ticketPrice)} per ticket.
          </p>
          <BookingForm event={event} onBookingSuccess={handleBookingSuccess} />
        </aside>
      </div>
    </div>
  );
}
