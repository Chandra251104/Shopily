'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Store as StoreIcon } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/States';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const { notify } = useToast();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    store_name: '',
    password: '',
    password_confirmation: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result = await register({
        ...form,
        store_name: form.store_name.trim() || undefined,
      });

      const redirect = new URLSearchParams(window.location.search).get('redirect');
      if (redirect?.startsWith('/') && !redirect.startsWith('//')) {
        notify('Akun berhasil dibuat.');
        router.push(redirect);
        return;
      }

      if (result.created_store) {
        notify('Akun dan toko berhasil dibuat.');
        router.push(`/admin/${result.created_store.slug}`);
      } else {
        notify('Akun berhasil dibuat.');
        router.push('/admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran belum berhasil. Periksa kembali data Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f8f5] px-4 py-6 text-[#17324d] sm:px-6 sm:py-10">
      <div className="mx-auto grid max-w-5xl overflow-hidden border border-[#dce3e4] bg-white lg:grid-cols-[0.82fr_1.18fr]">
        <section className="flex flex-col justify-between bg-[#17324d] p-6 text-white sm:p-9 lg:p-10">
          <div>
            <Link href="/" className="inline-flex min-h-11 items-center gap-2.5" aria-label="Kembali ke halaman Shopily">
              <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white text-sm font-bold text-[#17324d]">S</span>
              <span className="text-lg font-semibold tracking-tight">Shopily</span>
            </Link>
            <h1 className="mt-10 max-w-md text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Buat toko dan masukkan produk pertama Anda.</h1>
            <p className="mt-4 max-w-md text-base leading-7 text-white/75">Siapkan informasi toko, lalu kelola katalog dan pesanan lewat satu dasbor.</p>
          </div>
          <div className="mt-8 flex items-start gap-3 border-t border-white/20 pt-5">
            <StoreIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#e7b44a]" />
            <p className="text-sm leading-6 text-white/75">Nama toko dapat disesuaikan setelah pendaftaran.</p>
          </div>
        </section>

        <section className="p-5 sm:p-9 lg:p-10">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#536874] hover:text-[#17324d]">
            <ArrowLeft className="h-4 w-4" /> Beranda
          </Link>
          <h2 className="mt-5 text-2xl font-semibold tracking-tight text-[#17324d]">Buat akun pemilik toko</h2>
          <p className="mt-2 text-base leading-6 text-[#66727b]">Isi informasi kontak dan toko untuk memulai.</p>

          {error && <div className="mt-5"><ErrorBanner message={error} /></div>}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="owner-name" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Nama lengkap</label>
              <input id="owner-name" required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="min-h-12 w-full rounded-lg border border-[#cbd6d8] px-3 text-base focus-visible:outline-none" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="owner-email" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Alamat email</label>
                <input id="owner-email" type="email" required autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="min-h-12 w-full rounded-lg border border-[#cbd6d8] px-3 text-base focus-visible:outline-none" />
              </div>
              <div>
                <label htmlFor="owner-phone" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Nomor telepon <span className="font-normal text-[#7c898e]">(opsional)</span></label>
                <input id="owner-phone" type="tel" autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="min-h-12 w-full rounded-lg border border-[#cbd6d8] px-3 text-base focus-visible:outline-none" />
              </div>
            </div>
            <div>
              <label htmlFor="store-name" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Nama toko <span className="font-normal text-[#7c898e]">(opsional)</span></label>
              <input id="store-name" value={form.store_name} onChange={(event) => setForm({ ...form, store_name: event.target.value })} placeholder="Contoh: Pagi Studio" className="min-h-12 w-full rounded-lg border border-[#cbd6d8] px-3 text-base focus-visible:outline-none" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="owner-password" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Kata sandi</label>
                <input id="owner-password" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="min-h-12 w-full rounded-lg border border-[#cbd6d8] px-3 text-base focus-visible:outline-none" />
              </div>
              <div>
                <label htmlFor="owner-password-confirm" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Ulangi kata sandi</label>
                <input id="owner-password-confirm" type="password" required minLength={8} autoComplete="new-password" value={form.password_confirmation} onChange={(event) => setForm({ ...form, password_confirmation: event.target.value })} className="min-h-12 w-full rounded-lg border border-[#cbd6d8] px-3 text-base focus-visible:outline-none" />
              </div>
            </div>
            <Button type="submit" loading={submitting} className="min-h-12 w-full text-base">
              Buat akun dan toko <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-5 text-base text-[#66727b]">Sudah punya akun? <Link href="/login" className="font-semibold text-[#256d85] hover:underline">Masuk</Link></p>
        </section>
      </div>
    </main>
  );
}
