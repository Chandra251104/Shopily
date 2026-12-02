'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, CreditCard, Store as StoreIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorBanner } from '@/components/ui/States';
import { useToast } from '@/lib/toast-context';
import { useAuth } from '@/lib/auth-context';
import { apiFetch } from '@/lib/api';

const plans = [
  {
    id: 'starter' as const,
    name: 'Starter',
    description: 'Paket untuk mulai membangun katalog dan tim toko Anda.',
    products: 250,
    staff: 1,
    features: ['Hingga 250 produk terdaftar', '1 staf tambahan', 'Dasbor dan laporan toko'],
  },
  {
    id: 'growth' as const,
    name: 'Growth',
    description: 'Ruang lebih luas untuk katalog dan tim yang terus berkembang.',
    products: 2000,
    staff: 5,
    features: ['Hingga 2.000 produk terdaftar', '5 staf tambahan', 'Dasbor dan laporan toko'],
  },
];

export default function PricingPage() {
  const { user, loading: authLoading, refreshMe } = useAuth();
  const { notify } = useToast();
  const ownerStores = user?.store_memberships?.filter((membership) => membership.role === 'owner') ?? [];
  const [selectedSlug, setSelectedSlug] = useState('');
  const [savingPlan, setSavingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeSlug = selectedSlug || ownerStores[0]?.store.slug || '';
  const activeStore = ownerStores.find((membership) => membership.store.slug === activeSlug)?.store;

  const choosePlan = async (plan: 'starter' | 'growth') => {
    if (!activeSlug) return;
    setSavingPlan(plan);
    setError(null);
    try {
      await apiFetch(`/stores/${activeSlug}`, {
        method: 'PUT',
        body: JSON.stringify({ plan }),
      });
      await refreshMe();
      notify(`Paket ${plan === 'growth' ? 'Growth' : 'Starter'} diaktifkan melalui simulasi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Paket belum dapat diperbarui.');
    } finally {
      setSavingPlan(null);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Shopily
        </Link>

        <header className="mx-auto mt-8 max-w-2xl text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
            <CreditCard className="h-5 w-5" />
          </div>
          <p className="mt-4 text-sm font-semibold text-indigo-700">Paket Shopily</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Pilih ruang yang sesuai untuk toko Anda</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">Pilih paket berdasarkan jumlah produk dan staf yang Anda butuhkan. Aktivasi saat ini berupa simulasi dan tidak memproses pembayaran.</p>
        </header>

        {ownerStores.length > 1 && (
          <div className="mx-auto mt-8 max-w-sm">
            <label htmlFor="pricing-store" className="mb-1.5 block text-xs font-medium text-slate-700">Pilih toko</label>
            <select id="pricing-store" value={activeSlug} onChange={(event) => setSelectedSlug(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800">
              {ownerStores.map((membership) => <option key={membership.store.slug} value={membership.store.slug}>{membership.store.name}</option>)}
            </select>
          </div>
        )}

        {error && <div className="mx-auto mt-6 max-w-3xl"><ErrorBanner message={error} /></div>}

        <section className="mt-8 grid gap-5 md:grid-cols-2" aria-label="Pilihan paket">
          {plans.map((plan) => {
            const isCurrent = activeStore?.plan === plan.id;
            return (
              <Card key={plan.id} className={`flex flex-col p-6 sm:p-8 ${plan.id === 'growth' ? 'border-indigo-300 ring-1 ring-indigo-100' : ''}`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">{plan.name}</h2>
                    <p className="mt-2 min-h-10 text-sm leading-5 text-slate-600">{plan.description}</p>
                  </div>
                  {plan.id === 'growth' && <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">Kapasitas lebih besar</span>}
                </div>

                <div className="mt-6 rounded-xl bg-slate-50 p-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-semibold tabular-nums text-slate-900">{plan.products.toLocaleString('id-ID')}</span>
                    <span className="text-sm text-slate-500">produk</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{plan.staff} staf tambahan</p>
                </div>

                <ul className="mt-6 flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{feature}
                    </li>
                  ))}
                </ul>

                {activeStore ? (
                  <Button className="mt-8 w-full" variant={isCurrent ? 'secondary' : 'primary'} loading={savingPlan === plan.id} disabled={isCurrent || savingPlan !== null} onClick={() => void choosePlan(plan.id)}>
                    {isCurrent ? 'Paket aktif' : `Gunakan paket ${plan.name}`}
                  </Button>
                ) : user && !authLoading ? (
                  <p className="mt-8 rounded-lg bg-amber-50 p-3 text-center text-xs text-amber-800">Paket hanya dapat diatur oleh pemilik toko.</p>
                ) : (
                  <Link href="/register" className="mt-8">
                    <Button className="w-full">Buat toko dengan {plan.name}</Button>
                  </Link>
                )}
              </Card>
            );
          })}
        </section>

        {!user && !authLoading && <p className="mt-6 text-center text-sm text-slate-500">Sudah punya toko? <Link href="/login" className="font-semibold text-slate-900 hover:underline">Masuk</Link> untuk memilih paket.</p>}
        {activeStore && <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500"><StoreIcon className="h-3.5 w-3.5" />Paket untuk toko {activeStore.name}. Perubahan paket menggunakan pembayaran dummy.</p>}
      </div>
    </main>
  );
}
