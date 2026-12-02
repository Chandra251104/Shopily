'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight, ClipboardList } from 'lucide-react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { apiFetch } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { useAuth } from '@/lib/auth-context';
import { Order, Paginated, StoreSummary } from '@/lib/types';

export default function CustomerOrdersPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [currency, setCurrency] = useState('IDR');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pick<Paginated<Order>, 'current_page' | 'last_page' | 'per_page' | 'total'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [result, storefront] = await Promise.all([
        apiFetch<Paginated<Order>>(`/storefront/${slug}/my-orders?page=${page}`),
        apiFetch<{ store: StoreSummary }>(`/storefront/${slug}`),
      ]);
      setOrders(result.data);
      setError(null);
      setCurrency(storefront.store.currency || 'IDR');
      setPagination({ current_page: result.current_page, last_page: result.last_page, per_page: result.per_page, total: result.total });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your orders.');
    } finally {
      setLoading(false);
    }
  }, [slug, page, user]);

  useEffect(() => { if (user) void load(); }, [load, user]);

  return <div className="min-h-screen flex flex-col bg-slate-50">
    <StorefrontHeader storeSlug={slug} storeName={slug} />
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div><p className="text-xs font-medium uppercase tracking-[0.16em] text-indigo-600">Account</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Your orders</h1><p className="mt-1 text-sm text-slate-500">View payment and fulfillment updates for orders placed with this store.</p></div>
      {authLoading ? <LoadingSkeleton rows={4} /> : !user ? <Card><EmptyState icon={<ClipboardList className="h-6 w-6" />} title="Sign in to view your orders" description="Orders placed with this email will appear here after you sign in." action={<Link href={`/login?redirect=${encodeURIComponent(`/store/${slug}/orders`)}`}><Button>Sign in</Button></Link>} /></Card> : <>
        {error && <ErrorBanner message={error} onRetry={() => void load()} />}
        <Card>
          {loading ? <div className="p-5"><LoadingSkeleton rows={4} /></div> : error ? null : orders.length === 0 ? <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No orders yet" description="Once you complete checkout, your order and payment status will be listed here." action={<Link href={`/store/${slug}`}><Button variant="secondary">Browse store</Button></Link>} /> : <div className="divide-y divide-slate-100">
            {orders.map((order) => <div key={order.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0"><p className="font-mono text-sm font-semibold text-slate-900">{order.order_number}</p><p className="mt-1 text-xs text-slate-500">Placed {formatDateTime(order.created_at)} · {order.items?.length ?? 0} items</p><div className="mt-2 flex flex-wrap gap-2"><Badge status={order.status}>{order.status.replaceAll('_', ' ')}</Badge><Badge status={order.payment_status}>{order.payment_status}</Badge></div></div>
              <div className="flex items-center justify-between gap-4 sm:justify-end"><span className="font-semibold tabular-nums text-slate-900">{formatCurrency(order.grand_total, currency)}</span><Link href={`/store/${slug}/orders/${order.order_number}`}><Button size="sm" variant="secondary">Track <ArrowRight className="h-3.5 w-3.5" /></Button></Link></div>
            </div>)}
          </div>}
          {pagination && !loading && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
        </Card>
      </>}
    </main>
  </div>;
}
