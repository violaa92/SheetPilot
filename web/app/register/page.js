'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthShell, { Field } from '@/components/AuthShell';

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
  const router = useRouter();
  const [orgName, setOrgName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard');
  }, [loading, user, router]);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setBusy(true);
    try {
      await register(orgName, name, email, password);
      router.push('/dashboard');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Create your workspace" subtitle="You will be the owner of this organization">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Organization name" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="e.g. Acme Finance" />
        <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Field label="Password (min 8 characters)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--red)]">{error}</p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-[var(--aubergine)] py-2.5 font-semibold text-white hover:bg-[var(--aubergine-hover)] disabled:opacity-60"
        >
          {busy ? 'Creating...' : 'Create workspace'}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-gray-500">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-[var(--aubergine)] hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}