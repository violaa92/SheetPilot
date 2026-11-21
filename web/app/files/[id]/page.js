'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import UploadModal from '@/components/UploadModal';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { FREQ_LABELS, formatDate, formatSize } from '@/lib/format';

function Info({ label, children }) {
  return (
    <div className="rounded-xl border border-black/5 bg-white p-4 shadow-sm">
      <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 font-semibold">{children}</div>
    </div>
  );
}

export default function FileDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [file, setFile] = useState(null);
  const [versions, setVersions] = useState([]);
  const [error, setError] = useState('');
  const [showUpload, setShowUpload] = useState(false);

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

  return (
    <AppShell title={file ? file.name : 'File'}>
      <Link href="/files" className="mb-4 inline-block text-sm text-[var(--active)] hover:underline">
        ← Back to files
      </Link>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--red)]">{error}</p>}
      {!file && !error && <p className="text-gray-500">Loading...</p>}

      {file && (
        <>
          {file.description && <p className="mb-4 text-gray-600">{file.description}</p>}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Info label="Status">
              <StatusBadge status={file.status} />
            </Info>
            <Info label="Owner">{file.ownerId?.name || '—'}</Info>
            <Info label="Frequency">
              {FREQ_LABELS[file.frequency]}
              {file.frequency === 'custom' && ` (${file.customDays} days)`}
            </Info>
            <Info label="Next due">{formatDate(file.nextDueAt)}</Info>
          </div>

          {file.recipients.length > 0 && (
            <p className="mt-4 text-sm text-gray-600">
              <span className="font-semibold">Update recipients:</span> {file.recipients.map((r) => r.email).join(', ')}
            </p>
          )}

          <div className="mb-3 mt-8 flex items-center justify-between">
            <h2 className="text-lg font-bold">Versions</h2>
            <div className="flex gap-2">
              <button
                onClick={() => setShowUpload(true)}
                className="rounded-lg bg-[var(--aubergine)] px-4 py-2 text-sm font-semibold text-white shadow hover:bg-[var(--aubergine-hover)]"
              >
                ⬆ Upload new version
              </button>
              {canManage && (
                <button onClick={onDelete} className="rounded-lg bg-[var(--red)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
                  Delete
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-black/5 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg)] text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">File name</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Uploaded by</th>
                  <th className="px-4 py-3">Uploaded at</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3">Hash</th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v._id} className="border-t border-gray-100">
                    <td className="px-4 py-3 font-semibold">
                      v{v.versionNo}
                      {file.currentVersionId?._id === v._id && (
                        <span className="ml-2 rounded-full bg-[var(--aubergine)] px-2 py-0.5 text-xs text-white">current</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{v.originalName}</td>
                    <td className="px-4 py-3">{formatSize(v.sizeBytes)}</td>
                    <td className="px-4 py-3">{v.uploadedBy?.name || '—'}</td>
                    <td className="px-4 py-3">{formatDate(v.uploadedAt)}</td>
                    <td className="px-4 py-3">{v.note || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{v.hash.slice(0, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {showUpload && (
            <UploadModal
              fileId={file._id}
              fileName={file.name}
              onClose={() => setShowUpload(false)}
              onDone={() => {
                setShowUpload(false);
                load();
              }}
            />
          )}
        </>
      )}
    </AppShell>
  );
}