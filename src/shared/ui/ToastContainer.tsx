import { X, AlertCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToastStore, type ToastLevel } from '../stores/toast.store';
import { DrawCheck } from './DrawCheck';

const ICON: Record<ToastLevel, React.ReactNode> = {
  success: <DrawCheck className="h-4 w-4" />,
  error: <AlertCircle size={16} aria-hidden />,
  info: <Info size={16} aria-hidden />,
};

const TONE: Record<ToastLevel, string> = {
  success: 'bg-success-muted text-success',
  error: 'bg-danger-muted text-danger',
  info: 'bg-muted text-muted-foreground',
};

/** Short notes that rise at the bottom and leave after a few seconds. */
export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  if (!toasts.length) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[9999] flex flex-col items-center gap-2 px-4"
    >
      {toasts.map(({ id, level, message }) => (
        <div
          key={id}
          className="animate-rise pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-border bg-card py-2.5 pr-2 pl-3 text-sm text-foreground shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
        >
          <span className={cn('grid size-7 shrink-0 place-items-center rounded-full', TONE[level])}>{ICON[level]}</span>
          <p className="min-w-0 flex-1 leading-snug">{message}</p>
          <button type="button" onClick={() => dismiss(id)} aria-label="알림 닫기" className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted">
            <X size={14} aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
