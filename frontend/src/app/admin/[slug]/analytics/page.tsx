'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { Paginated, Payment } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { ChartPoint, SalesChart } from '@/components/ui/SalesChart';
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

interface OverviewResponse {
  total_revenue: number;
  total_sales_units: number;
  paid_orders: number;
  total_orders: number;
  cancelled_orders: number;
  average_order_value: number;
}

interface TopProductRow {
  product_id: number;
  product_name: string;
  sku: string;
  units_sold: number;
  revenue: number;
}

export default function AnalyticsPage() {
  const { slug } = useParams<{ slug: string }>();

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const [from, setFrom] = useState(thirtyDaysAgo);
  const [to, setTo] = useState(today);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [chart, setChart] = useState<ChartPoint[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductRow[]>([]);
  const [transactions, setTransactions] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    try {
      const [ov, ch, tp, tx] = await Promise.all([
        apiFetch<OverviewResponse>(`/stores/${slug}/analytics/overview?${qs}`),
        apiFetch<ChartPoint[]>(`/stores/${slug}/analytics/sales-chart?${qs}`),
        apiFetch<TopProductRow[]>(`/stores/${slug}/analytics/top-products?${qs}`),
        apiFetch<Paginated<Payment>>(`/stores/${slug}/analytics/transactions?${qs}`),
      ]);
      setOverview(ov);
      setChart(ch);
      setTopProducts(tp);
      setTransactions(tx.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [slug, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Analytics & Reports</h2>
            <p className="text-xs text-slate-500">Store-isolated revenue, units sold, and Midtrans transaction ledger.</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            />
          </div>
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        {loading || !overview ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-5">
                <p className="text-xs text-slate-500">Total Revenue</p>
                <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                  {formatCurrency(overview.total_revenue)}
                </p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-slate-500">Paid Orders</p>
                <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                  {overview.paid_orders}
                </p>
                <p className="text-xs text-slate-400 mt-1">{overview.total_orders} total placed</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-slate-500">Units Sold</p>
                <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                  {overview.total_sales_units}
                </p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-slate-500">Average Order Value</p>
                <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                  {formatCurrency(overview.average_order_value)}
                </p>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2">
                <CardHeader title="Sales Revenue Trend" description="Daily paid revenue" />
                <div className="p-5">
                  <SalesChart data={chart} />
                </div>
              </Card>

              <Card>
                <CardHeader title="Best Selling Products" />
                <div className="divide-y divide-slate-100">
                  {topProducts.length === 0 ? (
                    <p className="p-5 text-xs text-slate-400">No paid product sales in this period.</p>
                  ) : (
                    topProducts.map((tp) => (
                      <div key={tp.sku} className="px-5 py-3 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-slate-900">{tp.product_name}</p>
                          <p className="font-mono text-slate-400">{tp.sku} • {tp.units_sold} sold</p>
                        </div>
                        <span className="font-semibold tabular-nums">{formatCurrency(tp.revenue)}</span>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>

            <Card>
              <CardHeader title="Store Payment Transactions" />
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3">Midtrans Reference</th>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-5 py-3">Method</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-5 py-3 font-mono text-xs">{tx.midtrans_order_id}</td>
                        <td className="px-5 py-3 font-mono text-xs">{tx.order?.order_number}</td>
                        <td className="px-5 py-3 text-xs capitalize">{tx.payment_type || '-'}</td>
                        <td className="px-5 py-3 font-medium tabular-nums">{formatCurrency(tx.gross_amount)}</td>
                        <td className="px-5 py-3">
                          <Badge status={tx.transaction_status}>{tx.transaction_status}</Badge>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(tx.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </AdminShell>
  );
}
