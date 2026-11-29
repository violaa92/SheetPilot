'use client';

import { useEffect, useState } from 'react';
import { Check, Circle, Plus, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Panel } from '@/components/Panel';

const KEY = 'sheetpilot_tasks';

export default function TasksPage() {
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');

  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { setItems([]); }
  }, []);

  function save(next) {
    setItems(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  }

  function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    save([{ id: crypto.randomUUID(), text: text.trim(), done: false, createdAt: new Date().toISOString() }, ...items]);
    setText('');
  }

  return (
    <AppShell title="Tasks">
      <Panel className="p-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">File review tasks</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{items.filter((i) => !i.done).length} open · {items.filter((i) => i.done).length} completed</p>
          </div>
        </div>
        <form onSubmit={add} className="mb-5 flex gap-3">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a follow-up task..." className="min-w-0 flex-1 rounded-xl border border-[var(--hair)] px-4 py-3 text-sm outline-none focus:border-[var(--aubergine)]" />
          <button className="g-teal inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"><Plus size={17} /> Add</button>
        </form>
        <div className="space-y-2">
          {items.length === 0 && <div className="py-14 text-center text-[var(--muted)]">No tasks yet. Add the first review follow-up.</div>}
          {items.map((item) => (
            <div key={item.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${item.done ? 'border-[var(--hair)] bg-[#f6faf9] opacity-70' : 'border-[var(--hair)] bg-white'}`}>
              <button onClick={() => save(items.map((i) => i.id === item.id ? { ...i, done: !i.done } : i))} className={item.done ? 'text-[var(--green)]' : 'text-[var(--muted)]'}>
                {item.done ? <Check size={20} /> : <Circle size={20} />}
              </button>
              <span className={`flex-1 text-sm ${item.done ? 'line-through' : 'font-semibold'}`}>{item.text}</span>
              <button onClick={() => save(items.filter((i) => i.id !== item.id))} className="rounded-lg p-2 text-[var(--muted)] hover:bg-red-50 hover:text-[var(--red)]"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      </Panel>
    </AppShell>
  );
}
