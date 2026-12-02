'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { RefreshCw, ExternalLink, CheckCircle2 } from 'lucide-react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { apiFetch } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { useToast } from '@/lib/toast-context';
import { Order, StoreSummary } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

export default function OrderTrackingPage() {
  const { slug, orderNumber } = useParams<{ slug: string; orderNumber: string }>();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [emailInput, setEmailInput] = useState(searchParams.get('email') || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [currency, setCurrency] = useState('IDR');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fulfillmentSteps = ['pending_payment', 'paid', 'processing', 'shipped', 'completed'];

  const loadOrder = useCallback(async () => {
    try {
      const qs = emailInput ? `?email=${encodeURIComponent(emailInput)}` : '';
      const [res, storefront] = await Promise.all([
        apiFetch<Order>(`/storefront/${slug}/orders/${orderNumber}${qs}`),
        apiFetch<{ store: StoreSummary }>(`/storefront/${slug}`),
      ]);
      setOrder(res);
      setError(null);
      setCurrency(storefront.store.currency || 'IDR');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch order.');
    } finally {
      setLoading(false);
    }
  }, [slug, orderNumber, emailInput]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleVerifyPayment = async () => {
    setVerifying(true);
    try {
      const res = await apiFetch<{ order: Order }>(`/storefront/${slug}/orders/${orderNumber}/verify-payment`, {
        method: 'POST',
      });
      setOrder(res.order);
      notify('Payment status synced from Midtrans backend verification.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to verify with Midtrans.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <StorefrontHeader storeSlug={slug} storeName={slug} />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Order Reference</p>
            <h1 className="text-xl font-semibold font-mono text-slate-900">{orderNumber}</h1>
          </div>
          <Link href={`/store/${slug}`} className="text-xs font-medium text-indigo-600 hover:underline">
            Back to Store
          </Link>
        </div>

        {error && !order && (
          <Card className="p-6 space-y-4">
            <ErrorBanner message={error} />
            <div className="flex gap-2">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Enter checkout email to verify ownership"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <Button onClick={loadOrder}>Lookup Order</Button>
            </div>
          </Card>
        )}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          order && (
            <Card className="p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span className="font-semibold text-slate-900">Order Status</span>
                  </div>
                  <p className="text-xs text-slate-400">Placed {formatDateTime(order.created_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge status={order.status}>{order.status.replace('_', ' ')}</Badge>
                  <Badge status={order.payment_status}>Payment: {order.payment_status}</Badge>
                </div>
              </div>

              {order.status === 'cancelled' || order.status === 'refunded' ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">This order is {order.status}. Contact the store if you need help.</div>
              ) : (
                <ol aria-label="Order progress" className="grid grid-cols-5 gap-2">
                  {fulfillmentSteps.map((step, index) => {
                    const currentIndex = fulfillmentSteps.indexOf(order.status);
                    const complete = index <= currentIndex;
                    return <li key={step} className="text-center">
                      <div className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${complete ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-400'}`}>{index + 1}</div>
                      <p className={`mt-2 text-[10px] capitalize sm:text-xs ${complete ? 'font-medium text-slate-800' : 'text-slate-400'}`}>{step.replaceAll('_', ' ')}</p>
                    </li>;
                  })}
                </ol>
              )}

              {order.payment_status !== 'paid' && order.status === 'pending_payment' && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-amber-900">
                    <p className="font-semibold">Awaiting Midtrans Payment Confirmation</p>
                    <p className="mt-0.5">
                      Midtrans Order ID:{' '}
                      <span className="font-mono">{order.latest_payment?.midtrans_order_id}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {order.latest_payment?.snap_redirect_url && (
                      <a
                        href={order.latest_payment.snap_redirect_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button size="sm">
                          Pay via Midtrans <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={verifying}
                      onClick={handleVerifyPayment}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Verify Payment
                    </Button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-100 text-sm">
                {(order.items || []).map((item) => (
                  <div key={item.id} className="py-3 flex justify-between">
                    <div>
                      <p className="font-medium text-slate-900">{item.product_name}</p>
                      <p className="text-xs text-slate-400">
                        {item.variant_name} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-medium tabular-nums">{formatCurrency(item.line_total, currency)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 pt-4 text-sm space-y-1">
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>Subtotal</span>
                  <span>{formatCurrency(order.subtotal, currency)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>Discount</span>
                  <span>-{formatCurrency(order.discount_total, currency)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>Shipping</span>
                  <span>{formatCurrency(order.shipping_fee, currency)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 pt-2">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatCurrency(order.grand_total, currency)}</span>
                </div>
              </div>
            </Card>
          )
        )}
      </main>
    </div>
  );
}
