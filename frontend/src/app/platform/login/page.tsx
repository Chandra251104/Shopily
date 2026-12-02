'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/States';

export default function PlatformLoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, login, logout } = useAuth();
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user?.is_platform_admin) router.replace('/platform');
  }, [authLoading, router, user]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const authenticatedUser = await login(email, password);
      if (!authenticatedUser.is_platform_admin) {
        await logout();
        setError('Akun ini tidak memiliki akses administrator platform.');
        return;
      }
      notify(`Selamat datang, ${authenticatedUser.name}!`);
      router.replace('/platform');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat masuk.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <Link href="/" className="mb-6 inline-flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="font-semibold text-slate-900">Shopily</span>
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">Masuk sebagai admin platform</h1>
        <p className="mt-1 text-sm text-slate-500">Halaman khusus pengelola platform Shopily.</p>

        <div className="mt-5 space-y-4">
          {error && <ErrorBanner message={error} />}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="platform-email" className="mb-1 block text-sm font-medium text-slate-700">Alamat email</label>
              <input
                id="platform-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label htmlFor="platform-password" className="mb-1 block text-sm font-medium text-slate-700">Kata sandi</label>
              <input
                id="platform-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <Button type="submit" loading={submitting || authLoading} className="w-full">
              Masuk ke Platform
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          Pengelola toko?{' '}
          <Link href="/login" className="font-semibold text-slate-900 hover:underline">Masuk ke akun toko</Link>
        </p>
      </section>
    </main>
  );
}
