'use client';

import { useState } from 'react';
import { Building2, Save, ShieldCheck, User } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Panel } from '@/components/Panel';
import { useAuth } from '@/context/AuthContext';

export default function SettingsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState(true);
  const [saved, setSaved] = useState(false);

  function save(e) {
    e.preventDefault();
    localStorage.setItem('sheetpilot_notifications', String(notifications));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <AppShell title="Settings">
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Panel className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck size={19} className="text-[var(--aubergine)]" /> Workspace preferences</h2>
          <form onSubmit={save} className="mt-5 space-y-5">
            <label className="flex items-center justify-between gap-4 rounded-xl border border-[var(--hair)] p-4">
              <span>
                <span className="block text-sm font-bold">Workbook alerts</span>
                <span className="mt-1 block text-xs text-[var(--muted)]">Show due, overdue, stale, and analysis alerts in the workspace.</span>
              </span>
              <input type="checkbox" checked={notifications} onChange={(e) => setNotifications(e.target.checked)} className="h-5 w-5 accent-[var(--aubergine)]" />
            </label>
            <button className="g-teal inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"><Save size={16} /> Save preferences</button>
            {saved && <span className="ml-3 text-sm font-semibold text-[var(--green)]">Saved</span>}
          </form>
        </Panel>
        <div className="space-y-6">
          <Panel className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold"><User size={19} className="text-[var(--aubergine)]" /> Profile</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div><dt className="text-xs text-[var(--muted)]">Name</dt><dd className="mt-1 font-bold">{user?.name || 'User'}</dd></div>
              <div><dt className="text-xs text-[var(--muted)]">Email</dt><dd className="mt-1 font-bold">{user?.email || '—'}</dd></div>
              <div><dt className="text-xs text-[var(--muted)]">Role</dt><dd className="mt-1 capitalize font-bold">{user?.role || 'member'}</dd></div>
            </dl>
          </Panel>
          <Panel className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Building2 size={19} className="text-[var(--aubergine)]" /> Workspace</h2>
            <p className="mt-3 text-sm text-[var(--muted)]">Organization access and workbook visibility are controlled by your account role.</p>
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}
