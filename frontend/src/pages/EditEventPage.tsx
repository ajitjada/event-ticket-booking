import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusAlert } from '../components/StatusAlert';
import { extractApiErrorMessage } from '../services/api';
import { fetchEventById, updateEvent } from '../services/event.service';
import { EventItem, UpdateEventPayload } from '../types';

export function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!id) {
        setLoadError('Invalid event identifier.');
        setIsLoading(false);
        return;
      }

      try {
        const data = await fetchEventById(id);
        if (active) {
          setEvent(data);
        }
      } catch (err) {
        if (active) {
          setLoadError(extractApiErrorMessage(err, 'Failed to load event.'));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = async (payload: UpdateEventPayload) => {
    if (!id) {
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await updateEvent(id, payload);
      navigate('/admin', {
        replace: true,
        state: { notice: `Event "${updated.name}" (${updated.eventCode}) updated successfully.` },
      });
    } catch (err) {
      setSubmitError(extractApiErrorMessage(err, 'Failed to update event.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <LoadingSpinner label="Loading event details..." />;
  }

  if (loadError || !event) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 hover:text-indigo-300"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Admin Dashboard</span>
        </Link>
        <StatusAlert variant="error" message={loadError || 'Event not found.'} />
      </div>
    );
  }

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
        <h1 className="text-2xl font-bold text-white">Edit Event</h1>
        <p className="mt-1 mb-6 text-sm text-slate-400">
          Update event metadata, pricing, schedule, or seat allocation for {event.eventCode}.
        </p>

        <EventForm
          mode="edit"
          initialEvent={event}
          isSubmitting={isSubmitting}
          apiError={submitError}
          onDismissError={() => setSubmitError(null)}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/admin')}
        />
      </section>
    </div>
  );
}
