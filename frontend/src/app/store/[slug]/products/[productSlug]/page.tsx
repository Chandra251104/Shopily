'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { apiFetch, getCartToken } from '@/lib/api';
import { computeDiscountedPrice, formatCurrency } from '@/lib/format';
import { useToast } from '@/lib/toast-context';
import { Cart, Product, StoreSummary } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

export default function ProductDetailPage() {
  const { slug, productSlug } = useParams<{ slug: string; productSlug: string }>();
  const { notify } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [currency, setCurrency] = useState('IDR');
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [prod, cart, storefront] = await Promise.all([
        apiFetch<Product>(`/storefront/${slug}/products/${productSlug}`),
        apiFetch<Cart>(`/storefront/${slug}/cart`, { cartToken: getCartToken(slug) }).catch(() => null),
        apiFetch<{ store: StoreSummary }>(`/storefront/${slug}`),
      ]);
      setProduct(prod);
      setError(null);
      setCurrency(storefront.store.currency || 'IDR');
      if (prod.variants.length > 0) {
        setSelectedVariantId(prod.variants[0].id);
      }
      if (cart) {
        setCartCount(cart.items.reduce((acc, i) => acc + i.quantity, 0));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Produk tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  }, [slug, productSlug]);

  useEffect(() => {
    load();
  }, [load]);

  const activeVariant = product?.variants.find((v) => v.id === selectedVariantId) || product?.variants[0];
  const rawPrice = Number(activeVariant?.price ?? product?.base_price ?? 0);
  const finalPrice = computeDiscountedPrice(rawPrice, product?.discount_type, product?.discount_value);

  const handleAddToCart = async () => {
    if (!activeVariant) return;
    setAdding(true);
    try {
      const cart = await apiFetch<Cart>(`/storefront/${slug}/cart/items`, {
        method: 'POST',
        cartToken: getCartToken(slug),
        body: JSON.stringify({
          product_variant_id: activeVariant.id,
          quantity,
        }),
      });
      setCartCount(cart.items.reduce((acc, i) => acc + i.quantity, 0));
      notify('Produk ditambahkan ke keranjang.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Produk belum dapat ditambahkan.', 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <StorefrontHeader storeSlug={slug} storeName={slug} cartCount={cartCount} />

      <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 space-y-6 overflow-x-clip px-4 pb-28 pt-5 sm:px-6 md:py-8 md:pb-8">
        <Link
          href={`/store/${slug}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[#536874] hover:text-[#17324d]"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke toko
        </Link>

        {error && <ErrorBanner message={error} onRetry={load} />}
        {loading || !product ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-5 bg-white md:grid-cols-2 md:gap-8 md:border-y md:border-[#dce3e4] md:py-8">
            <div className="relative flex aspect-square min-w-0 items-center justify-center overflow-hidden bg-[#edf0ec] md:rounded-xl">
              {product.images[0] ? (
                <Image src={product.images[0].url} alt={product.name} fill unoptimized sizes="(max-width: 767px) 100vw, 50vw" className="object-cover" priority />
              ) : (
                <ShoppingBag className="h-16 w-16 text-slate-300" />
              )}
            </div>

            <div className="min-w-0 space-y-5">
              <div>
              <p className="text-sm text-[#66727b]">{product.category?.name || 'Produk'}</p>
                <h1 className="text-2xl font-semibold text-slate-900 mt-1">{product.name}</h1>
                <div className="flex items-baseline gap-2.5 mt-3">
                  <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(finalPrice, currency)}
                  </span>
                  {finalPrice < rawPrice && (
                    <span className="text-sm text-slate-400 line-through tabular-nums">
                      {formatCurrency(rawPrice, currency)}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-base leading-7 text-[#536874]">
                {product.description || 'Informasi produk belum tersedia.'}
              </p>

              {product.variants.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-[#17324d]">Pilih varian</label>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`min-h-11 px-3 py-2 rounded-lg text-sm font-medium border cursor-pointer transition-colors ${
                          activeVariant?.id === v.id
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {v.name} ({v.stock} tersisa)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="fixed inset-x-0 bottom-0 z-30 flex min-w-0 items-center gap-2 border-t border-[#dce3e4] bg-white/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:static md:border-0 md:bg-transparent md:p-0 md:pt-2 md:gap-3">
                <div className="flex shrink-0 items-center rounded-lg border border-slate-200 bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="min-h-11 min-w-11 px-3 py-2 text-base font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="px-3 py-2 text-sm font-semibold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(activeVariant?.stock || 1, q + 1))}
                    className="min-h-11 min-w-11 px-3 py-2 text-base font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <Button
                  className="min-h-11 min-w-0 flex-1 px-2 text-sm sm:px-4"
                  size="lg"
                  loading={adding}
                  disabled={!activeVariant || activeVariant.stock <= 0}
                  onClick={handleAddToCart}
                >
                  {activeVariant && activeVariant.stock > 0 ? 'Tambah ke keranjang' : 'Stok habis'}
                </Button>
              </div>

              {activeVariant && (
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <span>Kode: {activeVariant.sku}</span>
                  <span>•</span>
                  <Badge tone={activeVariant.stock > 0 ? 'emerald' : 'rose'}>
                    {activeVariant.stock} tersedia
                  </Badge>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
