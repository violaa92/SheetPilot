'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import UploadModal from '@/components/UploadModal';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { FREQ_LABELS, formatDate } from '@/lib/format';

export default function FilesPage() {
  const { user } = useAuth();
  const [files, setFiles] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showUpload, setShowUpload] = useState(false);

  const canCreate = user && ['owner', 'manager'].includes(user.role);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);
      const d = await api(`/files?${params.toString()}`);
      setFiles(d.files);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  // Search karte waqt thora ruk kar (300ms) request bhejo
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <AppShell title="Files">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Search files..."
          className="w-full max-w-xs rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--aubergine)] focus:ring-2 focus:ring-[var(--blue)]"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--aubergine)]"
        >
          <option value="">All statuses</option>
          <option value="ok">OK</option>
          <option value="due_soon">Due soon</option>
          <option value="overdue">Overdue</option>
          <option value="stale">Stale</option>
        </select>
        <div className="flex-1" />
        {canCreate && (
          <button
            onClick={() => setShowUpload(true)}
            className="rounded-lg bg-[var(--aubergine)] px-4 py-2 text-sm font-semibold text-white shadow hover:bg-[var(--aubergine-hover)]"
          >
            ⬆ Upload file
          </button>
        )}
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--red)]">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-black/5 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--bg)] text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Frequency</th>
              <th className="px-4 py-3">Next due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Last updated</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && files.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                  <div className="text-3xl">📂</div>
                  <p className="mt-2">No files yet.{canCreate ? ' Click "Upload file" to add one.' : ''}</p>
                </td>
              </tr>
            )}
            {files.map((f) => (
              <tr key={f._id} className="border-t border-gray-100 transition hover:bg-[var(--bg)]">
                <td className="px-4 py-3 font-semibold">
                  <Link href={`/files/${f._id}`} className="text-[var(--active)] hover:underline">
                    📄 {f.name}
                  </Link>
                </td>
                <td className="px-4 py-3">{f.ownerId?.name || '—'}</td>
                <td className="px-4 py-3">{FREQ_LABELS[f.frequency]}</td>
                <td className="px-4 py-3">{formatDate(f.nextDueAt)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={f.status} />
                </td>
                <td className="px-4 py-3">{formatDate(f.lastUpdatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onDone={() => {
            setShowUpload(false);
            load();
          }}
        />
      )}
    </AppShell>
  );
}