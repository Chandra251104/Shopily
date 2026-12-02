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

interface CustomerDetailResponse {
  customer: Customer;
  activity_logs: { id: number; action: string; created_at: string }[];
}

export default function CustomersPage() {
  const { slug } = useParams<{ slug: string }>();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetailResponse | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<Paginated<Customer>>(
        `/stores/${slug}/customers?q=${encodeURIComponent(search)}`
      );
      setCustomers(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customers.');
    } finally {
      setLoading(false);
    }
  }, [slug, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id: number) => {
    const res = await apiFetch<CustomerDetailResponse>(`/stores/${slug}/customers/${id}`);
    setDetail(res);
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
            onChange={(e) => setSearch(e.target.value)}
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
            <div className="overflow-x-auto">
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
                      <td className="px-5 py-3 font-medium tabular-nums">{formatCurrency(c.total_spent)}</td>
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
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.customer.name || 'Customer'}
        description={detail?.customer.email}
        maxWidth="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Total Orders</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums">{detail.customer.total_orders}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Lifetime Spend</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(detail.customer.total_spent)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-slate-500">Phone</p>
                <p className="text-sm font-medium text-slate-900 mt-1">{detail.customer.phone || '-'}</p>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-slate-800 mb-2">Order History</h4>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                {(detail.customer.orders || []).map((o) => (
                  <div key={o.id} className="px-4 py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-medium text-slate-900">{o.order_number}</span>
                      <span className="text-slate-400 ml-2">{formatDateTime(o.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge status={o.payment_status}>{o.payment_status}</Badge>
                      <span className="font-semibold tabular-nums">{formatCurrency(o.grand_total)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
