'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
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

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      if (user.is_platform_admin) {
        await logout();
        setError('Akun ini tidak memiliki akses masuk sebagai pemilik atau staf toko.');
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
      setError(err instanceof Error ? err.message : 'Tidak dapat masuk. Periksa email dan kata sandi Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f8f5] px-4 py-6 text-[#17324d] sm:px-6 sm:py-10">
      <div className="mx-auto grid min-h-[min(760px,calc(100vh-3rem))] max-w-5xl overflow-hidden border border-[#dce3e4] bg-white lg:grid-cols-[0.9fr_1.1fr]">
        <section className="flex flex-col justify-between bg-[#17324d] p-6 text-white sm:p-9 lg:p-10">
          <div>
            <Link href="/" className="inline-flex min-h-11 items-center gap-2.5" aria-label="Kembali ke halaman Shopily">
              <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white text-sm font-bold text-[#17324d]">S</span>
              <span className="text-lg font-semibold tracking-tight">Shopily</span>
            </Link>
            <h1 className="mt-12 max-w-md text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Masuk untuk mengelola toko Anda.</h1>
            <p className="mt-4 max-w-md text-base leading-7 text-white/75">Perbarui produk, periksa pesanan, dan lihat informasi pelanggan dari dasbor toko.</p>
          </div>
          <div className="mt-10 border-t border-white/20 pt-5">
            <p className="text-sm font-semibold">Untuk pemilik dan staf toko</p>
            <p className="mt-1 text-sm leading-6 text-white/70">Akun pengelola platform memakai akses terpisah.</p>
          </div>
        </section>

        <section className="flex flex-col justify-center p-5 sm:p-9 lg:p-12">
          <div className="mb-7">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#536874] hover:text-[#17324d]">
              <ArrowLeft className="h-4 w-4" /> Beranda
            </Link>
            <h2 className="mt-5 text-2xl font-semibold tracking-tight text-[#17324d]">Masuk ke akun toko</h2>
            <p className="mt-2 text-base leading-6 text-[#66727b]">Gunakan email yang terdaftar pada toko Anda.</p>
          </div>

          {error && <div className="mb-5"><ErrorBanner message={error} /></div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="merchant-email" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Alamat email</label>
              <input
                id="merchant-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@tokosaya.id"
                className="min-h-12 w-full rounded-lg border border-[#cbd6d8] bg-white px-3 text-base text-[#17324d] placeholder:text-[#8b969d] focus-visible:outline-none"
              />
            </div>
            <div>
              <label htmlFor="merchant-password" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Kata sandi</label>
              <input
                id="merchant-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan kata sandi"
                className="min-h-12 w-full rounded-lg border border-[#cbd6d8] bg-white px-3 text-base text-[#17324d] placeholder:text-[#8b969d] focus-visible:outline-none"
              />
            </div>
            <Button type="submit" loading={submitting} className="min-h-12 w-full text-base">
              Masuk <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-6 border-t border-[#e5eaea] pt-5">
            <p className="text-sm font-semibold text-[#17324d]">Belum punya toko?</p>
            <Link href="/register" className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#256d85] hover:underline">
              Buat akun toko <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 flex items-start gap-2 border-t border-[#e5eaea] pt-4 text-sm leading-6 text-[#66727b]">
            <Check className="mt-1 h-4 w-4 shrink-0 text-[#256d85]" />
            <p>Masuk di halaman ini hanya untuk pemilik dan staf toko.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
