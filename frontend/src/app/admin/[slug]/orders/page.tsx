'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { Order, Paginated } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { useStoreCurrency } from '@/lib/auth-context';

export default function OrdersPage() {
  const { slug } = useParams<{ slug: string }>();
  const currency = useStoreCurrency(slug);
  const { notify } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pick<Paginated<Order>, 'current_page' | 'last_page' | 'per_page' | 'total'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<Order | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (statusFilter) params.set('status', statusFilter);
      if (paymentFilter) params.set('payment_status', paymentFilter);
      if (search.trim()) params.set('q', search.trim());
      const qs = `?${params.toString()}`;
      const res = await apiFetch<Paginated<Order>>(`/stores/${slug}/orders${qs}`);
      setOrders(res.data);
      setError(null);
      setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [slug, statusFilter, paymentFilter, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openOrderDetail = async (orderId: number) => {
    try {
      const detail = await apiFetch<Order>(`/stores/${slug}/orders/${orderId}`);
      setSelectedOrder(detail);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load order details.', 'error');
    }
  };

  const transitionStatus = async (order: Order, nextStatus: string) => {
    setUpdating(true);
    try {
      const updated = await apiFetch<Order>(`/stores/${slug}/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      notify(`Order ${order.order_number} marked as ${nextStatus}.`);
      setSelectedOrder(updated);
      setConfirmCancel(null);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Order Management</h2>
            <p className="text-xs text-slate-500">
              Review incoming orders, fulfillment stages, Midtrans payments, and cancellations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search order number" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" />
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium">
            <option value="">All Statuses</option>
            <option value="pending_payment">Pending Payment</option>
            <option value="paid">Paid</option>
            <option value="processing">Processing</option>
            <option value="shipped">Shipped</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select value={paymentFilter} onChange={(e) => { setPaymentFilter(e.target.value); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium">
            <option value="">All Payment States</option><option value="unpaid">Unpaid</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="expired">Expired</option><option value="refunded">Refunded</option>
          </select>
          </div>
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        <Card>
          {loading ? (
            <div className="p-5">
              <LoadingSkeleton rows={4} />
            </div>
          ) : orders.length === 0 ? (
            <EmptyState title="No orders found" description="Orders for this store will appear here." />
          ) : (
            <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Total</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3">Fulfillment</th>
                    <th className="px-5 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-5 py-3 font-mono text-xs font-medium">{o.order_number}</td>
                      <td className="px-5 py-3 text-xs">
                        <p className="font-medium text-slate-900">{o.customer?.name}</p>
                        <p className="text-slate-400">{o.customer?.email}</p>
                      </td>
                      <td className="px-5 py-3 font-medium tabular-nums">{formatCurrency(o.grand_total, currency)}</td>
                      <td className="px-5 py-3">
                        <Badge status={o.payment_status}>{o.payment_status}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <Badge status={o.status}>{o.status.replace('_', ' ')}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button size="sm" variant="secondary" onClick={() => openOrderDetail(o.id)}>
                          Manage
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#dce3e4] sm:hidden">
              {orders.map((order) => <article key={order.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-sm font-semibold text-[#17324d]">{order.order_number}</p><p className="mt-1 text-sm text-[#66727b]">{order.customer?.name || 'Pelanggan'}</p></div><span className="text-base font-semibold tabular-nums">{formatCurrency(order.grand_total, currency)}</span></div>
                <div className="flex flex-wrap gap-2"><Badge status={order.status}>{order.status.replace('_', ' ')}</Badge><Badge status={order.payment_status}>{order.payment_status}</Badge></div>
                <Button className="min-h-11 w-full" variant="secondary" onClick={() => openOrderDetail(order.id)}>Kelola pesanan</Button>
              </article>)}
            </div>
            </>
          )}
          {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
        </Card>
      </div>

      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order ${selectedOrder.order_number}` : ''}
        description={selectedOrder ? `Placed ${formatDateTime(selectedOrder.created_at)}` : ''}
        maxWidth="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Status</p>
                <div className="flex gap-2">
                  <Badge status={selectedOrder.status}>{selectedOrder.status.replace('_', ' ')}</Badge>
                  <Badge status={selectedOrder.payment_status}>Payment: {selectedOrder.payment_status}</Badge>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedOrder.status === 'paid' && (
                  <Button size="sm" loading={updating} onClick={() => transitionStatus(selectedOrder, 'processing')}>
                    Process Order
                  </Button>
                )}
                {selectedOrder.status === 'processing' && (
                  <Button size="sm" loading={updating} onClick={() => transitionStatus(selectedOrder, 'shipped')}>
                    Mark Shipped
                  </Button>
                )}
                {selectedOrder.status === 'shipped' && (
                  <Button size="sm" loading={updating} onClick={() => transitionStatus(selectedOrder, 'completed')}>
                    Complete Order
                  </Button>
                )}
                {['pending_payment', 'paid', 'processing'].includes(selectedOrder.status) && (
                  <Button size="sm" variant="danger" onClick={() => setConfirmCancel(selectedOrder)}>
                    Cancel Order
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                <p className="font-semibold text-slate-800">Shipping Address</p>
                <p>{selectedOrder.shipping_address?.recipient}</p>
                <p className="text-slate-500">{selectedOrder.shipping_address?.phone}</p>
                <p className="text-slate-600">
                  {selectedOrder.shipping_address?.address}, {selectedOrder.shipping_address?.city}{' '}
                  {selectedOrder.shipping_address?.postal_code}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                <p className="font-semibold text-slate-800">Payment Summary</p>
                <p>Subtotal: {formatCurrency(selectedOrder.subtotal, currency)}</p>
                <p>Discount: -{formatCurrency(selectedOrder.discount_total, currency)}</p>
                <p>Shipping: {formatCurrency(selectedOrder.shipping_fee, currency)}</p>
                <p className="font-semibold text-slate-900 pt-1">
                  Grand Total: {formatCurrency(selectedOrder.grand_total, currency)}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-2.5">Item</th>
                    <th className="px-4 py-2.5">Qty</th>
                    <th className="px-4 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(selectedOrder.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900">{item.product_name}</p>
                        <p className="text-slate-400">
                          {item.variant_name} ({item.sku})
                        </p>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">{item.quantity}</td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                        {formatCurrency(item.line_total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        onClose={() => setConfirmCancel(null)}
        onConfirm={() => confirmCancel && transitionStatus(confirmCancel, 'cancelled')}
        loading={updating}
        title="Cancel Order & Restore Inventory"
        message={`Cancel order ${confirmCancel?.order_number}? Stock for all items in this order will be automatically restored.`}
        confirmLabel="Cancel Order"
      />
    </AdminShell>
  );
}
