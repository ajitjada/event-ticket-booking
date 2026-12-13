import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

interface StatusAlertProps {
  variant: 'success' | 'error' | 'info';
  message: string;
  onClose?: () => void;
}

const variantClasses = {
  success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  error: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  info: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300',
};

export function StatusAlert({ variant, message, onClose }: StatusAlertProps) {
  const Icon =
    variant === 'success' ? CheckCircle2 : variant === 'error' ? AlertCircle : Info;

  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${variantClasses[variant]}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="leading-relaxed">{message}</p>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="rounded-lg p-1 opacity-75 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
