'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Bell, Check, ChevronRight, FileSpreadsheet, FolderOpen, Mail, MessageSquare, Sigma, Sparkles, Upload } from 'lucide-react';
import AppShell from './AppShell';
import AssistantPanel from './AssistantPanel';
import EmailAssistant, { TEMPLATES } from './EmailAssistant';
import { ActivityList, AlertsList } from './Feeds';
import FormulaPanel from './FormulaPanel';
import Hero from './Hero';
import { Panel, PanelTitle } from './Panel';
import { ScanBanner, StatCards } from './ScanBanner';
import SheetViewer from './SheetViewer';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import useAnalysis from '@/lib/useAnalysis';

const TABS = [
  { key: 'excel', label: 'Excel Workspace', icon: FileSpreadsheet, title: 'Excel Workspace', text: 'Open a workbook, explore formulas, get insights, all in one place!' },
  { key: 'formula', label: 'Formula Assistant', icon: Sigma, title: 'Formula Helper', text: 'See every formula in plain English and where it reads from.' },
  { key: 'alerts', label: 'Updates & Alerts', icon: Bell, title: 'Updates & Alerts', text: 'What changed, what is overdue and what needs your attention.' },
  { key: 'email', label: 'Email Assistant', icon: Mail, title: 'Email Assistant', text: 'Draft professional update emails from your file details.' },
];

export default function WorkspaceView({ tab = 'excel' }) {
  const router = useRouter();
  const { user } = useAuth();
  const [files, setFiles] = useState(null);
  const [fileId, setFileId] = useState('');
  const [file, setFile] = useState(null);
  const [dash, setDash] = useState(null);
  const [tpl, setTpl] = useState('update');
  const analysis = useAnalysis(fileId);

  const active = TABS.find((t) => t.key === tab) || TABS[0];

  // Files ki list aur pichli dafa chuni hui file
  useEffect(() => {
    api('/files')
      .then((d) => {
        setFiles(d.files);
        const saved = localStorage.getItem('sp_ws_file');
        const pick = d.files.find((f) => f._id === saved) || d.files[0];
        setFileId(pick ? pick._id : '');
      })
      .catch(() => setFiles([]));
    api('/dashboard')
      .then(setDash)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!fileId) {
      setFile(null);
      return;
    }
    localStorage.setItem('sp_ws_file', fileId);
    api(`/files/${fileId}`)
      .then((d) => setFile(d.file))
      .catch(() => setFile(null));
  }, [fileId]);

  const picker = (
    <select value={fileId} onChange={(e) => setFileId(e.target.value)} className="max-w-[220px] rounded-full border border-[var(--hair)] bg-white px-4 py-2 text-sm font-medium outline-none focus:border-[var(--aubergine)]">
      {(files || []).map((f) => (
        <option key={f._id} value={f._id}>{f.name}</option>
      ))}
    </select>
  );

  const quickActions = (
    <div className="panel p-5">
      <h4 className="mb-3 text-base font-bold">Quick Actions</h4>
      <div className="space-y-2">
        {[
          { icon: Sigma, label: 'Explain a formula', onClick: () => router.push('/workspace/formula') },
          { icon: MessageSquare, label: 'Ask the assistant', onClick: () => document.getElementById('assistant')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) },
          { icon: Mail, label: 'Generate update email', onClick: () => router.push('/workspace/email') },
          { icon: FolderOpen, label: 'Open full file page', onClick: () => router.push(`/files/${fileId}`) },
        ].map((a) => (
          <button key={a.label} onClick={a.onClick} className="flex w-full items-center gap-3 rounded-xl border border-[var(--hair)] bg-white px-3 py-2.5 text-left text-sm font-semibold hover:bg-[#e6f6f2]">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#dff5f0] text-[var(--aubergine-dark)]">
              <a.icon size={17} />
            </span>
            <span className="flex-1">{a.label}</span>
            <ChevronRight size={16} className="text-[var(--muted)]" />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <AppShell hideTitle>
      {/* Hero */}
      <Hero art="/art/laptop-workspace.png" artWidth={400}>
        <div className="flex items-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/excel-logo.png" alt="" className="hidden h-[120px] w-auto rounded-2xl sm:block" />
          <div className="max-w-xl">
            <h1 className="text-[34px] font-extrabold leading-tight">{active.title}</h1>
            <p className="mt-1 text-[16px] text-[var(--ink)]/85">{active.text}</p>
            {fileId && (
              <Link href={`/files/${fileId}`} className="g-teal mt-4 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold text-white shadow-md hover:opacity-95">
                Open Workbook <ArrowRight size={17} />
              </Link>
            )}
          </div>
        </div>
        <div className="absolute right-6 top-7 hidden w-[190px] space-y-2 rounded-2xl bg-white/90 p-4 shadow-lg backdrop-blur xl:block">
          {['Auto-scan formulas', 'Track updates', 'Review notes'].map((t) => (
            <div key={t} className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#dcf7ea] text-[#0b8a57]"><Check size={13} strokeWidth={3} /></span>
              {t}
            </div>
          ))}
        </div>
      </Hero>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/workspace/${t.key}`}
            className={`flex items-center gap-2 rounded-t-2xl rounded-b-lg px-5 py-3 text-[15px] font-semibold transition ${t.key === active.key ? 'g-teal text-white shadow' : 'border border-[var(--hair)] bg-white hover:bg-[#e6f6f2]'}`}
          >
            <t.icon size={17} /> {t.label}
          </Link>
        ))}
      </div>

      {files && files.length === 0 && (
        <Panel className="mt-6 p-10 text-center">
          <FileSpreadsheet size={40} className="mx-auto text-[var(--aubergine)]" strokeWidth={1.5} />
          <h3 className="mt-3 text-lg font-bold">No workbooks yet</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">Upload an Excel file and it will show up here, scanned and ready.</p>
          <Link href="/files?upload=1" className="g-teal mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow">
            <Upload size={16} /> Upload a file
          </Link>
        </Panel>
      )}

      {/* Excel Workspace tab */}
      {fileId && tab === 'excel' && (
        <div className="mt-6 space-y-6">
          <Panel className="p-5">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <FileSpreadsheet size={26} className="text-[#12a35e]" />
              <h3 className="text-[19px] font-bold">Your Excel Workbook</h3>
              <span className="pill pill-green"><span className="h-2 w-2 rounded-full bg-[#12b27a]" /> Connected</span>
              <div className="flex-1" />
              {picker}
            </div>
            <SheetViewer fileId={fileId} maxHeight="42vh" sideTop={quickActions} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <AssistantPanel fileId={fileId} fileName={file?.name} />
            <Panel className="p-6">
              <PanelTitle icon={Mail} href="/workspace/email" linkText="Create Professional Email Drafts">Email Assistant</PanelTitle>
              <div className="mt-4 rounded-xl bg-[#eef8f6] px-4 py-3 text-sm text-[var(--muted)]">Select a template and SheetPilot fills the email from this file's details.</div>
              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
                <select value={tpl} onChange={(e) => setTpl(e.target.value)} className="rounded-xl border border-[var(--hair)] bg-white px-3.5 py-2.5 text-sm outline-none">
                  {Object.entries(TEMPLATES).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    sessionStorage.setItem('sp_email_tpl', tpl);
                    router.push('/workspace/email');
                  }}
                  className="g-teal flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow hover:opacity-95"
                >
                  Generate Draft <Sparkles size={16} />
                </button>
              </div>
            </Panel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel className="p-6">
              <PanelTitle icon={Sigma} href="/dashboard">Recent Activity</PanelTitle>
              <ActivityList items={dash?.activity?.slice(0, 5)} />
            </Panel>
            <Panel className="p-6">
              <PanelTitle icon={Bell} href="/workspace/alerts">Updates & Alerts</PanelTitle>
              <AlertsList items={dash?.alerts?.slice(0, 5)} />
            </Panel>
          </div>
        </div>
      )}

      {/* Formula tab */}
      {fileId && tab === 'formula' && (
        <div className="mt-6 space-y-6">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-[var(--muted)]">Workbook</span>
            {picker}
          </div>
          <ScanBanner analysis={analysis.data} error={analysis.error} canManage={user && ['owner', 'manager'].includes(user.role)} onRerun={analysis.rerun} />
          {analysis.data?.version.analysisStatus === 'done' && <StatCards summary={analysis.data.version.summary} />}
          <FormulaPanel analysis={analysis.data} />
        </div>
      )}

      {/* Alerts tab */}
      {tab === 'alerts' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Panel className="p-6">
            <PanelTitle icon={Bell}>Updates & Alerts</PanelTitle>
            <AlertsList items={dash?.alerts} />
          </Panel>
          <Panel className="p-6">
            <PanelTitle icon={Sigma}>Recent Activity</PanelTitle>
            <ActivityList items={dash?.activity} />
          </Panel>
        </div>
      )}

      {/* Email tab */}
      {fileId && tab === 'email' && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-[var(--muted)]">Workbook</span>
            {picker}
          </div>
          <EmailAssistant file={file} analysis={analysis.data} user={user} />
        </div>
      )}
    </AppShell>
  );
}
