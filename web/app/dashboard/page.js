'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function DashboardPage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  // Login nahi hai to /login par bhejo
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">Loading...</div>;
  }

  return (
    <div className="min-h-screen">
      <header className="flex h-14 items-center justify-between bg-[var(--aubergine)] px-6 text-white">
        <span className="font-bold">📊 SheetPilot</span>
        <div className="flex items-center gap-4 text-sm">
          <span>
            {user.name} <span className="rounded bg-white/20 px-2 py-0.5 text-xs">{user.role}</span>
          </span>
          <button onClick={logout} className="rounded-md bg-white/15 px-3 py-1.5 hover:bg-white/25">
            Log out
          </button>
        </div>
      </header>
      <main className="p-8">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-2 text-gray-600">Welcome, {user.name}. You are logged in.</p>
      </main>
    </div>
  );
}