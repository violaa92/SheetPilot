'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, FileSpreadsheet, FolderOpen, Search, Upload } from 'lucide-react';
import AppShell from '@/components/AppShell';
import FormulaPill from '@/components/FormulaPill';
import StatusBadge from '@/components/StatusBadge';
import UploadModal from '@/components/UploadModal';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { FREQ_LABELS, formatDate } from '@/lib/format';

function FilesView() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const q = params.get('q') || '';
  const wantsUpload = params.get('upload') === '1';

  const [files, setFiles] = useState([]);
  const [search, setSearch] = useState(q);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showUpload, setShowUpload] = useState(false);

  const canCreate = user && ['owner', 'manager'].includes(user.role);

  // Top bar ki search ya "Upload File" link se aaye hue parameters
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (wantsUpload && canCreate) setShowUpload(true);
  }, [wantsUpload, canCreate]);

  const load = useCallback(async () => {
    setError('');
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set('search', search.trim());
      if (status) p.set('status', status);
      const d = await api(`/files?${p.toString()}`);
      setFiles(d.files);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  function closeUpload() {
    setShowUpload(false);
    if (wantsUpload) router.replace('/files');
  }

  return (
    <AppShell title="My Files">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search files..." className="w-full rounded-full border border-[var(--hair)] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[var(--aubergine)]" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-full border border-[var(--hair)] bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--aubergine)]">
          <option value="">All statuses</option>
          <option value="ok">OK</option>
          <option value="due_soon">Due soon</option>
          <option value="overdue">Overdue</option>
          <option value="stale">Stale</option>
        </select>
        <div className="flex-1" />
        {canCreate && (
          <button onClick={() => setShowUpload(true)} className="g-teal inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95">
            <Upload size={16} strokeWidth={2.2} /> Upload File
          </button>
        )}
      </div>

      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <div className="panel overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[13px] text-[var(--muted)]">
            <tr className="border-b border-[var(--hair)]">
              <th className="px-5 py-3.5 font-semibold">File</th>
              <th className="px-3 py-3.5 font-semibold">Formulas</th>
              <th className="px-3 py-3.5 font-semibold">Owner</th>
              <th className="px-3 py-3.5 font-semibold">Frequency</th>
              <th className="px-3 py-3.5 font-semibold">Next due</th>
              <th className="px-3 py-3.5 font-semibold">Status</th>
              <th className="px-3 py-3.5 font-semibold">Updated</th>
              <th className="px-5 py-3.5 font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={8} className="px-5 py-8 text-center text-[var(--muted)]">Loading...</td></tr>
            )}
            {!loading && files.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-12 text-center text-[var(--muted)]">
                  <FolderOpen size={38} className="mx-auto text-[#b7d7d1]" strokeWidth={1.5} />
                  <p className="mt-3">No files yet.{canCreate ? ' Click "Upload File" to add one.' : ''}</p>
                </td>
              </tr>
            )}
            {files.map((f) => (
              <tr key={f._id} className="border-b border-[var(--hair)] last:border-0 transition hover:bg-[#f3faf8]">
                <td className="px-5 py-3.5 font-semibold">
                  <Link href={`/files/${f._id}`} className="inline-flex items-center gap-3 hover:underline">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#dcf7ea] text-[#0b8a57]">
                      <FileSpreadsheet size={18} />
                    </span>
                    {f.name}
                  </Link>
                </td>
                <td className="px-3 py-3.5"><FormulaPill status={f.currentVersionId?.analysisStatus} count={f.currentVersionId?.summary?.formulaCount || 0} /></td>
                <td className="px-3 py-3.5">{f.ownerId?.name || '—'}</td>
                <td className="px-3 py-3.5">{FREQ_LABELS[f.frequency]}</td>
                <td className="px-3 py-3.5">{formatDate(f.nextDueAt)}</td>
                <td className="px-3 py-3.5"><StatusBadge status={f.status} /></td>
                <td className="px-3 py-3.5 text-[var(--muted)]">{formatDate(f.lastUpdatedAt)}</td>
                <td className="px-5 py-3.5">
                  <Link href={`/files/${f._id}`} className="inline-flex items-center gap-1 font-semibold text-[var(--aubergine-dark)] hover:underline">
                    View <ArrowRight size={14} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showUpload && (
        <UploadModal
          onClose={closeUpload}
          onDone={(result) => {
            setShowUpload(false);
            // Seedha file ke page par: wahan formula scan ka nateeja khud aa jayega
            router.push(`/files/${result.file._id}`);
          }}
        />
      )}
    </AppShell>
  );
}

export default function FilesPage() {
  return (
    <Suspense fallback={null}>
      <FilesView />
    </Suspense>
  );
}
