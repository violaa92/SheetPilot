import Link from 'next/link';
import { timeAgo } from '@/lib/timeago';

const DOT = { upload: '#2a7ae4', scan: '#0f9d93', note: '#f2a134', red: '#ef3e5b', orange: '#f2a134', blue: '#2a7ae4', green: '#12b27a' };

// Recent Activity: timeline (mockup jaisi)
export function ActivityList({ items, empty = 'Nothing has happened yet.' }) {
  if (!items || items.length === 0) return <p className="py-6 text-center text-sm text-[var(--muted)]">{empty}</p>;
  return (
    <ul className="relative mt-4 space-y-4 pl-6 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-[var(--hair)]">
      {items.map((a, i) => (
        <li key={i} className="relative flex items-start justify-between gap-4 text-sm">
          <span className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-2 border-white" style={{ background: DOT[a.type] || '#0f9d93', boxShadow: '0 0 0 1px #dcebe8' }} />
          {a.fileId ? (
            <Link href={`/files/${a.fileId}`} className="font-medium hover:underline">{a.text}</Link>
          ) : (
            <span className="font-medium">{a.text}</span>
          )}
          <span className="shrink-0 text-xs text-[var(--muted)]">{timeAgo(a.at)}</span>
        </li>
      ))}
    </ul>
  );
}

// Updates & Alerts: rangeen dot ke saath list
export function AlertsList({ items, empty = 'All clear. Nothing needs attention.' }) {
  if (!items || items.length === 0) return <p className="py-6 text-center text-sm text-[var(--muted)]">{empty}</p>;
  return (
    <ul className="mt-4 space-y-3.5">
      {items.map((a, i) => (
        <li key={i} className="flex items-start gap-3 text-sm">
          <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: DOT[a.level] || '#12b27a' }} />
          <div className="min-w-0 flex-1">
            {a.fileId ? <Link href={`/files/${a.fileId}`} className="font-medium hover:underline">{a.text}</Link> : <span className="font-medium">{a.text}</span>}
          </div>
          <span className="shrink-0 text-xs text-[var(--muted)]">{timeAgo(a.at)}</span>
        </li>
      ))}
    </ul>
  );
}
