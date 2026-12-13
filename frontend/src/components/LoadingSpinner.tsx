interface LoadingSpinnerProps {
  label?: string;
  fullScreen?: boolean;
}

export function LoadingSpinner({
  label = 'Loading...',
  fullScreen = false,
}: LoadingSpinnerProps) {
  const containerClass = fullScreen
    ? 'min-h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-200 gap-3'
    : 'py-12 flex flex-col items-center justify-center text-slate-400 gap-3';

  return (
    <div className={containerClass} role="status" aria-live="polite">
      <div className="h-9 w-9 animate-spin rounded-full border-3 border-indigo-500/30 border-t-indigo-500" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
