import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { extractApiErrorMessage } from '../services/api';
import { cancelBooking, fetchMyBookings } from '../services/booking.service';
import { BookingItem, PopulatedBookingEvent } from '../types';
import { formatCurrency, formatEventDate, isEventStarted } from '../utils/format';

function getPopulatedEvent(event: BookingItem['event']): PopulatedBookingEvent | null {
  if (typeof event === 'object' && event !== null && 'name' in event) {
    return event;
  }
  return null;
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchMyBookings();
      setBookings(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch your bookings.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!bookingToCancel) {
      return;
    }
    setIsCancelling(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const result = await cancelBooking(bookingToCancel.id);
      setSuccessMessage(
        `Booking cancelled. ${bookingToCancel.tickets} ${
          bookingToCancel.tickets === 1 ? 'seat' : 'seats'
        } restored (event now has ${result.availableSeats} available seats).`,
      );
      setBookingToCancel(null);
      await loadBookings();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to cancel booking.'));
      setBookingToCancel(null);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track your confirmed tickets and cancel upcoming reservations before the event starts.
          </p>
        </div>
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
        >
          Browse More Events
        </Link>
      </div>

      {successMessage && (
        <StatusAlert
          variant="success"
          message={successMessage}
          onClose={() => setSuccessMessage(null)}
        />
      )}

      {error && (
        <StatusAlert variant="error" message={error} onClose={() => setError(null)} />
      )}

      {isLoading ? (
        <LoadingSpinner label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<Ticket className="h-6 w-6" />}
          title="No bookings yet"
          description="You haven't booked any tickets yet. Explore upcoming events to reserve your seats."
          action={
            <Link
              to="/events"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Explore Events
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const event = getPopulatedEvent(booking.event);
            const canCancel =
              booking.status === 'confirmed' &&
              event !== null &&
              !isEventStarted(event.dateTime);

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg sm:flex-row sm:items-center"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        booking.status === 'confirmed'
                          ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border border-rose-500/30 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {booking.status}
                    </span>
                    {event && (
                      <span className="font-mono text-xs text-slate-400">
                        {event.eventCode}
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      Booked {formatEventDate(booking.bookedAt)}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-white">
                    {event ? (
                      <Link
                        to={`/events/${event._id || event.id}`}
                        className="hover:text-indigo-300"
                      >
                        {event.name}
                      </Link>
                    ) : (
                      <span className="text-slate-400">Event no longer available</span>
                    )}
                  </h2>

                  {event && (
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {formatEventDate(event.dateTime)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-400">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </p>
                    <p className="text-xl font-bold text-white">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setBookingToCancel(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Cancel Booking</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(bookingToCancel)}
        title="Cancel Booking"
        description={`Are you sure you want to cancel your booking for ${
          bookingToCancel?.tickets ?? 0
        } ${
          bookingToCancel?.tickets === 1 ? 'ticket' : 'tickets'
        }? Your seats will be released immediately.`}
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Booking"
        variant="danger"
        isSubmitting={isCancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setBookingToCancel(null)}
      />
    </div>
  );
}
