import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

// Safed card
export function Panel({ className = '', children, ...rest }) {
  return (
    <section className={`panel ${className}`} {...rest}>
      {children}
    </section>
  );
}

// Card ka heading: icon + title, aur right par link ("View All")
export function PanelTitle({ icon: Icon, children, href, linkText = 'View All', right }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2.5 text-[17px] font-bold text-[var(--ink)]">
        {Icon && <Icon size={20} strokeWidth={2} className="text-[var(--aubergine)]" />}
        {children}
      </h3>
      {right}
      {href && (
        <Link href={href} className="flex items-center gap-1 text-[13px] font-semibold text-[var(--aubergine-dark)] hover:underline">
          {linkText} <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}
