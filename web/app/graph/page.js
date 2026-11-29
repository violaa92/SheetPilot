'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Link2, Network, RefreshCw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Panel } from '@/components/Panel';
import { api } from '@/lib/api';

export default function GraphPage() {
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const d = await api('/files');
      const details = await Promise.all(
        (d.files || []).map(async (file) => {
          try {
            const result = await api(`/files/${file._id}/analysis`);
            return { file, analysis: result };
          } catch {
            return { file, analysis: null };
          }
        })
      );
      setNodes(details);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const linked = nodes.filter((n) => n.analysis?.sheets?.length);
  const externalCount = nodes.reduce((sum, n) => sum + (n.analysis?.version?.summary?.externalLinkCount || 0), 0);

  return (
    <AppShell title="Dependency Graph">
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          ['Workbooks', nodes.length, 'Files in your workspace'],
          ['Connected workbooks', linked.length, 'Workbooks with scanned sheets'],
          ['External links', externalCount, 'Links detected between workbooks'],
        ].map(([label, value, sub]) => (
          <Panel key={label} className="p-5">
            <p className="text-sm font-semibold text-[var(--muted)]">{label}</p>
            <p className="mt-2 text-3xl font-extrabold">{value}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">{sub}</p>
          </Panel>
        ))}
      </div>

      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <Panel className="p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold"><Network size={19} className="text-[var(--aubergine)]" /> Workbook map</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Each workbook is shown from your latest analysis.</p>
          </div>
          <button onClick={load} className="inline-flex items-center gap-2 rounded-full border border-[var(--hair)] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#f3faf8]">
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-[#eef8f6]" />)}</div>
        ) : nodes.length === 0 ? (
          <div className="py-16 text-center text-[var(--muted)]">
            <Network size={44} className="mx-auto mb-3 text-[#b7d7d1]" />
            Upload workbooks to see their relationships here.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {nodes.map(({ file, analysis }) => {
              const count = analysis?.version?.summary?.externalLinkCount || 0;
              return (
                <Link key={file._id} href={`/files/${file._id}`} className="group rounded-2xl border border-[var(--hair)] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[var(--aubergine)] hover:shadow-lg">
                  <div className="flex items-start gap-3">
                    <span className="g-teal flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"><Link2 size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{file.name}</p>
                      <p className="mt-1 text-xs text-[var(--muted)]">{analysis?.version?.summary?.sheetCount || 0} sheets · {analysis?.version?.summary?.formulaCount || 0} formulas</p>
                    </div>
                    <ArrowRight size={16} className="mt-2 text-[var(--muted)] transition group-hover:translate-x-1 group-hover:text-[var(--aubergine)]" />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--hair)] pt-3 text-xs">
                    <span className="text-[var(--muted)]">External links</span>
                    <span className={`pill ${count ? 'pill-orange' : 'pill-gray'}`}>{count}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Panel>
    </AppShell>
  );
}
