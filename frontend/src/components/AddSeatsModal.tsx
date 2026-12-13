import { PlusCircle, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { extractApiErrorMessage } from '../services/api';
import { addEventSeats } from '../services/event.service';
import { EventItem } from '../types';
import { StatusAlert } from './StatusAlert';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (updatedEvent: EventItem) => void;
}

export function AddSeatsModal({ event, onClose, onSuccess }: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setSeatsInput('10');
    setError(null);
  }, [event?.id]);

  if (!event) {
    return null;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const seats = Number(seatsInput);
    if (!seatsInput.trim() || !Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a positive whole number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await addEventSeats(event.id, seats);
      onSuccess(updated);
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to add seats.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="add-seats-modal-title" className="text-lg font-semibold text-white">
              Add Seats
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {event.name} ({event.eventCode})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close add seats modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-sm">
          <div>
            <span className="block text-xs text-slate-400">Current Total</span>
            <span className="font-semibold text-white">{event.totalSeats}</span>
          </div>
          <div>
            <span className="block text-xs text-slate-400">Current Available</span>
            <span className="font-semibold text-emerald-400">{event.availableSeats}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <StatusAlert variant="error" message={error} onClose={() => setError(null)} />
          )}

          <div>
            <label htmlFor="seatsToAdd" className="block text-sm font-medium text-slate-200">
              Additional Seats
            </label>
            <input
              id="seatsToAdd"
              type="number"
              min={1}
              step={1}
              required
              value={seatsInput}
              onChange={(e) => setSeatsInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{isSubmitting ? 'Adding...' : 'Add Seats'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
