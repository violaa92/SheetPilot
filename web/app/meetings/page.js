'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Panel } from '@/components/Panel';

const KEY = 'sheetpilot_meetings';

export default function MeetingsPage() {
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { setItems([]); }
  }, []);
  function save(next) { setItems(next); localStorage.setItem(KEY, JSON.stringify(next)); }
  function add(e) {
    e.preventDefault();
    if (!title.trim() || !date) return;
    save([{ id: crypto.randomUUID(), title: title.trim(), date }, ...items]);
    setTitle(''); setDate('');
  }

  return (
    <AppShell title="Meetings">
      <Panel className="p-6">
        <div className="mb-5">
          <h2 className="text-lg font-bold">Workbook reviews</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Plan formula reviews and workbook updates.</p>
        </div>
        <form onSubmit={add} className="mb-5 grid gap-3 sm:grid-cols-[1fr_220px_auto]">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting title..." className="rounded-xl border border-[var(--hair)] px-4 py-3 text-sm outline-none focus:border-[var(--aubergine)]" />
          <input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-[var(--hair)] px-4 py-3 text-sm outline-none focus:border-[var(--aubergine)]" />
          <button className="g-teal inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"><Plus size={17} /> Schedule</button>
        </form>
        <div className="space-y-3">
          {items.length === 0 && <div className="py-14 text-center text-[var(--muted)]">No meetings scheduled.</div>}
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-4 rounded-xl border border-[var(--hair)] bg-white p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#dcf7ea] text-[var(--green)]"><CalendarDays size={20} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{item.title}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">{new Date(item.date).toLocaleString()}</p>
              </div>
              <button onClick={() => save(items.filter((i) => i.id !== item.id))} className="rounded-lg p-2 text-[var(--muted)] hover:bg-red-50 hover:text-[var(--red)]"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      </Panel>
    </AppShell>
  );
}
