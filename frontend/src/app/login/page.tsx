'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/States';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { notify } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      notify(`Welcome back, ${user.name}!`);

      const redirect = new URLSearchParams(window.location.search).get('redirect');
      if (redirect?.startsWith('/') && !redirect.startsWith('//')) {
        router.push(redirect);
        return;
      }

      if (user.is_platform_admin) {
        router.push('/platform');
      } else if (user.store_memberships && user.store_memberships.length > 0) {
        router.push(`/admin/${user.store_memberships[0].store.slug}`);
      } else {
        router.push('/admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
        <div>
          <Link href="/" className="inline-flex items-center gap-2 mb-4">
            <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
              S
            </div>
            <span className="font-semibold text-slate-900">StoreOS</span>
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Sign in to your account</h1>
          <p className="text-xs text-slate-500 mt-1">
            Access your store dashboard or Platform Admin workspace.
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="merchant@technova.local"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
          <Button type="submit" loading={submitting} className="w-full">
            Sign In
          </Button>
        </form>

        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-[11px] text-slate-600 space-y-1">
          <p className="font-semibold text-slate-700">Seeded Demo Accounts (Password: Password123!)</p>
          <p>Platform Admin: <span className="font-mono">admin@storeos.local</span></p>
          <p>Store Owner (TechNova): <span className="font-mono">merchant@technova.local</span></p>
          <p>Store Owner (Kopi): <span className="font-mono">owner@kopinusantara.local</span></p>
          <p>Store Staff (TechNova): <span className="font-mono">staff@technova.local</span></p>
          <p>Customer: <span className="font-mono">customer@storeos.local</span></p>
        </div>

        <p className="text-center text-xs text-slate-500">
          Don&apos;t have a store yet?{' '}
          <Link href="/register" className="font-semibold text-slate-900 hover:underline">
            Create account & store
          </Link>
        </p>
      </div>
    </div>
  );
}
