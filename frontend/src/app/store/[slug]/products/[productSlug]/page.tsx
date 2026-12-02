'use client';

import React, { useCallback, useEffect, useState } from 'react';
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
      setError(err instanceof Error ? err.message : 'Product not found.');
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
      notify('Added to cart!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add item.', 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <StorefrontHeader storeSlug={slug} storeName={slug} cartCount={cartCount} />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <Link
          href={`/store/${slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Store Catalog
        </Link>

        {error && <ErrorBanner message={error} onRetry={load} />}
        {loading || !product ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="aspect-square rounded-xl bg-slate-100 flex items-center justify-center overflow-hidden">
              {product.images[0] ? (
                <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
              ) : (
                <ShoppingBag className="h-16 w-16 text-slate-300" />
              )}
            </div>

            <div className="space-y-5">
              <div>
                <p className="text-xs text-slate-400">{product.category?.name || 'Product'}</p>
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

              <p className="text-sm text-slate-600 leading-relaxed">
                {product.description || 'No description provided.'}
              </p>

              {product.variants.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">Select Variant</label>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          activeVariant?.id === v.id
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {v.name} ({v.stock} left)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center border border-slate-200 rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="px-3 py-2 text-sm font-semibold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(activeVariant?.stock || 1, q + 1))}
                    className="px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <Button
                  className="flex-1"
                  size="lg"
                  loading={adding}
                  disabled={!activeVariant || activeVariant.stock <= 0}
                  onClick={handleAddToCart}
                >
                  {activeVariant && activeVariant.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                </Button>
              </div>

              {activeVariant && (
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span>SKU: {activeVariant.sku}</span>
                  <span>•</span>
                  <Badge tone={activeVariant.stock > 0 ? 'emerald' : 'rose'}>
                    {activeVariant.stock} available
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
