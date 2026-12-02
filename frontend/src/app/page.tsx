'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Store as StoreIcon, ArrowRight, ShieldCheck, Layers, CreditCard, BarChart3 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { StoreSummary } from '@/lib/types';
import { useAuth } from '@/lib/auth-context';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

export default function HomePage() {
  const { user } = useAuth();
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStores = useCallback(async () => {
    try {
      const result = await apiFetch<StoreSummary[]>('/storefront');
      setStores(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load active storefronts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadStores(); }, [loadStores]);

  const firstStoreSlug = user?.store_memberships?.[0]?.store?.slug;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
              S
            </div>
            <span className="font-semibold text-slate-900">StoreOS</span>
            <span className="hidden sm:inline text-xs text-slate-400 border-l border-slate-200 pl-2.5">
              Multi-Tenant Commerce SaaS
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                {user.is_platform_admin && (
                  <Link
                    href="/platform"
                    className="px-3 py-2 rounded-lg text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                  >
                    Platform Admin
                  </Link>
                )}
                <Link
                  href={firstStoreSlug ? `/admin/${firstStoreSlug}` : '/admin'}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800"
                >
                  Open Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-slate-900 text-white hover:bg-slate-800"
                >
                  Launch Store
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-12 space-y-12">
        {/* Hero */}
        <section className="rounded-3xl bg-slate-900 text-white p-8 sm:p-12 shadow-sm">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
              Multi-Tenant SaaS • Laravel + Next.js + Midtrans Sandbox
            </span>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
              Launch and scale independent online stores in one unified commerce platform.
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Every merchant gets an isolated store admin, SKU & inventory tracking, order
              fulfillment, customer CRM, real-time analytics, and a live customer storefront at{' '}
              <code className="text-white font-mono text-xs bg-white/10 px-1.5 py-0.5 rounded">
                /store/&#123;slug&#125;
              </code>
              .
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-white text-slate-900 px-5 py-2.5 text-sm font-semibold hover:bg-slate-100"
              >
                <span>Create Your Store</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 text-white px-5 py-2.5 text-sm font-medium hover:bg-white/10"
              >
                <span>Merchant / Admin Sign In</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10 pt-8 border-t border-white/10 text-xs text-slate-300">
            <div className="flex items-start gap-2.5">
              <Layers className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Tenant Isolation</p>
                <p className="mt-0.5">Strict store-scoped queries, policies & middleware.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Granular RBAC</p>
                <p className="mt-0.5">Platform Admin, Store Owner, Scoped Staff, Customer.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CreditCard className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Midtrans Verified</p>
                <p className="mt-0.5">Server-side Snap & SHA-512 webhook verification.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <BarChart3 className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Store Analytics</p>
                <p className="mt-0.5">Revenue charts, top SKUs, & atomic stock logs.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Active Storefronts Directory */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Active Storefronts</h2>
              <p className="text-xs text-slate-500">
                Browse live multi-tenant stores hosted on StoreOS.
              </p>
            </div>
          </div>

          {error && <ErrorBanner message={error} onRetry={() => void loadStores()} />}
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : error ? null : stores.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200">
              <EmptyState title="No active storefronts yet" description="This directory will show stores as soon as merchants launch them." />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {stores.map((store) => (
                <Link
                  key={store.id}
                  href={`/store/${store.slug}`}
                  className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 hover:shadow-sm transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center group-hover:bg-slate-900 group-hover:text-white transition-colors">
                        <StoreIcon className="h-5 w-5" />
                      </div>
                      <Badge status="active">{store.products_count ?? 0} products</Badge>
                    </div>
                    <h3 className="mt-4 font-semibold text-slate-900">{store.name}</h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {store.description || 'Online storefront powered by StoreOS.'}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-slate-700">
                    <span className="font-mono text-slate-400">/store/{store.slug}</span>
                    <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      Visit Store <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
