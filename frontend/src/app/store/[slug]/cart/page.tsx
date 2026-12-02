'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Trash2, ArrowRight, ShoppingCart } from 'lucide-react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { apiFetch, getCartToken } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { useToast } from '@/lib/toast-context';
import { Cart, StoreSummary } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

export default function CartPage() {
  const { slug } = useParams<{ slug: string }>();
  const { notify } = useToast();

  const [cart, setCart] = useState<Cart | null>(null);
  const [currency, setCurrency] = useState('IDR');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [res, storefront] = await Promise.all([
        apiFetch<Cart>(`/storefront/${slug}/cart`, { cartToken: getCartToken(slug) }),
        apiFetch<{ store: StoreSummary }>(`/storefront/${slug}`),
      ]);
      setCart(res);
      setError(null);
      setCurrency(storefront.store.currency || 'IDR');
    } catch (err) {
      setCart(null);
      setError(err instanceof Error ? err.message : 'Unable to load your cart.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const updateQty = async (itemId: number, quantity: number) => {
    if (quantity < 1) return;
    try {
      const updated = await apiFetch<Cart>(`/storefront/${slug}/cart/items/${itemId}`, {
        method: 'PATCH',
        cartToken: getCartToken(slug),
        body: JSON.stringify({ quantity }),
      });
      setCart(updated);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update quantity.', 'error');
    }
  };

  const removeItem = async (itemId: number) => {
    try {
      const updated = await apiFetch<Cart>(`/storefront/${slug}/cart/items/${itemId}`, {
        method: 'DELETE',
        cartToken: getCartToken(slug),
      });
      setCart(updated);
      notify('Item removed.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to remove item.', 'error');
    }
  };

  const itemCount = cart?.items.reduce((acc, i) => acc + i.quantity, 0) ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8f5]">
      <StorefrontHeader storeSlug={slug} storeName={slug} cartCount={itemCount} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-[#17324d]">Keranjang belanja</h1>
          <Link href={`/store/${slug}`} className="inline-flex min-h-11 items-center text-sm font-medium text-[#256d85] hover:underline">
            Lanjut belanja
          </Link>
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void load()} />}

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : error ? null : !cart || cart.items.length === 0 ? (
          <Card>
            <EmptyState
              title="Keranjang masih kosong"
              description="Pilih produk dari toko ini untuk mulai membuat pesanan."
              icon={<ShoppingCart className="h-6 w-6" />}
              action={
                <Link href={`/store/${slug}`}>
                  <Button className="min-h-11">Lihat produk</Button>
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 divide-y divide-slate-100">
              {cart.items.map((item) => (
                <div key={item.id} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-base text-slate-900 truncate">
                      {item.product?.name}
                    </p>
                    <p className="text-sm text-slate-500">
                      {item.variant?.name} • {formatCurrency(item.unit_price, currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-center border border-slate-200 rounded-lg">
                      <button
                        onClick={() => updateQty(item.id, item.quantity - 1)}
                        className="min-h-11 min-w-11 px-2.5 py-1 text-base font-medium hover:bg-slate-50 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="px-2.5 py-1 text-xs font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(item.id, item.quantity + 1)}
                        className="min-h-11 min-w-11 px-2.5 py-1 text-base font-medium hover:bg-slate-50 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    <span className="text-sm font-semibold tabular-nums w-24 text-right">
                      {formatCurrency(item.line_total, currency)}
                    </span>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="min-h-11 min-w-11 text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
                      aria-label={`Hapus ${item.product?.name} dari keranjang`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </Card>

            <Card className="p-5 h-fit space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Ringkasan pesanan</h3>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatCurrency(cart.subtotal, currency)}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Ongkir dan total akhir ditampilkan saat Anda menyelesaikan pesanan.
              </p>
              <Link href={`/store/${slug}/checkout`} className="block">
                <Button className="min-h-12 w-full">
                  <span>Lanjut ke pembayaran</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
