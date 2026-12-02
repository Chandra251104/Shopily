'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { RefreshCw, ExternalLink, CheckCircle2 } from 'lucide-react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { apiFetch } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { useToast } from '@/lib/toast-context';
import { useAuth } from '@/lib/auth-context';
import { Order, StoreSummary } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

export default function OrderTrackingPage() {
  const { slug, orderNumber } = useParams<{ slug: string; orderNumber: string }>();
  const { notify } = useToast();
  const { user } = useAuth();

  const [orderAccessToken, setOrderAccessToken] = useState('');
  const [accessReady, setAccessReady] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [currency, setCurrency] = useState('IDR');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [accessRevoked, setAccessRevoked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fulfillmentSteps = ['pending_payment', 'paid', 'processing', 'shipped', 'completed'];

  const loadOrder = useCallback(async () => {
    if (!accessReady) return;
    try {
      const headers: Record<string, string> = orderAccessToken
        ? { 'X-Order-Access-Token': orderAccessToken }
        : {};
      const [res, storefront] = await Promise.all([
        apiFetch<Order>(`/storefront/${slug}/orders/${orderNumber}`, { headers }),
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
  }, [slug, orderNumber, orderAccessToken, accessReady]);

  useEffect(() => {
    const storageKey = `shopily_order_access_${slug}_${orderNumber}`;
    const fragmentParams = new URLSearchParams(window.location.hash.slice(1));
    const fragmentToken = fragmentParams.get('access_token');

    if (fragmentToken) {
      // Keep the token in component state so checkout tracking still works if
      // browser storage is disabled. Persist it when possible for tab reloads.
      setOrderAccessToken(fragmentToken);
      try {
        window.sessionStorage.setItem(storageKey, fragmentToken);
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      } catch {
        // Retain the fragment and in-memory token as the fallback.
      }
    } else {
      try {
        setOrderAccessToken(window.sessionStorage.getItem(storageKey) || '');
      } catch {
        setOrderAccessToken('');
      }
    }

    setAccessReady(true);
  }, [slug, orderNumber]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleVerifyPayment = async () => {
    setVerifying(true);
    try {
      const res = await apiFetch<{ order: Order }>(`/storefront/${slug}/orders/${orderNumber}/verify-payment`, {
        method: 'POST',
        headers: orderAccessToken ? { 'X-Order-Access-Token': orderAccessToken } : {},
      });
      setOrder(res.order);
      notify('Payment status synced from Midtrans backend verification.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to verify with Midtrans.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleRevokeOrderAccess = async () => {
    setRevoking(true);
    try {
      await apiFetch(`/storefront/${slug}/orders/${orderNumber}/revoke-access-token`, {
        method: 'POST',
      });
      setAccessRevoked(true);
      notify('Order link access has been revoked.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to revoke order link access.', 'error');
    } finally {
      setRevoking(false);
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
            <p className="text-sm text-slate-600">Open the private order link from checkout, or sign in to the customer account used for this order.</p>
            <Button onClick={loadOrder}>Try again</Button>
          </Card>
        )}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          order && (
            <Card className="p-6 space-y-6">
              {user && order.customer?.user_id === user.id && (
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-slate-600">Revoke the private order link if you no longer want it to grant access.</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={revoking}
                    disabled={accessRevoked}
                    onClick={() => void handleRevokeOrderAccess()}
                  >
                    {accessRevoked ? 'Akses link dicabut' : 'Cabut akses link'}
                  </Button>
                </div>
              )}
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
