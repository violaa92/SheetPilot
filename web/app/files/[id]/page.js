'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CalendarClock, FileSpreadsheet, FileText, History, Mail, Sigma, Table, Trash2, Upload, User, Zap } from 'lucide-react';
import AppShell from '@/components/AppShell';
import FormulaPanel from '@/components/FormulaPanel';
import GradCard from '@/components/GradCard';
import { ScanBanner, StatCards } from '@/components/ScanBanner';
import SheetViewer from '@/components/SheetViewer';
import UploadModal from '@/components/UploadModal';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { FREQ_LABELS, formatDate, formatSize } from '@/lib/format';
import useAnalysis from '@/lib/useAnalysis';

const STATUS = {
  ok: { label: 'OK', tone: 'green' },
  due_soon: { label: 'Due soon', tone: 'orange' },
  overdue: { label: 'Overdue', tone: 'pink' },
  stale: { label: 'Stale', tone: 'blue' },
};

export default function FileDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [file, setFile] = useState(null);
  const [versions, setVersions] = useState([]);
  const [error, setError] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [tab, setTab] = useState('formulas');
  const [refreshKey, setRefreshKey] = useState(0);
  const tabsRef = useRef(null);
  const analysis = useAnalysis(id, refreshKey);

  const canManage = user && ['owner', 'manager'].includes(user.role);

  const load = useCallback(async () => {
    try {
      const [f, v] = await Promise.all([api(`/files/${id}`), api(`/files/${id}/versions`)]);
      setFile(f.file);
      setVersions(v.versions);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function onDelete() {
    if (!window.confirm(`Delete "${file.name}" and all its versions? This cannot be undone.`)) return;
    try {
      await api(`/files/${id}`, { method: 'DELETE' });
      router.push('/files');
    } catch (err) {
      setError(err.message);
    }
  }

  const st = file ? STATUS[file.status] || STATUS.ok : STATUS.ok;
  const tabBtn = (key, Icon, label) => (
    <button
      onClick={() => setTab(key)}
      className={`flex items-center gap-2 rounded-t-2xl rounded-b-lg px-5 py-3 text-[15px] font-semibold transition ${tab === key ? 'g-teal text-white shadow' : 'border border-[var(--hair)] bg-white hover:bg-[#e6f6f2]'}`}
    >
      <Icon size={17} /> {label}
    </button>
  );

  return (
    <AppShell hideTitle>
      <Link href="/files" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--aubergine-dark)] hover:underline">
        <ArrowLeft size={15} /> Back to files
      </Link>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {!file && !error && <p className="text-[var(--muted)]">Loading...</p>}

      {file && (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#dcf7ea] text-[#0b8a57]">
              <FileSpreadsheet size={26} />
            </span>
            <div>
              <h1 className="text-[28px] font-extrabold leading-tight">{file.name}</h1>
              {file.description && <p className="text-sm text-[var(--muted)]">{file.description}</p>}
            </div>
            <div className="flex-1" />
            <Link href="/workspace/email" onClick={() => localStorage.setItem('sp_ws_file', file._id)} className="inline-flex items-center gap-2 rounded-full border border-[var(--hair)] bg-white px-4 py-2.5 text-sm font-semibold hover:bg-[#e6f6f2]">
              <Mail size={16} /> Email draft
            </Link>
            <button onClick={() => setShowUpload(true)} className="g-teal inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95">
              <Upload size={16} strokeWidth={2.2} /> Upload new version
            </button>
            {canManage && (
              <button onClick={onDelete} className="inline-flex items-center gap-2 rounded-full bg-[var(--red)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                <Trash2 size={16} /> Delete
              </button>
            )}
          </div>

          {/* File ki 4 maloomat */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <GradCard tone={st.tone} icon={FileText} value={st.label} textValue label="Status" sub={`Version v${versions[0]?.versionNo ?? 1}`} delay={0} />
            <GradCard tone="blue" icon={User} value={file.ownerId?.name || '—'} textValue label="Owner" sub="Responsible for updates" delay={0.05} />
            <GradCard tone="purple" icon={Zap} value={FREQ_LABELS[file.frequency] + (file.frequency === 'custom' ? ` (${file.customDays}d)` : '')} textValue label="Frequency" sub="How often it is updated" delay={0.1} />
            <GradCard tone="orange" icon={CalendarClock} value={file.nextDueAt ? new Date(file.nextDueAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'} textValue label="Next due" sub={file.nextDueAt ? 'Upcoming update' : 'No schedule set'} delay={0.15} />
          </div>

          {/* Formula scan */}
          <div className="mt-6">
            <ScanBanner
              analysis={analysis.data}
              error={analysis.error}
              canManage={canManage}
              onRerun={analysis.rerun}
              onDetails={() => {
                setTab('formulas');
                tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          </div>
          {analysis.data?.version.analysisStatus === 'done' && (
            <div className="mt-6">
              <StatCards summary={analysis.data.version.summary} />
            </div>
          )}

          {file.recipients.length > 0 && (
            <p className="mt-5 flex items-center gap-2 text-sm text-[var(--muted)]">
              <Mail size={15} /> <span className="font-semibold text-[var(--ink)]">Update recipients:</span> {file.recipients.map((r) => r.email).join(', ')}
            </p>
          )}

          {/* Tabs */}
          <div ref={tabsRef} className="mt-8 flex flex-wrap gap-2 scroll-mt-24">
            {tabBtn('formulas', Sigma, 'Formulas')}
            {tabBtn('workbook', Table, 'Workbook')}
            {tabBtn('versions', History, `Versions (${versions.length})`)}
          </div>

          <div className="mt-5">
            {tab === 'formulas' && <FormulaPanel analysis={analysis.data} />}
            {tab === 'workbook' && <SheetViewer fileId={file._id} refreshKey={refreshKey} />}
            {tab === 'versions' && (
              <div className="panel overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-[13px] text-[var(--muted)]">
                    <tr className="border-b border-[var(--hair)]">
                      <th className="px-5 py-3.5 font-semibold">Version</th>
                      <th className="px-3 py-3.5 font-semibold">File name</th>
                      <th className="px-3 py-3.5 font-semibold">Size</th>
                      <th className="px-3 py-3.5 font-semibold">Uploaded by</th>
                      <th className="px-3 py-3.5 font-semibold">Uploaded at</th>
                      <th className="px-3 py-3.5 font-semibold">Note</th>
                      <th className="px-5 py-3.5 font-semibold">Hash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {versions.map((v) => (
                      <tr key={v._id} className="border-b border-[var(--hair)] last:border-0">
                        <td className="px-5 py-3.5 font-semibold">
                          v{v.versionNo}
                          {file.currentVersionId?._id === v._id && <span className="pill pill-teal ml-2 !py-0.5 !text-[11px]">current</span>}
                        </td>
                        <td className="px-3 py-3.5">{v.originalName}</td>
                        <td className="px-3 py-3.5">{formatSize(v.sizeBytes)}</td>
                        <td className="px-3 py-3.5">{v.uploadedBy?.name || '—'}</td>
                        <td className="px-3 py-3.5">{formatDate(v.uploadedAt)}</td>
                        <td className="px-3 py-3.5">{v.note || '—'}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-[var(--muted)]">{v.hash.slice(0, 8)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {showUpload && (
            <UploadModal
              fileId={file._id}
              fileName={file.name}
              onClose={() => setShowUpload(false)}
              onDone={() => {
                setShowUpload(false);
                setTab('formulas');
                load();
                setRefreshKey((k) => k + 1);
              }}
            />
          )}
        </>
      )}
    </AppShell>
  );
}
