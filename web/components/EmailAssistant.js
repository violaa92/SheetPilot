'use client';

import { useCallback, useEffect, useState } from 'react';
import { Copy, Mail, Sparkles } from 'lucide-react';
import { Panel, PanelTitle } from './Panel';

export const TEMPLATES = {
  update: 'File update notification',
  overdue: 'Overdue reminder',
  review: 'Review request',
  formulas: 'Formula summary',
};

const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'not set');

// Template se draft banata hai (koi AI nahi). Sending SMTP ke saath agle step mein aayegi.
export function buildDraft(kind, { file, analysis, sender }) {
  const name = file?.name || 'the file';
  const v = analysis?.version;
  const s = v?.summary;
  const facts = s ? `It has ${s.sheetCount} sheet${s.sheetCount === 1 ? '' : 's'} and ${s.formulaCount} formula${s.formulaCount === 1 ? '' : 's'}${s.externalLinkCount ? `, and it reads from ${s.externalLinkCount} other workbook${s.externalLinkCount === 1 ? '' : 's'}` : ''}.` : '';
  const sign = `\n\nRegards,\n${sender || ''}`;

  switch (kind) {
    case 'overdue':
      return {
        subject: `${name} is overdue`,
        body: `Hello,\n\n${name} was due on ${fmt(file?.nextDueAt)} and has not been updated yet. Please upload the latest version as soon as possible.${sign}`,
      };
    case 'review':
      return {
        subject: `Please review ${name}`,
        body: `Hello,\n\nCould you please review ${name}${v ? ` (version ${v.versionNo})` : ''}? I have left notes on the cells that need attention. ${facts}\n\nPlease reply once you have checked it.${sign}`,
      };
    case 'formulas': {
      const fns = (analysis?.functionCounts || []).map((f) => `- ${f.name}: used in ${f.count} cell${f.count === 1 ? '' : 's'}`).join('\n');
      return {
        subject: `Formula summary: ${name}`,
        body: `Hello,\n\nHere is a short summary of the formulas in ${name}.\n${facts}\n\nFunctions used:\n${fns || '- none'}${sign}`,
      };
    }
    default:
      return {
        subject: `${name} updated - ${fmt(file?.lastUpdatedAt)}`,
        body: `Hello,\n\n${name} was updated on ${fmt(file?.lastUpdatedAt)}${v ? ` (version ${v.versionNo})` : ''}. ${facts}\n\nPlease review the latest version and let me know if anything looks wrong.${sign}`,
      };
  }
}

export default function EmailAssistant({ file, analysis, user }) {
  const [kind, setKind] = useState('update');
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);

  const generate = useCallback(
    (k) => {
      const d = buildDraft(k, { file, analysis: analysis?.version?.analysisStatus === 'done' ? analysis : null, sender: user?.name });
      setSubject(d.subject);
      setBody(d.body);
    },
    [file, analysis, user]
  );

  // Dashboard ke "Generate Draft" se aaya hua template chun lo
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? sessionStorage.getItem('sp_email_tpl') : null;
    if (saved && TEMPLATES[saved]) {
      setKind(saved);
      sessionStorage.removeItem('sp_email_tpl');
    }
  }, []);

  useEffect(() => {
    setTo((file?.recipients || []).map((r) => r.email).join(', '));
    generate(kind);
  }, [file, analysis, kind, generate]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`To: ${to}\nSubject: ${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard allowed nahi
    }
  }

  if (!file) {
    return (
      <Panel className="p-8 text-center text-sm text-[var(--muted)]">
        <Mail size={32} className="mx-auto mb-3 text-[var(--aubergine)]" />
        Choose a workbook first to draft an email about it.
      </Panel>
    );
  }

  const input = 'w-full rounded-xl border border-[var(--hair)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--aubergine)]';
  return (
    <Panel className="p-6">
      <PanelTitle icon={Mail}>Email Assistant</PanelTitle>
      <p className="mt-1 text-sm text-[var(--muted)]">Pick a template and edit the draft. It is filled from the file's own details.</p>

      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_auto]">
        <select value={kind} onChange={(e) => setKind(e.target.value)} className={input}>
          {Object.entries(TEMPLATES).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        <button onClick={() => generate(kind)} className="g-teal flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow hover:opacity-95">
          Generate Draft <Sparkles size={16} />
        </button>
      </div>

      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="text-sm font-medium">To</span>
          <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@company.com, other@company.com" className={`mt-1 ${input}`} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`mt-1 ${input}`} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Message</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={11} className={`mt-1 font-mono text-[13px] leading-relaxed ${input}`} />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a
          href={`mailto:${encodeURIComponent(to.replace(/\s/g, ''))}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
          className="g-green inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow hover:opacity-95"
        >
          <Mail size={16} /> Open in my mail app
        </a>
        <button onClick={copy} className="inline-flex items-center gap-2 rounded-full border border-[var(--hair)] bg-white px-5 py-2.5 text-sm font-semibold hover:bg-[#e6f6f2]">
          <Copy size={15} /> {copied ? 'Copied' : 'Copy email'}
        </button>
        <span className="text-xs text-[var(--muted)]">Sending straight from SheetPilot comes with the SMTP step.</span>
      </div>
    </Panel>
  );
}
