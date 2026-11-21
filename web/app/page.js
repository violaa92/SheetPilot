'use client';

import { useEffect, useState } from 'react';

const NAV = [
  { icon: '🏠', label: 'Dashboard' },
  { icon: '📁', label: 'Files' },
  { icon: '✅', label: 'Tasks' },
  { icon: '🕸️', label: 'Graph' },
  { icon: '📅', label: 'Meetings' },
  { icon: '⚙️', label: 'Settings' },
];

// up = green, down = red, loading = yellow
const DOT = {
  up: 'bg-[var(--green)]',
  down: 'bg-[var(--red)]',
  loading: 'bg-[var(--yellow)]',
};

function StatusCard({ title, value, accent }) {
  return (
    <div
      className="rounded-xl bg-white p-5 shadow-sm border border-gray-200"
      style={{ borderTop: `4px solid ${accent}` }}
    >
      <p className="text-sm text-gray-500">{title}</p>
      <div className="mt-2 flex items-center gap-2">
        <span className={`h-3 w-3 rounded-full ${DOT[value] || DOT.loading}`} />
        <span className="text-lg font-semibold capitalize">{value}</span>
      </div>
    </div>
  );
}

export default function Home() {
  const [health, setHealth] = useState({ status: 'loading' });

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/health`)
      .then(async (res) => setHealth(await res.json()))
      .catch(() => setHealth({ status: 'unreachable', mongo: 'down', analyzer: 'down' }));
  }, []);

  const apiOk = health.status === 'ok';
  const apiReachable = health.status !== 'unreachable';

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="w-64 bg-[var(--aubergine)] text-white flex flex-col">
        <div className="px-5 py-4 border-b border-white/10 font-bold text-lg">
          📊 SheetPilot
        </div>
        <nav className="flex-1 px-2 py-3 space-y-1">
          {NAV.map((item, i) => (
            <div
              key={item.label}
              className={`flex items-center gap-3 rounded-md px-3 py-2 cursor-pointer text-sm ${
                i === 0
                  ? 'bg-[var(--active)] font-semibold'
                  : 'text-white/80 hover:bg-[var(--aubergine-hover)]'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </div>
          ))}
        </nav>
        <div className="px-5 py-3 text-xs text-white/60 border-t border-white/10">
          Step 1: project setup
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col">
        <header className="h-14 bg-[var(--aubergine-dark)] flex items-center px-6">
          <div className="w-full max-w-md rounded-md bg-white/15 px-3 py-1.5 text-sm text-white/70">
            🔍 Search files...
          </div>
        </header>

        <main className="p-8">
          <h1 className="text-2xl font-bold">Dashboard</h1>

          <div className="mt-6 rounded-xl bg-white p-6 shadow-sm border border-gray-200">
            <p className="text-sm text-gray-500">System status</p>
            <p
              className={`mt-1 text-3xl font-extrabold ${
                health.status === 'loading'
                  ? 'text-[var(--yellow)]'
                  : apiOk
                  ? 'text-[var(--green)]'
                  : 'text-[var(--red)]'
              }`}
            >
              {health.status === 'loading'
                ? 'Checking...'
                : apiOk
                ? 'API OK'
                : apiReachable
                ? 'API degraded'
                : 'API not reachable'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <StatusCard
              title="API"
              value={health.status === 'loading' ? 'loading' : apiReachable ? 'up' : 'down'}
              accent="var(--blue)"
            />
            <StatusCard title="MongoDB" value={health.mongo || 'loading'} accent="var(--green)" />
            <StatusCard title="Analyzer" value={health.analyzer || 'loading'} accent="var(--yellow)" />
          </div>
        </main>
      </div>
    </div>
  );
}