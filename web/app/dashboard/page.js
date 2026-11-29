'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, CircleCheck, FileText, FolderOpen, Mail, Network, Sigma, Upload, Zap } from 'lucide-react';
import AppShell from '@/components/AppShell';
import AreaChart from '@/components/AreaChart';
import { ActivityList } from '@/components/Feeds';
import FormulaPill from '@/components/FormulaPill';
import GradCard from '@/components/GradCard';
import Hero from '@/components/Hero';
import { Panel, PanelTitle } from '@/components/Panel';
import StatusBadge from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

const BAR_GRADS = ['var(--g-teal)', 'var(--g-blue)', 'var(--g-green)', 'var(--g-orange)', 'var(--g-purple)', 'var(--g-pink)'];

export default function DashboardPage() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [range, setRange] = useState(30);

  useEffect(() => {
    api('/dashboard')
      .then(setD)
      .catch((err) => setError(err.message));
  }, []);

  const t = d?.totals;
  const v = (x) => (d ? x : '…');
  const fnTotal = (d?.topFunctions || []).reduce((a, f) => a + f.value, 0) || 1;
  const series = (d?.uploadSeries || []).slice(-range);

  const actions = [
    { icon: Upload, label: 'Upload New File', sub: 'Add a workbook to track', href: '/files?upload=1', tint: '#dcf7ea', color: '#0b8a57' },
    { icon: Sigma, label: 'Open Formula Helper', sub: 'See formulas in plain English', href: '/workspace/formula', tint: '#dbeafe', color: '#1c5fc2' },
    { icon: Mail, label: 'Generate Update Email', sub: 'Draft from a template', href: '/workspace/email', tint: '#f0e1fb', color: '#7a2fae' },
    { icon: Network, label: 'View Dependencies', sub: 'See how files link up', href: '/graph', tint: '#fdeccd', color: '#b96a05' },
  ];

  return (
    <AppShell hideTitle>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      {/* Welcome banner */}
      <Hero art="/art/hero-dashboard.png" artSide="left" artWidth={330}>
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div>
            <p className="text-[22px] font-bold">Welcome back,</p>
            <h1 className="max-w-full truncate text-[36px] font-extrabold leading-tight tracking-tight xl:text-[40px]" title={user?.name}>{user?.name}!</h1>
            <p className="mt-2 text-[16px] text-[var(--ink)]/85">Your Excel control tower is ready. Let's get productive today!</p>
            <Link href="/files?upload=1" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--red)] px-6 py-3 text-[15px] font-semibold text-white shadow-lg shadow-red-200 hover:opacity-95">
              Upload New File <ArrowRight size={17} />
            </Link>
          </div>
          <div className="hidden border-l border-[var(--aubergine)]/25 pl-6 lg:block">
            <h2 className="text-[22px] font-extrabold">Need Help?</h2>
            <p className="mt-1 text-sm text-[var(--ink)]/80">Browse the formula helper or ask the assistant about any file.</p>
            <Link href="/workspace/formula" className="mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--aubergine)] bg-white/70 px-4 py-2 text-sm font-semibold text-[var(--aubergine-dark)] hover:bg-white">
              Open Formula Helper <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </Hero>

      {/* KPI cards */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4 [&>*]:h-full">
        <GradCard tone="teal" icon={FolderOpen} value={v(t?.totalFiles)} label="Total Files" sub={d ? `+${t.filesThisMonth} in the last 30 days` : ' '} href="/files" delay={0} />
        <GradCard tone="blue" icon={FileText} value={v(t?.filesWithFormulas)} label="Files with Formulas" sub={d ? `${t.filesWithFormulas} of ${t.totalFiles} files` : ' '} href="/workspace/formula" delay={0.05} />
        <GradCard tone="purple" icon={Zap} value={v(t?.totalFormulas)} label="Total Formulas" sub={d ? `${t.externalLinks} external link${t.externalLinks === 1 ? '' : 's'}` : ' '} href="/workspace/formula" delay={0.1} />
        <GradCard tone="green" icon={CircleCheck} value={v(t?.totalSheets)} label="Sheets Scanned" sub={d ? `${t.openNotes} open note${t.openNotes === 1 ? '' : 's'}` : ' '} href="/workspace/excel" delay={0.15} />
      </div>

      {/* Chart + functions + quick actions */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr_0.95fr]">
        <Panel className="p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2.5 text-[18px] font-bold">
              <FileText size={20} className="text-[var(--aubergine)]" /> File Activity
            </h3>
            <select value={range} onChange={(e) => setRange(Number(e.target.value))} className="rounded-lg border border-[var(--hair)] bg-white px-3 py-1.5 text-sm font-medium outline-none">
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
          </div>
          <p className="mb-2 mt-1 text-sm text-[var(--muted)]">Uploads and new versions each day</p>
          {d ? <AreaChart data={series} unit="upload" /> : <div className="h-[230px] animate-pulse rounded-xl bg-[#eef8f6]" />}
        </Panel>

        <Panel className="p-6">
          <PanelTitle icon={Sigma}>Functions Used</PanelTitle>
          <p className="mb-5 mt-1 text-sm text-[var(--muted)]">Which Excel functions your files use most</p>
          <div className="space-y-4">
            {(d?.topFunctions || []).length === 0 && <p className="py-8 text-center text-sm text-[var(--muted)]">Upload a file with formulas to see this.</p>}
            {(d?.topFunctions || []).slice(0, 6).map((f, i) => {
              const pct = Math.round((f.value / fnTotal) * 100);
              return (
                <div key={f.label} className="grid grid-cols-[84px_1fr_42px] items-center gap-3 text-sm">
                  <span className="truncate font-mono text-[13px] font-bold">{f.label}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[#e6f3f0]">
                    <div className="bar-grow h-full rounded-full" style={{ width: `${Math.max(4, pct)}%`, background: BAR_GRADS[i % BAR_GRADS.length], animationDelay: `${i * 0.06}s` }} />
                  </div>
                  <span className="text-right font-bold tabular-nums">{pct}%</span>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel className="p-6">
          <PanelTitle icon={Zap}>Quick Actions</PanelTitle>
          <div className="mt-4 space-y-2.5">
            {actions.map((a) => (
              <Link key={a.label} href={a.href} className="flex items-center gap-3 rounded-2xl border border-[var(--hair)] bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: a.tint, color: a.color }}>
                  <a.icon size={19} />
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block text-sm font-semibold">{a.label}</span>
                  <span className="block truncate text-xs text-[var(--muted)]">{a.sub}</span>
                </span>
                <ArrowRight size={16} className="text-[var(--muted)]" />
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      {/* Recent files + activity */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel className="overflow-hidden p-6">
          <PanelTitle icon={FolderOpen} href="/files" linkText="View All Files">Recent Files</PanelTitle>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[13px] text-[var(--muted)]">
                <tr className="border-b border-[var(--hair)]">
                  <th className="py-2.5 pr-3 font-semibold">#</th>
                  <th className="py-2.5 pr-3 font-semibold">File</th>
                  <th className="py-2.5 pr-3 font-semibold">Formulas</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 pr-3 font-semibold">Updated</th>
                  <th className="py-2.5 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {(d?.recentFiles || []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--muted)]">No files yet. Upload your first workbook.</td>
                  </tr>
                )}
                {(d?.recentFiles || []).map((f, i) => (
                  <tr key={f._id} className="border-b border-[var(--hair)] last:border-0">
                    <td className="py-3 pr-3 font-mono text-xs text-[var(--muted)]">{String(i + 1).padStart(2, '0')}</td>
                    <td className="py-3 pr-3 font-semibold">{f.name}</td>
                    <td className="py-3 pr-3"><FormulaPill status={f.analysisStatus} count={f.formulaCount} /></td>
                    <td className="py-3 pr-3"><StatusBadge status={f.status} /></td>
                    <td className="py-3 pr-3 text-[var(--muted)]">{formatDate(f.updatedAt)}</td>
                    <td className="py-3">
                      <Link href={`/files/${f._id}`} className="inline-flex items-center gap-1 font-semibold text-[var(--aubergine-dark)] hover:underline">
                        View <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="p-6">
          <PanelTitle icon={Bell} href="/workspace/alerts">Recent Activity</PanelTitle>
          <ActivityList items={d?.activity?.slice(0, 6)} empty="Activity will show up here." />
        </Panel>
      </div>
    </AppShell>
  );
}
