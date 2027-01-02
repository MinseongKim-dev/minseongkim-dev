import { cn } from '@/lib/utils';

/** A check mark that draws itself once when it appears. */
export function DrawCheck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn('h-4 w-4', className)}>
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="animate-draw" />
    </svg>
  );
}
