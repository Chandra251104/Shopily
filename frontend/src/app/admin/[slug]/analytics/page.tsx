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
import { PaginationControls } from '@/components/ui/PaginationControls';
import { useStoreCurrency } from '@/lib/auth-context';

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

interface CustomerReport {
  total_customers: number;
  new_customers_in_range: number;
  repeat_customers: number;
  top_customers: { id: number; name: string; email: string; total_orders: number; total_spent: number; last_order_at: string | null }[];
}

export default function AnalyticsPage() {
  const { slug } = useParams<{ slug: string }>();
  const currency = useStoreCurrency(slug);

  const todayDate = new Date();
  const startDate = new Date(todayDate);
  startDate.setDate(startDate.getDate() - 30);
  const today = todayDate.toISOString().slice(0, 10);
  const thirtyDaysAgo = startDate.toISOString().slice(0, 10);

  const [from, setFrom] = useState(thirtyDaysAgo);
  const [to, setTo] = useState(today);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [chart, setChart] = useState<ChartPoint[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductRow[]>([]);
  const [transactions, setTransactions] = useState<Payment[]>([]);
  const [customerReport, setCustomerReport] = useState<CustomerReport | null>(null);
  const [interval, setInterval] = useState<'day' | 'month'>('day');
  const [txPage, setTxPage] = useState(1);
  const [txPagination, setTxPagination] = useState<Pick<Paginated<Payment>, 'current_page' | 'last_page' | 'per_page' | 'total'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    try {
      const [ov, ch, tp, tx, cr] = await Promise.all([
        apiFetch<OverviewResponse>(`/stores/${slug}/analytics/overview?${qs}`),
        apiFetch<ChartPoint[]>(`/stores/${slug}/analytics/sales-chart?${qs}&interval=${interval}`),
        apiFetch<TopProductRow[]>(`/stores/${slug}/analytics/top-products?${qs}`),
        apiFetch<Paginated<Payment>>(`/stores/${slug}/analytics/transactions?${qs}&page=${txPage}`),
        apiFetch<CustomerReport>(`/stores/${slug}/analytics/customers?${qs}`),
      ]);
      setError(null);
      setOverview(ov);
      setChart(ch);
      setTopProducts(tp);
      setTransactions(tx.data);
      setTxPagination({ current_page: tx.current_page, last_page: tx.last_page, per_page: tx.per_page, total: tx.total });
      setCustomerReport(cr);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [slug, from, to, interval, txPage]);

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
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select value={interval} onChange={(event) => setInterval(event.target.value as 'day' | 'month')} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"><option value="day">Daily</option><option value="month">Monthly</option></select>
            <input
              type="date"
              value={from}
                onChange={(e) => { setFrom(e.target.value); setTxPage(1); }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={to}
                onChange={(e) => { setTo(e.target.value); setTxPage(1); }}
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
                  {formatCurrency(overview.total_revenue, currency)}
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
                  {formatCurrency(overview.average_order_value, currency)}
                </p>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2">
                <CardHeader title="Sales Revenue Trend" description={`${interval === 'day' ? 'Daily' : 'Monthly'} paid revenue`} />
                <div className="p-5">
                  <SalesChart data={chart} currency={currency} />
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
                        <span className="font-semibold tabular-nums">{formatCurrency(tp.revenue, currency)}</span>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="p-5">
                <p className="text-xs text-slate-500">Customer base</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{customerReport?.total_customers ?? 0}</p>
                <p className="mt-1 text-xs text-slate-400">{customerReport?.new_customers_in_range ?? 0} new in selected period</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-slate-500">Repeat customers</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{customerReport?.repeat_customers ?? 0}</p>
                <p className="mt-1 text-xs text-slate-400">Customers with more than one paid order</p>
              </Card>
              <Card>
                <CardHeader title="Top Customers" description="Ranked by lifetime spend" />
                <div className="divide-y divide-slate-100">
                  {customerReport?.top_customers.length ? customerReport.top_customers.slice(0, 5).map((customer) => <div key={customer.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs"><div className="min-w-0"><p className="truncate font-medium text-slate-800">{customer.name}</p><p className="truncate text-slate-400">{customer.total_orders} orders</p></div><span className="shrink-0 font-semibold tabular-nums">{formatCurrency(customer.total_spent, currency)}</span></div>) : <p className="p-5 text-xs text-slate-400">No customer sales in this period.</p>}
                </div>
              </Card>
            </div>

            <Card>
              <CardHeader title="Store Payment Transactions" />
              <div className="hidden overflow-x-auto sm:block">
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
                        <td className="px-5 py-3 font-medium tabular-nums">{formatCurrency(tx.gross_amount, currency)}</td>
                        <td className="px-5 py-3">
                          <Badge status={tx.transaction_status}>{tx.transaction_status}</Badge>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(tx.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-[#dce3e4] sm:hidden">
                {transactions.map((transaction) => <article key={transaction.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-sm font-medium text-[#17324d]">{transaction.order?.order_number}</p><p className="text-sm text-[#66727b]">{transaction.payment_type || 'Metode belum tercatat'}</p></div><span className="text-base font-semibold tabular-nums">{formatCurrency(transaction.gross_amount, currency)}</span></div>
                  <div className="flex items-center justify-between gap-2"><Badge status={transaction.transaction_status}>{transaction.transaction_status}</Badge><span className="text-sm text-[#66727b]">{formatDateTime(transaction.created_at)}</span></div>
                </article>)}
              </div>
              {txPagination && <PaginationControls currentPage={txPagination.current_page} lastPage={txPagination.last_page} total={txPagination.total} perPage={txPagination.per_page} onPageChange={setTxPage} />}
            </Card>
          </>
        )}
      </div>
    </AdminShell>
  );
}
