'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';

const START = ['How many formulas are in this file?', 'Which functions are used?', 'List the sheets', 'Does this file depend on other workbooks?'];

// Chat panel: file ke formula scan se jawab deta hai (koi bahari AI nahi, bilkul free)
export default function AssistantPanel({ fileId, fileName }) {
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [chips, setChips] = useState(START);
  const box = useRef(null);

  useEffect(() => {
    setChips(START);
    setMsgs([{ role: 'bot', text: fileId ? `Hi! Ask me anything about "${fileName || 'your file'}". I answer from its formula scan.` : 'Upload a workbook first, then ask me about it.' }]);
  }, [fileId, fileName]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs, busy]);

  async function ask(question) {
    const q = question.trim();
    if (!q || busy || !fileId) return;
    setInput('');
    setMsgs((m) => [...m, { role: 'user', text: q }]);
    setBusy(true);
    try {
      const d = await api(`/files/${fileId}/ask`, { method: 'POST', body: { question: q } });
      setMsgs((m) => [...m, { role: 'bot', text: d.answer }]);
      setChips(d.suggestions || START);
    } catch (err) {
      setMsgs((m) => [...m, { role: 'bot', text: err.message }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="assistant" className="panel flex flex-col overflow-hidden">
      <header className="g-teal flex items-center gap-3 px-5 py-4 text-white">
        <Sparkles size={22} />
        <h3 className="flex-1 text-[17px] font-bold">SheetPilot Assistant</h3>
        <span className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
          <span className="live-dot h-2 w-2 rounded-full bg-emerald-300" /> Online
        </span>
      </header>

      <div ref={box} className="thin-scroll flex-1 space-y-3 overflow-y-auto px-5 py-4" style={{ minHeight: 260, maxHeight: 340 }}>
        {msgs.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'rounded-br-md bg-[var(--aubergine)] text-white' : 'rounded-bl-md bg-[#eef8f6]'}`}>{m.text}</div>
          </div>
        ))}
        {busy && <div className="text-xs text-[var(--muted)]">Thinking...</div>}
      </div>

      <div className="flex flex-wrap gap-2 px-5 pb-3">
        {chips.slice(0, 4).map((c) => (
          <button key={c} onClick={() => ask(c)} disabled={busy || !fileId} className="rounded-full border border-[var(--hair)] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#e6f6f2] disabled:opacity-50">
            {c}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex items-center gap-2 border-t border-[var(--hair)] p-4"
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={300} disabled={!fileId} placeholder="Ask anything about your Excel file..." className="flex-1 rounded-full border border-[var(--hair)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--aubergine)]" />
        <button disabled={busy || !input.trim() || !fileId} className="g-green flex h-11 w-11 items-center justify-center rounded-full text-white shadow disabled:opacity-50" aria-label="Send">
          <Send size={18} />
        </button>
      </form>
    </section>
  );
}
