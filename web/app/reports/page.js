'use client';

import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Panel } from '@/components/Panel';
import { api } from '@/lib/api';

export default function ReportsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try { setData(await api('/dashboard')); } catch (err) { setError(err.message); }
  }
  useEffect(() => { load(); }, []);

  function downloadCsv() {
    const rows = [['File','Status','Sheets','Formulas','Updated']];
    (data?.recentFiles || []).forEach((f) => rows.push([f.name, f.status, f.sheetCount, f.formulaCount, f.updatedAt]));
    const csv = rows.map((row) => row.map((v) => `"${String(v ?? '').replaceAll('"','""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `sheetpilot-report-${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell title="Reports">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Workbook report</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Export an up-to-date summary of files and formula activity.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-2 rounded-full border border-[var(--hair)] bg-white px-4 py-2 text-sm font-semibold"><RefreshCw size={15} /> Refresh</button>
          <button onClick={downloadCsv} disabled={!data} className="g-teal inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold text-white disabled:opacity-50"><Download size={16} /> Export CSV</button>
        </div>
      </div>
      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f3faf8] text-[var(--muted)]">
              <tr><th className="px-5 py-3.5">File</th><th className="px-3 py-3.5">Status</th><th className="px-3 py-3.5">Sheets</th><th className="px-3 py-3.5">Formulas</th><th className="px-5 py-3.5">Updated</th></tr>
            </thead>
            <tbody>
              {(!data?.recentFiles || data.recentFiles.length === 0) && <tr><td colSpan={5} className="px-5 py-16 text-center text-[var(--muted)]"><FileSpreadsheet size={38} className="mx-auto mb-3 text-[#b7d7d1]" />No workbook data available yet.</td></tr>}
              {(data?.recentFiles || []).map((f) => (
                <tr key={f._id} className="border-t border-[var(--hair)]">
                  <td className="px-5 py-4 font-bold">{f.name}</td>
                  <td className="px-3 py-4"><span className="pill pill-gray">{f.status.replace('_',' ')}</span></td>
                  <td className="px-3 py-4">{f.sheetCount}</td>
                  <td className="px-3 py-4">{f.formulaCount}</td>
                  <td className="px-5 py-4 text-[var(--muted)]">{new Date(f.updatedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </AppShell>
  );
}
