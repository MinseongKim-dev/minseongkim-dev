import { useState } from 'react';
import { cn } from '@/lib/utils';

// Spine colors for books without a cover image. Fixed per title so a book keeps its color.
const SPINES = ['#2E5A4C', '#3B4A6B', '#6B3B4A', '#5A4C2E', '#4A3B6B', '#2E4F5A'];

function spine(title: string) {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SPINES[h % SPINES.length];
}

export function BookCover({ title, cover, className }: { title: string; cover?: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const base = cn('aspect-[2/3] w-full overflow-hidden rounded-[6px] shadow-[0_8px_18px_rgba(0,0,0,0.35)]', className);

  if (cover && !broken) {
    return (
      <img
        src={cover}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={cn(base, 'bg-muted object-cover')}
      />
    );
  }
  return (
    <div className={cn(base, 'flex items-end p-2.5 text-[#EDEDEF]')} style={{ background: spine(title) }} aria-hidden>
      <span className="line-clamp-4 text-[13px] leading-snug font-black">{title}</span>
    </div>
  );
}
