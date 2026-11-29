import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

// Mockup jaisa rangeen gradient KPI card: gol icon, bara number, label, aur arrow
export default function GradCard({ tone = 'teal', icon: Icon, value, label, sub, href, delay = 0, textValue = false }) {
  const body = (
    <div className={`gcard g-${tone} flex min-h-[150px] items-center gap-4 p-5`}>
      <div className="bubble flex h-[66px] w-[66px] shrink-0 items-center justify-center rounded-full">
        {Icon && <Icon size={30} strokeWidth={1.8} />}
      </div>
      <div className="relative z-10 min-w-0 flex-1">
        <div className={`truncate font-extrabold leading-none tabular-nums ${textValue ? 'text-[26px]' : 'text-[36px]'}`}>{value}</div>
        <div className="mt-1.5 text-[15px] font-semibold leading-tight">{label}</div>
        {sub && <div className="mt-1 text-xs leading-snug text-white/85">{sub}</div>}
      </div>
      {href && (
        <span className="bubble relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <ArrowRight size={17} strokeWidth={2.2} />
        </span>
      )}
    </div>
  );
  const style = { animationDelay: `${delay}s` };
  return href ? (
    <Link href={href} className="fade-up block" style={style}>
      {body}
    </Link>
  ) : (
    <div className="fade-up" style={style}>
      {body}
    </div>
  );
}
