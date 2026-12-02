'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, CreditCard, Store as StoreIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/States';
import { useToast } from '@/lib/toast-context';
import { useAuth } from '@/lib/auth-context';
import { apiFetch } from '@/lib/api';
import { subscriptionPlans, SubscriptionPlanId } from '@/lib/plans';

export default function PricingPage() {
  const { user, loading: authLoading, refreshMe } = useAuth();
  const { notify } = useToast();
  const ownerStores = user?.store_memberships?.filter((membership) => membership.role === 'owner') ?? [];
  const [selectedSlug, setSelectedSlug] = useState('');
  const [savingPlan, setSavingPlan] = useState<SubscriptionPlanId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeSlug = selectedSlug || ownerStores[0]?.store.slug || '';
  const activeStore = ownerStores.find((membership) => membership.store.slug === activeSlug)?.store;

  const choosePlan = async (plan: SubscriptionPlanId) => {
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
    <main className="min-h-screen bg-[#f7f8f5] px-4 py-6 text-[#17324d] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#536874] hover:text-[#17324d]">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Shopily
        </Link>

        <header className="mt-8 max-w-2xl">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#256d85]"><CreditCard className="h-4 w-4" />Paket toko</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-[#17324d] sm:text-4xl">Pilih kapasitas yang sesuai untuk toko Anda.</h1>
          <p className="mt-4 text-base leading-7 text-[#536874]">Batas produk dan staf mengikuti paket. Aktivasi paket masih berupa simulasi; pembayaran langganan belum tersedia.</p>
        </header>

        {ownerStores.length > 1 && (
          <div className="mt-7 max-w-sm">
            <label htmlFor="pricing-store" className="mb-1.5 block text-sm font-medium text-[#445b6c]">Pilih toko</label>
            <select id="pricing-store" value={activeSlug} onChange={(event) => setSelectedSlug(event.target.value)} className="min-h-11 w-full rounded-lg border border-[#cbd6d8] bg-white px-3 text-base text-[#17324d] focus-visible:outline-none">
              {ownerStores.map((membership) => <option key={membership.store.slug} value={membership.store.slug}>{membership.store.name}</option>)}
            </select>
          </div>
        )}

        {error && <div className="mt-6 max-w-3xl"><ErrorBanner message={error} /></div>}

        <section className="mt-8 grid gap-4 md:grid-cols-2 md:gap-5" aria-label="Paket langganan toko">
          {subscriptionPlans.map((plan) => {
            const isCurrent = activeStore?.plan === plan.id;
            return (
              <article key={plan.id} className={`flex min-w-0 flex-col border bg-white p-5 sm:p-7 ${plan.id === 'growth' ? 'border-[#9bbec2]' : 'border-[#dce3e4]'}`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-[#17324d]">{plan.name}</h2>
                    <p className="mt-2 text-base leading-6 text-[#66727b]">{plan.description}</p>
                  </div>
                  {plan.id === 'growth' && <span className="shrink-0 rounded-full bg-[#e8f0ed] px-2.5 py-1 text-xs font-semibold text-[#256d85]">Kapasitas lebih besar</span>}
                </div>

                <div className="mt-5 border-y border-[#e5eaea] py-4">
                  <p className="text-sm text-[#66727b]">Biaya langganan</p>
                  <p className="mt-1 text-lg font-semibold text-[#17324d]">{plan.priceNote}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-3xl font-semibold tabular-nums text-[#17324d]">{plan.products.toLocaleString('id-ID')}</span>
                  <span className="text-base text-[#66727b]">produk</span>
                  <span className="ml-auto text-sm font-medium text-[#445b6c]">{plan.staff} staf tambahan</span>
                </div>

                <ul className="mt-5 flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-base leading-6 text-[#445b6c]">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-[#256d85]" />{feature}
                    </li>
                  ))}
                </ul>

                {activeStore ? (
                  <Button className="mt-7 w-full" variant={isCurrent ? 'secondary' : 'primary'} loading={savingPlan === plan.id} disabled={isCurrent || savingPlan !== null} onClick={() => void choosePlan(plan.id)}>
                    {isCurrent ? 'Paket aktif' : `Gunakan paket ${plan.name}`}
                  </Button>
                ) : user && !authLoading ? (
                  <p className="mt-7 border-t border-[#e5eaea] pt-4 text-sm text-[#66727b]">Paket hanya dapat diatur oleh pemilik toko.</p>
                ) : (
                  <Link href="/register" className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#256d85] px-4 text-base font-semibold text-white hover:bg-[#1d596e]">
                    Buat toko dengan {plan.name} <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </article>
            );
          })}
        </section>

        {!user && !authLoading && <p className="mt-6 text-base text-[#66727b]">Sudah punya toko? <Link href="/login" className="font-semibold text-[#256d85] hover:underline">Masuk</Link> untuk memilih paket.</p>}
        {activeStore && <p className="mt-6 flex items-start gap-2 text-sm text-[#66727b]"><StoreIcon className="mt-0.5 h-4 w-4 shrink-0" />Paket untuk toko {activeStore.name}. Perubahan paket menggunakan simulasi.</p>}
      </div>
    </main>
  );
}
