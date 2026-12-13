import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  PlusCircle,
  Search,
  Trash2,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { extractApiErrorMessage } from '../services/api';
import { deleteEvent, fetchEvents } from '../services/event.service';
import { EventItem, EventQueryParams, PaginationMeta } from '../types';
import { formatCurrency, formatEventDate } from '../utils/format';

export function AdminDashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const routeNotice = (location.state as { notice?: string } | null)?.notice ?? null;

  const [events, setEvents] = useState<EventItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 0,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [query, setQuery] = useState<EventQueryParams>({
    page: 1,
    limit: 10,
    sortBy: 'dateTime',
    sortOrder: 'asc',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(routeNotice);
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [eventForSeats, setEventForSeats] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async (params: EventQueryParams) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchEvents(params);
      setEvents(data.events);
      setPagination(data.pagination);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load events for admin dashboard.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(query);
  }, [query, loadEvents]);

  useEffect(() => {
    if (routeNotice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [routeNotice, navigate, location.pathname]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setQuery((prev) => ({
      ...prev,
      name: searchTerm.trim() || undefined,
      page: 1,
    }));
  };

  const handleConfirmDelete = async () => {
    if (!eventToDelete) {
      return;
    }
    setIsDeleting(true);
    setError(null);
    try {
      await deleteEvent(eventToDelete.id);
      setNotice(`Event "${eventToDelete.name}" (${eventToDelete.eventCode}) was deleted.`);
      setEventToDelete(null);
      await loadEvents(query);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete event.'));
      setEventToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSeatsAdded = (updatedEvent: EventItem) => {
    setEvents((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)));
    setNotice(
      `Updated seat inventory for "${updatedEvent.name}": ${updatedEvent.availableSeats} available / ${updatedEvent.totalSeats} total.`,
    );
  };

  const pageTotalSeats = events.reduce((sum, ev) => sum + ev.totalSeats, 0);
  const pageAvailableSeats = events.reduce((sum, ev) => sum + ev.availableSeats, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage upcoming events, update schedules and pricing, and adjust seat capacity.
          </p>
        </div>

        <Link
          to="/admin/events/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Create Event</span>
        </Link>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Upcoming Events
          </p>
          <p className="mt-2 text-2xl font-bold text-white">{pagination.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Seats on Current Page
          </p>
          <p className="mt-2 text-2xl font-bold text-white">{pageTotalSeats}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Available on Current Page
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">{pageAvailableSeats}</p>
        </div>
      </div>

      {notice && (
        <StatusAlert variant="success" message={notice} onClose={() => setNotice(null)} />
      )}
      {error && (
        <StatusAlert variant="error" message={error} onClose={() => setError(null)} />
      )}

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          placeholder="Search events by name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
        >
          <Search className="h-4 w-4" />
          <span>Search</span>
        </button>
      </form>

      {isLoading ? (
        <LoadingSpinner label="Loading events..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No upcoming events"
          description="Create your first upcoming event to start accepting ticket bookings."
          action={
            <Link
              to="/admin/events/new"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Create Event
            </Link>
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70 shadow-lg">
            <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
              <thead className="bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Venue &amp; Date</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Seats</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-900">
                    <td className="px-4 py-4">
                      <span className="block font-mono text-xs text-indigo-300">
                        {event.eventCode}
                      </span>
                      <span className="font-semibold text-white">{event.name}</span>
                      <span className="block text-xs text-slate-400">{event.category}</span>
                    </td>
                    <td className="px-4 py-4 text-slate-300">
                      <span className="block">{event.venue}</span>
                      <span className="block text-xs text-slate-400">
                        {formatEventDate(event.dateTime)}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-semibold text-white">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-semibold text-emerald-400">
                        {event.availableSeats}
                      </span>
                      <span className="text-slate-400"> / {event.totalSeats}</span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEventForSeats(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/20"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Seats</span>
                        </button>
                        <Link
                          to={`/admin/events/${event.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setEventToDelete(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-3.5">
            <span className="text-xs text-slate-400">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setQuery((p) => ({ ...p, page: (p.page ?? 1) - 1 }))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setQuery((p) => ({ ...p, page: (p.page ?? 1) + 1 }))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(eventToDelete)}
        title="Delete Event"
        description={`Are you sure you want to permanently delete "${
          eventToDelete?.name ?? ''
        }" (${eventToDelete?.eventCode ?? ''})? This action cannot be undone.`}
        confirmLabel="Delete Event"
        variant="danger"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setEventToDelete(null)}
      />

      <AddSeatsModal
        event={eventForSeats}
        onClose={() => setEventForSeats(null)}
        onSuccess={handleSeatsAdded}
      />
    </div>
  );
}
