'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { apiFetch, getCartToken } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { Cart, Order, StoreSummary } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

interface CheckoutResponse {
  order: Order;
  payment: {
    midtrans_order_id: string;
    snap_token?: string | null;
    snap_redirect_url?: string | null;
    gateway_warning?: string | null;
  };
}

export default function CheckoutPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { notify } = useToast();

  const [cart, setCart] = useState<Cart | null>(null);
  const [currency, setCurrency] = useState('IDR');
  const [shippingFee, setShippingFee] = useState(15000);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);

  const [form, setForm] = useState({
    customer_name: user?.name || '',
    customer_email: user?.email || '',
    customer_phone: user?.phone || '',
    address: '',
    city: '',
    postal_code: '',
    notes: '',
  });

  const loadCart = useCallback(async () => {
    try {
      const [res, storefront] = await Promise.all([
        apiFetch<Cart>(`/storefront/${slug}/cart`, { cartToken: getCartToken(slug) }),
        apiFetch<{ store: StoreSummary }>(`/storefront/${slug}`),
      ]);
      setCart(res);
      setCartError(null);
      setCurrency(storefront.store.currency || 'IDR');
      setShippingFee(Number(storefront.store.settings?.flat_shipping_fee ?? 15000));
    } catch (err) {
      setCart(null);
      setCartError(err instanceof Error ? err.message : 'Unable to load your cart.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await apiFetch<CheckoutResponse>(`/storefront/${slug}/checkout`, {
        method: 'POST',
        cartToken: getCartToken(slug),
        body: JSON.stringify({
          customer_name: form.customer_name,
          customer_email: form.customer_email,
          customer_phone: form.customer_phone,
          session_token: getCartToken(slug),
          notes: form.notes,
          shipping_address: {
            recipient: form.customer_name,
            phone: form.customer_phone || '0812000000',
            address: form.address,
            city: form.city,
            postal_code: form.postal_code,
          },
        }),
      });

      notify('Order placed! Redirecting to payment status...');
      router.push(
        `/store/${slug}/orders/${res.order.order_number}?email=${encodeURIComponent(form.customer_email)}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <StorefrontHeader storeSlug={slug} storeName={slug} cartCount={cart?.items.length ?? 0} />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <h1 className="text-xl font-semibold text-slate-900">Secure Checkout</h1>
        {error && <ErrorBanner message={error} />}
        {cartError && <ErrorBanner message={cartError} onRetry={() => void loadCart()} />}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : cartError ? null : !cart || cart.items.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">
            Your cart is empty. Add items before checking out.
          </Card>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 p-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">Contact & Shipping Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={form.customer_email}
                    onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  required
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Street Address</label>
                <textarea
                  required
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Postal Code</label>
                  <input
                    required
                    value={form.postal_code}
                    onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Order Notes (Optional)</label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </Card>

            <Card className="p-5 h-fit space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Order Items</h3>
              <div className="divide-y divide-slate-100 text-xs">
                {cart.items.map((item) => (
                  <div key={item.id} className="py-2 flex justify-between gap-2">
                    <span>
                      {item.product?.name} × {item.quantity}
                    </span>
                    <span className="font-medium tabular-nums">{formatCurrency(item.line_total, currency)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-100 pt-3 flex justify-between text-sm font-semibold">
                <span>Items Subtotal</span>
                <span className="tabular-nums">{formatCurrency(cart.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500"><span>Flat shipping</span><span>{formatCurrency(shippingFee, currency)}</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-sm font-semibold text-slate-900"><span>Estimated total</span><span className="tabular-nums">{formatCurrency(cart.subtotal + shippingFee, currency)}</span></div>
              <p className="text-[11px] text-slate-400">The final amount is recalculated and validated securely when you place the order.</p>
              <p className="text-[11px] text-slate-400">
                Payment is processed via Midtrans Sandbox (QRIS, Virtual Account, E-Wallet, Card).
              </p>
              <Button type="submit" loading={submitting} className="w-full" size="lg">
                <Lock className="h-4 w-4" /> Place Order & Pay
              </Button>
            </Card>
          </form>
        )}
      </main>
    </div>
  );
}
