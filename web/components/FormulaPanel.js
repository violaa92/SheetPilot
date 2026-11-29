'use client';

import { useState } from 'react';
import { Braces, Info, Layers, Link2, Search, Table } from 'lucide-react';
import FormulaCode from './FormulaCode';
import { Panel, PanelTitle } from './Panel';

const MAX_SHOWN = 100;

function FnTag({ name }) {
  return <span className="pill pill-teal font-mono !text-[11px]">{name}</span>;
}

// Formulas ki list: left mein functions aur sheets, right mein har formula ka card
export default function FormulaPanel({ analysis }) {
  const [sheetFilter, setSheetFilter] = useState('');
  const [query, setQuery] = useState('');

  if (!analysis || analysis.version.analysisStatus !== 'done') return null;
  const { sheets, formulas, functionCounts, version } = analysis;
  const s = version.summary;

  if (s.formulaCount === 0) {
    return (
      <Panel className="p-8 text-center">
        <Table size={34} className="mx-auto text-[var(--aubergine)]" strokeWidth={1.6} />
        <h3 className="mt-3 text-lg font-bold">No formulas to show</h3>
        <p className="mt-1 text-sm text-[var(--muted)]">This workbook only holds typed values. Use the Workbook tab to look at the data.</p>
      </Panel>
    );
  }

  const q = query.trim().toLowerCase();
  const filtered = formulas.filter(
    (f) =>
      (!sheetFilter || f.sheetName === sheetFilter) &&
      (!q ||
        f.formulaExample.toLowerCase().includes(q) ||
        f.explanation.toLowerCase().includes(q) ||
        f.cellsCovered.toLowerCase().includes(q) ||
        f.functionsUsed.some((n) => n.toLowerCase().includes(q)))
  );
  const maxFn = Math.max(1, ...functionCounts.map((f) => f.count));

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <Panel className="p-5">
          <PanelTitle icon={Braces}>Functions used</PanelTitle>
          <div className="thin-scroll mt-4 max-h-72 space-y-3.5 overflow-y-auto pr-1">
            {functionCounts.length === 0 && <p className="text-sm text-[var(--muted)]">No functions. Only cell references and operators.</p>}
            {functionCounts.map((f) => (
              <div key={f.name}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-mono text-[13px] font-semibold">{f.name}</span>
                  <span className="tabular-nums text-[var(--muted)]">{f.count}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#e6f3f0]">
                  <div className="bar-grow h-full rounded-full bg-[var(--g-teal)]" style={{ width: `${Math.max(5, (f.count / maxFn) * 100)}%`, background: 'var(--g-teal)' }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="overflow-hidden py-2">
          <div className="px-5 pb-1 pt-3">
            <PanelTitle icon={Layers}>Sheets</PanelTitle>
          </div>
          <div className="mt-2">
            <button onClick={() => setSheetFilter('')} className={`flex w-full items-center justify-between px-5 py-2.5 text-left text-sm ${sheetFilter === '' ? 'bg-[#e6f6f2] font-semibold' : 'hover:bg-[#f3faf8]'}`}>
              <span>All sheets</span>
              <span className="tabular-nums text-[var(--muted)]">{s.formulaCount}</span>
            </button>
            {sheets.map((sh) => (
              <button
                key={sh._id}
                onClick={() => setSheetFilter(sheetFilter === sh.name ? '' : sh.name)}
                className={`flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-sm ${sheetFilter === sh.name ? 'bg-[#e6f6f2] font-semibold' : 'hover:bg-[#f3faf8]'}`}
              >
                <span className="min-w-0">
                  <span className="block truncate">
                    {sh.name}
                    {sh.hidden && <span className="pill pill-gray ml-2 !px-2 !py-0 !text-[10px]">Hidden</span>}
                  </span>
                  <span className="block font-mono text-[11px] font-normal text-[var(--muted)]">{sh.usedRange || 'empty'}</span>
                </span>
                <span className="tabular-nums text-[var(--muted)]">{sh.formulaCount}</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h3 className="text-lg font-bold">
            Formulas <span className="ml-1 font-normal tabular-nums text-[var(--muted)]">{filtered.length}</span>
          </h3>
          <div className="flex-1" />
          <div className="flex w-full max-w-xs items-center gap-2 rounded-full border border-[var(--hair)] bg-white px-4 py-2 focus-within:border-[var(--aubergine)]">
            <Search size={16} className="text-[var(--muted)]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by function, range or text" className="w-full bg-transparent text-sm outline-none" />
          </div>
        </div>

        <div className="space-y-4">
          {filtered.length === 0 && <p className="panel py-10 text-center text-sm text-[var(--muted)]">No formulas match your filter.</p>}
          {filtered.slice(0, MAX_SHOWN).map((f) => (
            <Panel key={f._id} className="overflow-hidden">
              <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--hair)] px-5 py-3.5">
                <Table size={17} className="text-[var(--aubergine)]" />
                <span className="font-mono text-sm font-semibold">
                  {f.sheetName}!{f.cellsCovered}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  {f.cellCount} cell{f.cellCount === 1 ? '' : 's'}
                </span>
                <div className="flex-1" />
                <div className="flex flex-wrap gap-1.5">{f.functionsUsed.map((n) => <FnTag key={n} name={n} />)}</div>
              </header>
              <div className="space-y-4 px-5 py-4">
                <FormulaCode formula={f.formulaExample} />
                <div>
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--muted)]">
                    <Info size={14} /> What it does
                  </div>
                  <p className="mt-1 text-sm leading-relaxed">{f.explanation}</p>
                </div>
                {f.references.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-[var(--muted)]">Reads from</span>
                    {[...new Map(f.references.map((r) => [`${r.kind}|${r.file}|${r.sheet}|${r.range}`, r])).values()].map((r) => (
                      <span key={`${r.kind}|${r.file}|${r.sheet}|${r.range}`} className={`pill font-mono !text-[11px] ${r.kind === 'external' ? 'pill-orange' : 'pill-gray'}`}>
                        {r.kind === 'external' ? <Link2 size={12} /> : <Table size={12} />}
                        {r.kind === 'external' ? `${r.file}: ` : ''}
                        {r.sheet}!{r.range}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Panel>
          ))}
          {filtered.length > MAX_SHOWN && <p className="text-center text-sm text-[var(--muted)]">Showing the first {MAX_SHOWN} of {filtered.length}. Use the filter to narrow down.</p>}
        </div>
      </div>
    </div>
  );
}
