import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('font-eyebrow text-xs font-bold tracking-[0.14em] text-primary', className)}>{children}</div>;
}

export function SectionHead({
  eyebrow,
  title,
  link,
  as: Heading = 'h2',
  right,
}: {
  eyebrow: string;
  title: string;
  link?: { label: string; to: string };
  as?: 'h1' | 'h2';
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <Heading className="mt-1.5 font-heading text-[28px] leading-tight font-black tracking-tight md:text-[34px]">{title}</Heading>
      </div>
      {right}
      {link && (
        <Link to={link.to} className="border-b border-input pb-0.5 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground">
          {link.label}
        </Link>
      )}
    </div>
  );
}
