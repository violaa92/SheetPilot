'use client';

import { useEffect, useRef, useState } from 'react';
import { api, uploadFile } from '@/lib/api';
import { formatSize } from '@/lib/format';

// Apne computer par 25 MB. Vercel par NEXT_PUBLIC_MAX_UPLOAD_MB=4 rakhein.
const MAX_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB) || 25;
const MAX_BYTES = MAX_MB * 1024 * 1024;

const inputClass =
  'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none transition focus:border-[var(--aubergine)] focus:ring-2 focus:ring-[var(--blue)]';

export default function UploadModal({ fileId, fileName, onClose, onDone }) {
  const isVersion = Boolean(fileId);
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('none');
  const [customDays, setCustomDays] = useState('');
  const [recipients, setRecipients] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [note, setNote] = useState('');
  const [users, setUsers] = useState([]);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Owner ki list (sirf owner/manager ko milti hai, baqi ke liye khali rahegi)
  useEffect(() => {
    if (isVersion) return;
    api('/users')
      .then((d) => setUsers(d.users.filter((u) => u.active)))
      .catch(() => {});
  }, [isVersion]);

  function pick(f) {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.xlsx')) return setError('Only .xlsx files are allowed');
    if (f.size > MAX_BYTES) return setError(`File is too large (max ${MAX_MB} MB)`);
    setError('');
    setFile(f);
    if (!name) setName(f.name.replace(/\.xlsx$/i, ''));
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!file) return setError('Please choose an .xlsx file');
    setError('');
    setBusy(true);
    setProgress(0);

    const form = new FormData();
    if (isVersion) {
      form.append('note', note);
    } else {
      form.append('name', name);
      form.append('description', description);
      form.append('frequency', frequency);
      if (frequency === 'custom') form.append('customDays', customDays);
      if (ownerId) form.append('ownerId', ownerId);
      const list = recipients
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((email) => ({ name: '', email }));
      form.append('recipients', JSON.stringify(list));
    }
    form.append('file', file);

    try {
      const result = await uploadFile(isVersion ? `/files/${fileId}/versions` : '/files', form, setProgress);
      onDone(result);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold">{isVersion ? 'Upload new version' : 'Upload Excel file'}</h2>
            {isVersion && <p className="text-sm text-gray-500">{fileName}</p>}
          </div>
          <button onClick={onClose} disabled={busy} className="text-2xl leading-none text-gray-400 hover:text-gray-700">
            ×
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {/* Drag and drop */}
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files[0]);
            }}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${
              dragging ? 'border-[var(--aubergine)] bg-[var(--bg)]' : 'border-gray-300 hover:border-[var(--aubergine)]'
            }`}
          >
            <div className="text-3xl">📄</div>
            {file ? (
              <p className="mt-2 text-sm font-semibold">
                {file.name} <span className="font-normal text-gray-500">({formatSize(file.size)})</span>
              </p>
            ) : (
              <p className="mt-2 text-sm text-gray-500">Drag and drop an .xlsx file here, or click to choose (max {MAX_MB} MB)</p>
            )}
            <input ref={inputRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => pick(e.target.files[0])} />
          </div>

          {isVersion ? (
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Note (optional)</span>
              <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What changed?" />
            </label>
          ) : (
            <>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">File name</span>
                <input required className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Description (optional)</span>
                <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">Update frequency</span>
                  <select className={inputClass} value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                    <option value="none">None</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="custom">Custom (days)</option>
                  </select>
                </label>
                {frequency === 'custom' ? (
                  <label className="block">
                    <span className="text-sm font-medium text-gray-700">Every how many days</span>
                    <input required type="number" min="1" className={inputClass} value={customDays} onChange={(e) => setCustomDays(e.target.value)} />
                  </label>
                ) : (
                  <label className="block">
                    <span className="text-sm font-medium text-gray-700">Owner</span>
                    <select className={inputClass} value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                      <option value="">Me</option>
                      {users.map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {frequency === 'custom' && (
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">Owner</span>
                  <select className={inputClass} value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                    <option value="">Me</option>
                    {users.map((u) => (
                      <option key={u._id} value={u._id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Update recipients (emails, comma separated)</span>
                <input className={inputClass} value={recipients} onChange={(e) => setRecipients(e.target.value)} placeholder="a@company.com, b@company.com" />
              </label>
            </>
          )}

          {busy && (
            <div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
                <div className="h-full rounded-full bg-[var(--aubergine)] transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-1 text-right text-xs text-gray-500">{progress < 100 ? `${progress}%` : 'Scanning formulas...'}</p>
            </div>
          )}

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--red)]">{error}</p>}

          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} disabled={busy} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-lg bg-[var(--aubergine)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--aubergine-hover)] disabled:opacity-60">
              {busy ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
