import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BookTicketsModal } from '../components/BookTicketsModal';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { extractApiErrorMessage } from '../services/api';
import { fetchEvents } from '../services/event.service';
import {
  BookingActionData,
  EventItem,
  EventQueryParams,
  EventSortField,
  PaginationMeta,
  SortOrder,
} from '../types';

interface FilterFormState {
  name: string;
  venue: string;
  category: string;
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
  sortBy: EventSortField;
  sortOrder: SortOrder;
}

const initialFilters: FilterFormState = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
  sortBy: 'dateTime',
  sortOrder: 'asc',
};

export function EventsDashboardPage() {
  const [filters, setFilters] = useState<FilterFormState>(initialFilters);
  const [appliedQuery, setAppliedQuery] = useState<EventQueryParams>({
    page: 1,
    limit: 9,
    sortBy: 'dateTime',
    sortOrder: 'asc',
  });
  const [events, setEvents] = useState<EventItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [selectedEventForBooking, setSelectedEventForBooking] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async (query: EventQueryParams) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchEvents(query);
      setEvents(data.events);
      setPagination(data.pagination);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load upcoming events.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(appliedQuery);
  }, [appliedQuery, loadEvents]);

  const handleApplyFilters = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (
      filters.minPrice.trim() !== '' &&
      filters.maxPrice.trim() !== '' &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setError('Minimum price cannot be greater than maximum price.');
      return;
    }

    if (
      filters.startDate &&
      filters.endDate &&
      Date.parse(filters.startDate) > Date.parse(filters.endDate)
    ) {
      setError('Start date cannot be after end date.');
      return;
    }

    setAppliedQuery({
      name: filters.name.trim() || undefined,
      venue: filters.venue.trim() || undefined,
      category: filters.category.trim() || undefined,
      startDate: filters.startDate ? new Date(filters.startDate).toISOString() : undefined,
      endDate: filters.endDate
        ? new Date(`${filters.endDate}T23:59:59.999Z`).toISOString()
        : undefined,
      minPrice: filters.minPrice.trim() !== '' ? Number(filters.minPrice) : undefined,
      maxPrice: filters.maxPrice.trim() !== '' ? Number(filters.maxPrice) : undefined,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
      page: 1,
      limit: 9,
    });
  };

  const handleResetFilters = () => {
    setFilters(initialFilters);
    setError(null);
    setAppliedQuery({
      page: 1,
      limit: 9,
      sortBy: 'dateTime',
      sortOrder: 'asc',
    });
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (pagination.totalPages > 0 && newPage > pagination.totalPages)) {
      return;
    }
    setAppliedQuery((prev) => ({ ...prev, page: newPage }));
  };

  const handleBookingSuccess = (eventId: string, result: BookingActionData) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, availableSeats: result.availableSeats } : ev,
      ),
    );
    setSelectedEventForBooking((prev) =>
      prev && prev.id === eventId
        ? { ...prev, availableSeats: result.availableSeats }
        : prev,
    );
    setBannerMessage(
      `Booked ${result.booking.tickets} ${
        result.booking.tickets === 1 ? 'ticket' : 'tickets'
      } successfully! Available seats updated.`,
    );
    void loadEvents(appliedQuery);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Browse live events, filter by venue, category, date, or price, and reserve your seats.
          </p>
        </div>
      </div>

      {bannerMessage && (
        <StatusAlert
          variant="success"
          message={bannerMessage}
          onClose={() => setBannerMessage(null)}
        />
      )}

      {/* Search & Filters Panel */}
      <form
        onSubmit={handleApplyFilters}
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg"
      >
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-200">
          <SlidersHorizontal className="h-4 w-4 text-indigo-400" />
          <span>Search &amp; Filter Events</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-medium text-slate-400">
              Event Name
            </label>
            <input
              id="filter-name"
              type="text"
              placeholder="Search event name..."
              value={filters.name}
              onChange={(e) => setFilters((p) => ({ ...p, name: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="block text-xs font-medium text-slate-400">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              placeholder="Search venue..."
              value={filters.venue}
              onChange={(e) => setFilters((p) => ({ ...p, venue: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-slate-400">
              Category
            </label>
            <input
              id="filter-category"
              type="text"
              placeholder="e.g. Music, Tech..."
              value={filters.category}
              onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-sortBy" className="block text-xs font-medium text-slate-400">
                Sort By
              </label>
              <select
                id="filter-sortBy"
                value={filters.sortBy}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, sortBy: e.target.value as EventSortField }))
                }
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="dateTime">Date</option>
                <option value="ticketPrice">Price</option>
                <option value="name">Name</option>
                <option value="availableSeats">Seats</option>
              </select>
            </div>
            <div>
              <label htmlFor="filter-sortOrder" className="block text-xs font-medium text-slate-400">
                Order
              </label>
              <select
                id="filter-sortOrder"
                value={filters.sortOrder}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, sortOrder: e.target.value as SortOrder }))
                }
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="asc">Asc</option>
                <option value="desc">Desc</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="filter-startDate" className="block text-xs font-medium text-slate-400">
              Start Date
            </label>
            <input
              id="filter-startDate"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-endDate" className="block text-xs font-medium text-slate-400">
              End Date
            </label>
            <input
              id="filter-endDate"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-minPrice" className="block text-xs font-medium text-slate-400">
              Min Price ($)
            </label>
            <input
              id="filter-minPrice"
              type="number"
              min={0}
              step="0.01"
              placeholder="0"
              value={filters.minPrice}
              onChange={(e) => setFilters((p) => ({ ...p, minPrice: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-maxPrice" className="block text-xs font-medium text-slate-400">
              Max Price ($)
            </label>
            <input
              id="filter-maxPrice"
              type="number"
              min={0}
              step="0.01"
              placeholder="Any"
              value={filters.maxPrice}
              onChange={(e) => setFilters((p) => ({ ...p, maxPrice: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Apply Filters</span>
          </button>
        </div>
      </form>

      {error && (
        <StatusAlert variant="error" message={error} onClose={() => setError(null)} />
      )}

      {isLoading ? (
        <LoadingSpinner label="Loading upcoming events..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No upcoming events found"
          description="Try adjusting your search keywords, date range, or price filters to discover more events."
          action={
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Clear All Filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBookClick={(ev) => setSelectedEventForBooking(ev)}
              />
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-4 sm:flex-row">
            <p className="text-xs text-slate-400">
              Page <span className="font-semibold text-white">{pagination.page}</span> of{' '}
              <span className="font-semibold text-white">{Math.max(1, pagination.totalPages)}</span>{' '}
              ({pagination.total} upcoming {pagination.total === 1 ? 'event' : 'events'})
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => handlePageChange(pagination.page - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>

              {Array.from({ length: Math.max(1, pagination.totalPages) }, (_, idx) => idx + 1)
                .slice(Math.max(0, pagination.page - 3), pagination.page + 2)
                .map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      pageNum === pagination.page
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => handlePageChange(pagination.page + 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}

      <BookTicketsModal
        event={selectedEventForBooking}
        onClose={() => setSelectedEventForBooking(null)}
        onBookingSuccess={handleBookingSuccess}
      />
    </div>
  );
}
