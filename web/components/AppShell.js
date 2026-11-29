'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
  FolderOpen,
  Headphones,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  Network,
  Search,
  Settings,
  Sigma,
  Upload,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import Logo from './Logo';

const SECTIONS = [
  {
    title: null,
    items: [
      { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { href: '/files', icon: FolderOpen, label: 'My Files', badge: 'attention' },
      { href: '/files?upload=1', icon: Upload, label: 'Upload File', noActive: true },
      { href: '/tasks', icon: ListChecks, label: 'Tasks' },
      { href: '/graph', icon: Network, label: 'Graph' },
      { href: '/meetings', icon: CalendarDays, label: 'Meetings' },
      { href: '/reports', icon: ClipboardList, label: 'Reports' },
    ],
  },
  {
    title: 'TOOLS',
    items: [
      { href: '/workspace/excel', icon: FileSpreadsheet, label: 'Excel Workspace' },
      { href: '/workspace/formula', icon: Sigma, label: 'Formula Helper' },
      { href: '/workspace/email', icon: Mail, label: 'Email Assistant' },
      { href: '/workspace/alerts', icon: Bell, label: 'Updates & Alerts' },
    ],
  },
  { title: 'MANAGEMENT', items: [{ href: '/settings', icon: Settings, label: 'Settings' }] },
];

const ALL_ITEMS = SECTIONS.flatMap((s) => s.items);

export default function AppShell({ title, hideTitle = false, children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [badges, setBadges] = useState({ attention: 0, openNotes: 0 });
  const [q, setQ] = useState('');
  const searchRef = useRef(null);

  // Login nahi hai to /login par bhejo
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  // Sidebar aur bell ke chhote numbers
  useEffect(() => {
    if (!user) return;
    api('/dashboard/badges')
      .then(setBadges)
      .catch(() => {});
  }, [user, pathname]);

  // Ctrl + K se search box
  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-[var(--muted)]">Loading...</div>;
  }

  const isActive = (item) => {
    if (item.noActive) return false;
    const base = item.href.split('?')[0];
    return pathname === base || pathname.startsWith(base + '/');
  };
  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const bellCount = badges.attention + badges.openNotes;

  function onSearch(e) {
    e.preventDefault();
    const v = q.trim();
    router.push(v ? `/files?q=${encodeURIComponent(v)}` : '/files');
  }

  return (
    <div className="app-bg flex min-h-screen">
      {/* Sidebar */}
      <aside className="side-bg sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col text-white md:flex">
        <div className="flex items-center gap-3 px-6 pb-3 pt-6">
          <Logo size={42} />
          <div className="leading-tight">
            <div className="text-[22px] font-extrabold tracking-tight">SheetPilot</div>
            <div className="text-[12px] text-white/80">Excel control tower</div>
          </div>
        </div>

        <nav className="thin-scroll flex-1 overflow-y-auto px-4 pb-3">
          {SECTIONS.map((sec, si) => (
            <div key={si} className={sec.title ? 'mt-5' : 'mt-3'}>
              {sec.title && <div className="px-3 pb-2 text-[11px] font-semibold tracking-[0.12em] text-white/70">{sec.title}</div>}
              <div className="space-y-1">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item);
                  const count = item.badge ? badges[item.badge] : 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition ${
                        active ? 'bg-white text-[var(--aubergine-dark)] shadow-md' : 'text-white/92 hover:bg-white/12'
                      }`}
                    >
                      <Icon size={19} strokeWidth={active ? 2.2 : 1.9} />
                      <span className="flex-1">{item.label}</span>
                      {count > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--red)] px-1.5 text-[11px] font-bold text-white">
                          {count}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Madad ka card */}
        <div className="mx-4 mb-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <Headphones size={30} strokeWidth={1.7} className="text-white" />
            <div className="leading-tight">
              <div className="text-sm font-bold">Need a hand?</div>
              <div className="text-xs text-white/80">The assistant knows your files.</div>
            </div>
          </div>
          <Link
            href="/workspace/excel"
            className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-white/20 py-2 text-[13px] font-semibold hover:bg-white/30"
          >
            Ask the assistant
          </Link>
        </div>

        {/* User */}
        <div className="relative border-t border-white/15 px-4 py-3">
          <button onClick={() => setMenuOpen((o) => !o)} className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left hover:bg-white/10">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg font-bold text-[var(--aubergine-dark)]">{initials}</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[15px] font-semibold">{user.name}</span>
              <span className="block text-xs capitalize text-white/75">{user.role}</span>
            </span>
            <ChevronDown size={18} className="text-white/80" />
          </button>
          {menuOpen && (
            <div className="fade-up absolute bottom-[72px] left-4 right-4 rounded-xl bg-white p-3 text-[var(--ink)] shadow-xl">
              <div className="px-2 pb-2">
                <div className="truncate text-sm font-semibold">{user.email}</div>
              </div>
              <button onClick={logout} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--red)] px-3 py-2 text-sm font-semibold text-white hover:opacity-90">
                <LogOut size={16} /> Log out
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center gap-4 border-b border-[var(--hair)] bg-white/90 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 font-extrabold text-[var(--aubergine-dark)] md:hidden">
            <Logo size={26} /> SheetPilot
          </div>
          <form onSubmit={onSearch} className="hidden max-w-[880px] flex-1 items-center gap-3 rounded-full border border-[var(--hair)] bg-[#f3faf8] px-5 py-3 shadow-inner md:flex">
            <Search size={20} className="text-[var(--aubergine-dark)]" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search files, sheets, formulas..."
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-[var(--muted)]"
            />
            <kbd className="rounded-md border border-[var(--hair)] bg-white px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">Ctrl + K</kbd>
          </form>
          <div className="flex-1" />

          <Link href="/workspace/alerts" className="relative rounded-full bg-[#f3faf8] p-3 text-[var(--ink)] hover:bg-[#e3f5f1]" title="Updates & Alerts">
            <Bell size={20} strokeWidth={1.9} />
            {bellCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--red)] px-1 text-[10px] font-bold text-white">
                {bellCount}
              </span>
            )}
          </Link>
          <button onClick={() => setMenuOpen((o) => !o)} className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-[#f3faf8]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--aubergine)] text-sm font-bold text-white">{initials}</span>
            <span className="hidden text-[15px] font-semibold sm:block">{user.name}</span>
            <ChevronDown size={16} className="hidden text-[var(--muted)] sm:block" />
          </button>
        </header>

        {/* Chhote screen ka menu */}
        <nav className="side-bg flex gap-2 overflow-x-auto px-3 py-2 text-sm text-white md:hidden">
          {ALL_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 ${isActive(item) ? 'bg-white font-semibold text-[var(--aubergine-dark)]' : 'bg-white/15'}`}
              >
                <Icon size={15} /> {item.label}
              </Link>
            );
          })}
        </nav>

        <main className="fade-up flex-1 p-4 md:p-8">
          {!hideTitle && <h1 className="mb-6 text-2xl font-bold">{title}</h1>}
          {children}
        </main>
      </div>
    </div>
  );
}
