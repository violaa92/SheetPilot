'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleHelp, Flag, MessageSquare, Search, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/format';
import FormulaCode from './FormulaCode';

const ROWS = 30;
const COLS = 10;

const KINDS = {
  note: { label: 'Note', icon: MessageSquare, cls: 'pill-teal', dot: '#0f9d93' },
  issue: { label: 'Issue', icon: Flag, cls: 'pill-red', dot: '#ef3e5b' },
  question: { label: 'Question', icon: CircleHelp, cls: 'pill-orange', dot: '#f2b134' },
};

function colName(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
function colIndex(letters) {
  return letters.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
}
function show(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(+v.toFixed(6));
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return String(v);
}
function typeOf(cell) {
  if (!cell) return 'Empty';
  if (cell.f) return 'Formula';
  if (typeof cell.v === 'number') return 'Number';
  if (typeof cell.v === 'boolean') return 'Yes / No';
  if (typeof cell.v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(cell.v)) return 'Date';
  return 'Text';
}

// Sheet ka grid: cell par click karke formula, value aur notes dekho. sideTop = inspector ke upar ka extra hissa.
export default function SheetViewer({ fileId, refreshKey = 0, sideTop = null, maxHeight = '56vh' }) {
  const { user } = useAuth();
  const canManage = user && ['owner', 'manager'].includes(user.role);

  const [data, setData] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [win, setWin] = useState({ row: 1, col: 1 });
  const [sel, setSel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState([]);
  const [kind, setKind] = useState('note');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [jump, setJump] = useState('');

  const loadGrid = useCallback(
    async (name, row, col) => {
      setLoading(true);
      setError('');
      try {
        const qs = new URLSearchParams({ row: String(row), col: String(col), rows: String(ROWS), cols: String(COLS) });
        if (name) qs.set('name', name);
        const d = await api(`/files/${fileId}/sheet?${qs}`);
        setData(d);
        setSheet(d.sheet);
        setWin({ row, col });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [fileId]
  );

  const loadNotes = useCallback(async () => {
    try {
      const d = await api(`/files/${fileId}/notes`);
      setNotes(d.notes);
    } catch {
      // notes na milen to grid phir bhi chalega
    }
  }, [fileId]);

  useEffect(() => {
    setSel(null);
    loadGrid(null, 1, 1);
    loadNotes();
  }, [fileId, refreshKey, loadGrid, loadNotes]);

  const noteMap = useMemo(() => {
    const m = new Map();
    notes.forEach((n) => {
      if (!n.cell || n.resolved) return;
      const k = `${n.sheetName}!${n.cell}`;
      m.set(k, (m.get(k) || []).concat(n));
    });
    return m;
  }, [notes]);

  const startRow = data?.startRow || 1;
  const startCol = data?.startCol || 1;
  const cellAt = (r, c) => data?.cells?.[r - startRow]?.[c - startCol] || null;
  const selCell = sel ? cellAt(sel.r, sel.c) : null;
  const selAddr = sel ? `${colName(sel.c)}${sel.r}` : '';
  const cellNotes = sel ? notes.filter((n) => n.sheetName === sheet && n.cell === selAddr) : [];

  const looksLikeHeader =
    data && startRow === 1 && data.cells[0] && data.cells[0].some(Boolean) && data.cells[0].every((c) => !c || (typeof c.v === 'string' && !c.f));

  function openCell(sheetName, addr) {
    const m = /^\$?([A-Z]{1,3})\$?(\d{1,7})/.exec(addr.toUpperCase());
    if (!m) return;
    const c = colIndex(m[1]);
    const r = Number(m[2]);
    const wr = Math.floor((r - 1) / ROWS) * ROWS + 1;
    const wc = Math.floor((c - 1) / COLS) * COLS + 1;
    loadGrid(sheetName || sheet, wr, wc).then(() => setSel({ r, c }));
  }

  async function addNote(e) {
    e.preventDefault();
    if (!sel || !text.trim()) return;
    setBusy(true);
    try {
      await api(`/files/${fileId}/notes`, { method: 'POST', body: { sheetName: sheet, cell: selAddr, text, kind } });
      setText('');
      await loadNotes();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function toggleResolved(n) {
    try {
      await api(`/files/${fileId}/notes/${n._id}`, { method: 'PATCH', body: { resolved: !n.resolved } });
      loadNotes();
    } catch (err) {
      setError(err.message);
    }
  }
  async function removeNote(n) {
    try {
      await api(`/files/${fileId}/notes/${n._id}`, { method: 'DELETE' });
      loadNotes();
    } catch (err) {
      setError(err.message);
    }
  }

  const colCount = data ? data.cols : COLS;
  const canDown = data && data.rows >= ROWS;
  const canRight = data && (data.maxCol ? startCol + COLS <= data.maxCol : true);
  const navBtn = 'flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--hair)] bg-white text-[var(--ink)] hover:bg-[#e6f6f2] disabled:opacity-40 disabled:hover:bg-white';

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        {/* Sheet tabs + navigation */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(data?.sheets || []).map((n) => (
              <button
                key={n}
                onClick={() => {
                  setSel(null);
                  loadGrid(n, 1, 1);
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${n === sheet ? 'bg-[var(--aubergine)] text-white shadow' : 'bg-[#e8f5f2] text-[var(--ink)] hover:bg-[#d6efe9]'}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex-1" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (jump.trim()) openCell(sheet, jump.trim());
            }}
            className="flex items-center gap-1.5 rounded-full border border-[var(--hair)] bg-white px-3 py-1"
          >
            <Search size={14} className="text-[var(--muted)]" />
            <input value={jump} onChange={(e) => setJump(e.target.value)} placeholder="Go to D120" className="w-24 bg-transparent text-sm outline-none" />
          </form>
          <button className={navBtn} disabled={startCol <= 1 || loading} onClick={() => loadGrid(sheet, startRow, Math.max(1, startCol - COLS))} title="Columns left"><ChevronLeft size={16} /></button>
          <button className={navBtn} disabled={startRow <= 1 || loading} onClick={() => loadGrid(sheet, Math.max(1, startRow - ROWS), startCol)} title="Rows up"><ChevronUp size={16} /></button>
          <button className={navBtn} disabled={!canDown || loading} onClick={() => loadGrid(sheet, startRow + ROWS, startCol)} title="Rows down"><ChevronDown size={16} /></button>
          <button className={navBtn} disabled={!canRight || loading} onClick={() => loadGrid(sheet, startRow, startCol + COLS)} title="Columns right"><ChevronRight size={16} /></button>
        </div>

        {error && <p className="mb-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

        <div className="thin-scroll relative overflow-auto rounded-2xl border border-[var(--hair)] bg-white" style={{ maxHeight }}>
          {loading && <div className="absolute right-3 top-3 z-30 h-5 w-5 spinner rounded-full border-2 border-[#bfe8df] border-t-[var(--aubergine)]" />}
          {!data && !error && <p className="p-10 text-center text-sm text-[var(--muted)]">Loading sheet...</p>}
          {data && data.rows === 0 && <p className="p-10 text-center text-sm text-[var(--muted)]">This area of the sheet is empty.</p>}
          {data && data.rows > 0 && (
            <table className="border-separate border-spacing-0 text-[13px]">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-20 h-8 w-12 border-b border-r border-[var(--hair)] bg-[#eaf6f3]" />
                  {Array.from({ length: colCount }, (_, j) => (
                    <th key={j} className="sticky top-0 z-10 h-8 min-w-[96px] border-b border-r border-[var(--hair)] bg-[#eaf6f3] px-2 text-center text-xs font-semibold text-[var(--muted)]">
                      {colName(startCol + j)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.cells.map((line, i) => {
                  const r = startRow + i;
                  const headerRow = looksLikeHeader && i === 0;
                  return (
                    <tr key={r}>
                      <th className="sticky left-0 z-10 h-8 border-b border-r border-[var(--hair)] bg-[#eaf6f3] px-2 text-center text-xs font-semibold text-[var(--muted)]">{r}</th>
                      {line.map((cell, j) => {
                        const c = startCol + j;
                        const isSel = sel && sel.r === r && sel.c === c;
                        const flagged = noteMap.get(`${sheet}!${colName(c)}${r}`);
                        const num = cell && typeof cell.v === 'number';
                        const err = cell && typeof cell.v === 'string' && cell.v.startsWith('#') && cell.f;
                        return (
                          <td
                            key={j}
                            onClick={() => setSel({ r, c })}
                            className={`relative h-8 max-w-[240px] cursor-cell truncate border-b border-r border-[var(--hair)] px-2.5 ${
                              headerRow ? 'bg-[var(--aubergine)] font-bold text-white' : cell?.f ? 'bg-[#eefaf7]' : 'bg-white'
                            } ${num && !headerRow ? 'text-right tabular-nums' : ''} ${err ? 'text-red-600' : ''} ${isSel ? 'outline outline-2 -outline-offset-2 outline-[var(--aubergine)]' : ''}`}
                            title={cell?.f ? cell.f : undefined}
                          >
                            {cell ? show(cell.v) : ''}
                            {flagged && <span className="absolute right-1 top-1 h-2 w-2 rounded-full" style={{ background: KINDS[flagged[0].kind].dot }} />}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {data && (
          <p className="mt-2 text-xs text-[var(--muted)]">
            {sheet} · rows {startRow}–{startRow + Math.max(0, data.rows - 1)} · columns {colName(startCol)}–{colName(startCol + colCount - 1)} · version {data.versionNo}. Formula cells are tinted. Values come from the last save in Excel.
          </p>
        )}
      </div>

      {/* Side: extra + inspector */}
      <div className="space-y-4">
        {sideTop}
        <div className="panel p-5">
          {!sel ? (
            <div className="text-sm text-[var(--muted)]">
              <h4 className="mb-1 text-base font-bold text-[var(--ink)]">Cell details</h4>
              Click any cell to see its value, its formula and what it does. You can also leave a note on it.
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-mono text-base font-bold">{sheet}!{selAddr}</h4>
                <span className={`pill ${selCell?.f ? 'pill-purple' : 'pill-gray'}`}>{typeOf(selCell)}</span>
              </div>

              <div className="mt-3 rounded-xl bg-[#f3faf8] px-3 py-2">
                <div className="text-xs text-[var(--muted)]">Value</div>
                <div className="break-words text-[15px] font-semibold">
                  {selCell ? (selCell.v === null || selCell.v === undefined ? <span className="font-normal text-[var(--muted)]">Not calculated yet. Open the file in Excel and save it.</span> : show(selCell.v)) : <span className="font-normal text-[var(--muted)]">Empty</span>}
                </div>
              </div>

              {selCell?.f && (
                <div className="mt-3 space-y-3">
                  <FormulaCode formula={selCell.f} />
                  <p className="text-sm leading-relaxed">{selCell.e}</p>
                  {selCell.r?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selCell.r.map((r, i) => (
                        <button key={i} onClick={() => openCell(r.sheet, r.range)} className="pill pill-gray font-mono !text-[11px] hover:bg-[#d6efe9]" title="Go to this cell">
                          {r.sheet}!{r.range}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <h5 className="mb-2 mt-5 text-sm font-bold">Notes on this cell</h5>
              <div className="space-y-2">
                {cellNotes.length === 0 && <p className="text-xs text-[var(--muted)]">No notes yet.</p>}
                {cellNotes.map((n) => {
                  const K = KINDS[n.kind];
                  const mine = user && n.authorId?._id === user._id;
                  return (
                    <div key={n._id} className={`rounded-xl border border-[var(--hair)] p-3 text-sm ${n.resolved ? 'opacity-60' : ''}`}>
                      <div className="mb-1 flex items-center gap-2">
                        <span className={`pill ${K.cls} !py-0.5 !text-[11px]`}><K.icon size={11} /> {K.label}</span>
                        <span className="text-xs text-[var(--muted)]">{n.authorId?.name} · {formatDate(n.createdAt)}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{n.text}</p>
                      <div className="mt-2 flex gap-3 text-xs font-semibold">
                        <button onClick={() => toggleResolved(n)} className="flex items-center gap-1 text-[var(--aubergine-dark)] hover:underline">
                          <Check size={13} /> {n.resolved ? 'Reopen' : 'Resolve'}
                        </button>
                        {(mine || canManage) && (
                          <button onClick={() => removeNote(n)} className="flex items-center gap-1 text-[var(--red)] hover:underline">
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={addNote} className="mt-3 space-y-2">
                <div className="flex gap-1.5">
                  {Object.entries(KINDS).map(([k, v]) => (
                    <button key={k} type="button" onClick={() => setKind(k)} className={`pill ${kind === k ? v.cls + ' ring-2 ring-offset-1 ring-[var(--hair)]' : 'pill-gray'}`}>
                      <v.icon size={12} /> {v.label}
                    </button>
                  ))}
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000} placeholder="Write a note about this cell..." className="w-full rounded-xl border border-[var(--hair)] px-3 py-2 text-sm outline-none focus:border-[var(--aubergine)]" />
                <button disabled={busy || !text.trim()} className="w-full rounded-full bg-[var(--aubergine)] py-2 text-sm font-semibold text-white hover:bg-[var(--aubergine-hover)] disabled:opacity-50">
                  {busy ? 'Saving...' : 'Add note'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
