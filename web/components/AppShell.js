'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

const NAV = [
  { href: '/dashboard', icon: '🏠', label: 'Dashboard' },
  { href: '/files', icon: '📁', label: 'Files' },
  { href: '/tasks', icon: '✅', label: 'Tasks' },
  { href: '/graph', icon: '🕸️', label: 'Graph' },
  { href: '/meetings', icon: '📅', label: 'Meetings' },
  { href: '/settings', icon: '⚙️', label: 'Settings' },
];

export default function AppShell({ title, children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // Login nahi hai to /login par bhejo
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">Loading...</div>
    );
  }

  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="flex min-h-screen">
      {/* Sidebar (bade screen par) */}
      <aside className="sticky top-0 hidden h-screen w-64 flex-col bg-[var(--aubergine)] text-white md:flex">
        <div className="border-b border-white/15 px-5 py-4 text-lg font-bold">📊 SheetPilot</div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                  active
                    ? 'bg-[var(--active)] font-semibold shadow-md'
                    : 'text-white/85 hover:translate-x-1 hover:bg-[var(--aubergine-hover)]'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/15 px-5 py-3 text-xs text-white/70">
          {user.role} · SheetPilot
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="relative z-20 flex h-14 items-center justify-between bg-[var(--aubergine-dark)] px-4 text-white md:px-6">
          <div className="font-semibold md:hidden">📊 SheetPilot</div>
          <div className="hidden w-full max-w-md rounded-lg bg-white/20 px-3 py-1.5 text-sm text-white/80 md:block">
            🔍 Search files...
          </div>

          <div className="flex items-center gap-3">
            <button className="rounded-full bg-white/15 px-2.5 py-1.5 hover:bg-white/25" title="Notifications">
              🔔
            </button>
            <div className="relative">
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-bold text-[var(--active)] shadow"
              >
                {initials}
              </button>
              {menuOpen && (
                <div className="fade-up absolute right-0 top-12 w-60 rounded-xl border border-black/5 bg-white p-3 text-[var(--text)] shadow-xl">
                  <div className="px-2 pb-2">
                    <div className="font-semibold">{user.name}</div>
                    <div className="truncate text-xs text-gray-500">{user.email}</div>
                    <span className="mt-1 inline-block rounded bg-[var(--bg)] px-2 py-0.5 text-xs font-medium text-[var(--active)]">
                      {user.role}
                    </span>
                  </div>
                  <button
                    onClick={logout}
                    className="w-full rounded-lg bg-[var(--red)] px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Chhote screen ke liye menu */}
        <nav className="flex gap-2 overflow-x-auto bg-[var(--aubergine)] px-3 pb-2 text-sm text-white md:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 ${
                pathname === item.href ? 'bg-[var(--active)] font-semibold' : 'bg-white/10'
              }`}
            >
              {item.icon} {item.label}
            </Link>
          ))}
        </nav>

        <main className="fade-up flex-1 p-5 md:p-8">
          <h1 className="mb-6 text-2xl font-bold">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}