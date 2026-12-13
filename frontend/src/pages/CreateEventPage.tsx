import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { extractApiErrorMessage } from '../services/api';
import { createEvent } from '../services/event.service';
import { CreateEventPayload, UpdateEventPayload } from '../types';

export function CreateEventPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleSubmit = async (payload: CreateEventPayload | UpdateEventPayload) => {
    setIsSubmitting(true);
    setApiError(null);
    try {
      const created = await createEvent(payload as CreateEventPayload);
      navigate('/admin', {
        replace: true,
        state: { notice: `Event "${created.name}" (${created.eventCode}) created successfully.` },
      });
    } catch (err) {
      setApiError(extractApiErrorMessage(err, 'Failed to create event.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 hover:text-indigo-300"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Admin Dashboard</span>
      </Link>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl sm:p-8">
        <h1 className="text-2xl font-bold text-white">Create New Event</h1>
        <p className="mt-1 mb-6 text-sm text-slate-400">
          Publish a new upcoming event with unique event code, pricing, and seat inventory.
        </p>

        <EventForm
          mode="create"
          isSubmitting={isSubmitting}
          apiError={apiError}
          onDismissError={() => setApiError(null)}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/admin')}
        />
      </section>
    </div>
  );
}
