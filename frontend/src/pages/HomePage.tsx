import { useEffect, useState } from 'react';
import { fetchHealthStatus, HealthResponse } from '../services/health.service';

export function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    async function checkApiHealth() {
      try {
        const data = await fetchHealthStatus();
        if (isMounted) {
          setHealth(data);
          setError(null);
        }
      } catch {
        if (isMounted) {
          setError('Backend API is currently unreachable.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void checkApiHealth();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-6 py-12">
      <section className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
          Event Ticket Booking System
        </div>

        <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Discover &amp; Book Live Events
        </h1>

        <p className="mt-3 text-slate-300 leading-relaxed">
          Full-stack TypeScript application built with React, Vite, Tailwind CSS, Express, and
          MongoDB Atlas using strict Test-Driven Development.
        </p>

        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-950/70 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Backend API Health
          </h2>

          {loading && <p className="mt-2 text-sm text-slate-400">Checking API status...</p>}

          {!loading && health && (
            <div className="mt-3 flex flex-col gap-1 text-sm text-emerald-400">
              <p className="font-medium">
                Status: <span className="uppercase">{health.status}</span> ({health.service})
              </p>
              <p className="text-xs text-slate-400">Checked at {health.timestamp}</p>
            </div>
          )}

          {!loading && error && <p className="mt-2 text-sm text-amber-400">{error}</p>}
        </div>
      </section>
    </main>
  );
}
