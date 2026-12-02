'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { Customer, Paginated } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { useStoreCurrency } from '@/lib/auth-context';

interface CustomerDetailResponse {
  customer: Customer;
  activity_logs: { id: number; action: string; created_at: string; metadata?: Record<string, unknown> | null }[];
}

export default function CustomersPage() {
  const { slug } = useParams<{ slug: string }>();
  const currency = useStoreCurrency(slug);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetailResponse | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pick<Paginated<Customer>, 'current_page' | 'last_page' | 'per_page' | 'total'> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<Paginated<Customer>>(
        `/stores/${slug}/customers?q=${encodeURIComponent(search)}&page=${page}`
      );
      setError(null);
      setCustomers(res.data);
      setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customers.');
    } finally {
      setLoading(false);
    }
  }, [slug, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id: number) => {
    setDetailLoading(true);
    try {
      const res = await apiFetch<CustomerDetailResponse>(`/stores/${slug}/customers/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer profile.');
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Customers</h2>
            <p className="text-xs text-slate-500">Customer directory, purchase history, and lifetime spend.</p>
          </div>
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search customer name, email, phone..."
            className="w-full sm:max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          />
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        <Card>
          {loading ? (
            <div className="p-5">
              <LoadingSkeleton rows={4} />
            </div>
          ) : customers.length === 0 ? (
            <EmptyState title="No customers yet" description="Customers are created automatically upon checkout." />
          ) : (
            <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Phone</th>
                    <th className="px-5 py-3">Orders</th>
                    <th className="px-5 py-3">Total Spent</th>
                    <th className="px-5 py-3">Last Order</th>
                    <th className="px-5 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">{c.email}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">{c.phone || '-'}</td>
                      <td className="px-5 py-3 tabular-nums text-xs">{c.total_orders}</td>
                      <td className="px-5 py-3 font-medium tabular-nums">{formatCurrency(c.total_spent, currency)}</td>
                      <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(c.last_order_at)}</td>
                      <td className="px-5 py-3 text-right">
                        <Button size="sm" variant="secondary" onClick={() => openDetail(c.id)}>
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#dce3e4] sm:hidden">
              {customers.map((customer) => <article key={customer.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-base font-semibold text-[#17324d]">{customer.name}</p><p className="truncate text-sm text-[#66727b]">{customer.email}</p></div><span className="shrink-0 text-sm font-semibold tabular-nums">{formatCurrency(customer.total_spent, currency)}</span></div>
                <p className="text-sm text-[#536874]">{customer.total_orders} pesanan · {customer.phone || 'Nomor telepon belum diisi'}</p>
                <Button className="min-h-11 w-full" variant="secondary" onClick={() => openDetail(customer.id)}>Lihat profil</Button>
              </article>)}
            </div>
            </>
          )}
          {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
        </Card>
      </div>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.customer.name || 'Customer'}
        description={detail?.customer.email}
        maxWidth="max-w-2xl"
      >
        {detailLoading ? <div className="py-6"><LoadingSkeleton rows={4} /></div> : detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Total Orders</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums">{detail.customer.total_orders}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Lifetime Spend</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(detail.customer.total_spent, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Phone</p>
                <p className="text-sm font-medium text-slate-900 mt-1">{detail.customer.phone || '-'}</p>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-slate-800 mb-2">Order History</h4>
              {detail.customer.orders?.length ? <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                {(detail.customer.orders || []).map((o) => (
                  <div key={o.id} className="px-4 py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-medium text-slate-900">{o.order_number}</span>
                      <span className="text-slate-400 ml-2">{formatDateTime(o.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge status={o.payment_status}>{o.payment_status}</Badge>
                      <span className="font-semibold tabular-nums">{formatCurrency(o.grand_total, currency)}</span>
                    </div>
                  </div>
                ))}
              </div> : <p className="rounded-xl border border-slate-200 p-4 text-slate-500">No orders recorded.</p>}
            </div>

            <div>
              <h4 className="font-semibold text-slate-800 mb-2">Recent Activity</h4>
              {detail.activity_logs.length ? <ol className="space-y-2">
                {detail.activity_logs.map((activity) => <li key={activity.id} className="flex items-start justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2.5"><span className="font-medium text-slate-700">{activity.action.replaceAll('.', ' ')}</span><time className="shrink-0 text-slate-400">{formatDateTime(activity.created_at)}</time></li>)}
              </ol> : <p className="rounded-xl border border-slate-200 p-4 text-slate-500">No activity has been recorded.</p>}
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
