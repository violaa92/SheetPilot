'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';

const STATS = [
  { label: 'Overdue', icon: '⏰', color: 'var(--red)' },
  { label: 'Due soon', icon: '⏳', color: 'var(--yellow)' },
  { label: 'Stale', icon: '🕸️', color: 'var(--blue)' },
  { label: 'Tasks today', icon: '✅', color: 'var(--green)' },
];

const DOT = { up: 'bg-[var(--green)]', down: 'bg-[var(--red)]', loading: 'bg-[var(--yellow)]' };

function Pill({ name, value }) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm shadow-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${DOT[value] || DOT.loading}`} />
      <span className="font-medium">{name}</span>
      <span className="capitalize text-gray-500">{value}</span>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState({});

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/health`)
      .then(async (res) => setHealth(await res.json()))
      .catch(() => setHealth({ mongo: 'down', analyzer: 'down', api: 'down' }));
  }, []);

  return (
    <AppShell title="Dashboard">
      {/* Welcome banner */}
      <div className="hero-bg fade-up rounded-2xl p-6 text-white shadow-lg md:p-8">
        <p className="text-sm text-white/80">Welcome back</p>
        <h2 className="mt-1 text-2xl font-extrabold md:text-3xl">{user?.name} 👋</h2>
        <p className="mt-2 max-w-xl text-sm text-white/85">
          Yahan se aap apni Excel files, deadlines aur tasks ko track karenge.
        </p>
      </div>

      {/* Stat cards with 3D tilt */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {STATS.map((s, i) => (
          <div key={s.label} className="tilt-wrap fade-up" style={{ animationDelay: `${i * 0.08}s` }}>
            <div
              className="tilt rounded-2xl border border-black/5 bg-white p-5 shadow-sm"
              style={{ borderTop: `4px solid ${s.color}` }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">{s.label}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg)] text-xl">
                  {s.icon}
                </span>
              </div>
              <div className="mt-3 text-4xl font-extrabold" style={{ color: s.color }}>
                0
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* System status */}
      <h3 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-gray-500">
        System status
      </h3>
      <div className="flex flex-wrap gap-3">
        <Pill name="API" value={health.api === 'down' ? 'down' : health.mongo ? 'up' : 'loading'} />
        <Pill name="MongoDB" value={health.mongo || 'loading'} />
        <Pill name="Analyzer" value={health.analyzer || 'loading'} />
      </div>
    </AppShell>
  );
}