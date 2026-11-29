'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/* ---------- Formula ke andar rang (syntax colouring) ---------- */
const TOKEN_RE =
  /("(?:[^"]|"")*")|([A-Za-z_][A-Za-z0-9_.]*)(?=\()|((?<![A-Za-z0-9_.$])(?:(?:'[^']+'|[A-Za-z_][A-Za-z0-9_.]*)!)?\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?|(?<![A-Za-z0-9_.$])(?:(?:'[^']+'|[A-Za-z_][A-Za-z0-9_.]*)!)?\$?[A-Z]{1,3}:\$?[A-Z]{1,3})|((?<![A-Za-z0-9_.$])\d+(?:\.\d+)?%?)/g;

const KIND_CLASS = {
  string: 'text-amber-700',
  fn: 'font-semibold text-teal-700',
  ref: 'text-sky-700',
  num: 'text-violet-700',
};

export function Highlighted({ formula }) {
  const parts = [];
  let last = 0;
  let key = 0;
  for (const m of formula.matchAll(TOKEN_RE)) {
    if (m.index > last) {
      parts.push(
        <span key={key++} className="text-slate-500">
          {formula.slice(last, m.index)}
        </span>
      );
    }
    const kind = m[1] ? 'string' : m[2] ? 'fn' : m[3] ? 'ref' : 'num';
    parts.push(
      <span key={key++} className={KIND_CLASS[kind]}>
        {m[0]}
      </span>
    );
    last = m.index + m[0].length;
  }
  if (last < formula.length) {
    parts.push(
      <span key={key++} className="text-slate-500">
        {formula.slice(last)}
      </span>
    );
  }
  return <>{parts}</>;
}

export function CopyButton({ text, className = '' }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      // clipboard allowed nahi
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={`flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 ${className}`}
    >
      {done ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

// Formula ka code box: rang ke saath aur Copy button
export default function FormulaCode({ formula }) {
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-xl border border-[var(--hair)] bg-[#f6fbfa] px-4 py-3 pr-24 font-mono text-[13px] leading-relaxed">
        <Highlighted formula={formula} />
      </pre>
      <CopyButton text={formula} className="absolute right-2 top-2" />
    </div>
  );
}
