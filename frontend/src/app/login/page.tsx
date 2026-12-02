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
  const { login, logout } = useAuth();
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
      if (user.is_platform_admin) {
        await logout();
        setError('Akun admin platform menggunakan halaman masuk khusus.');
        return;
      }
      notify(`Selamat datang kembali, ${user.name}!`);

      const redirect = new URLSearchParams(window.location.search).get('redirect');
      if (redirect?.startsWith('/') && !redirect.startsWith('//')) {
        router.push(redirect);
        return;
      }

      if (user.store_memberships && user.store_memberships.length > 0) {
        router.push(`/admin/${user.store_memberships[0].store.slug}`);
      } else {
        router.push('/admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat masuk.');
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
            <span className="font-semibold text-slate-900">Shopily</span>
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Masuk ke akun toko</h1>
          <p className="text-xs text-slate-500 mt-1">
            Kelola toko online Anda melalui dasbor Shopily.
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alamat email</label>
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Kata sandi</label>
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
            Masuk
          </Button>
        </form>

        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-[11px] text-slate-600 space-y-1">
          <p className="font-semibold text-slate-700">Akun demo (kata sandi: Password123!)</p>
          <p>Pemilik toko (TechNova): <span className="font-mono">merchant@technova.local</span></p>
          <p>Pemilik toko (Kopi): <span className="font-mono">owner@kopinusantara.local</span></p>
          <p>Staf toko (TechNova): <span className="font-mono">staff@technova.local</span></p>
          <p>Pelanggan: <span className="font-mono">customer@shopily.local</span></p>
        </div>

        <p className="text-center text-xs text-slate-500">
          Belum punya toko?{' '}
          <Link href="/register" className="font-semibold text-slate-900 hover:underline">
            Daftar dan buat toko
          </Link>
        </p>
        <p className="text-center text-xs text-slate-500">
          Admin platform?{' '}
          <Link href="/platform/login" className="font-semibold text-slate-900 hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
