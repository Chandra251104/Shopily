'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Search, ShoppingBag } from 'lucide-react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { apiFetch, getCartToken } from '@/lib/api';
import { computeDiscountedPrice, formatCurrency } from '@/lib/format';
import { useToast } from '@/lib/toast-context';
import { Cart, Category, Paginated, Product, StoreSummary } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { PaginationControls } from '@/components/ui/PaginationControls';

interface StorefrontInfoResponse {
  store: StoreSummary;
  categories: Category[];
}

export default function StorefrontHomePage() {
  const { slug } = useParams<{ slug: string }>();
  const { notify } = useToast();

  const [store, setStore] = useState<StoreSummary | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productPage, setProductPage] = useState(1);
  const [productPagination, setProductPagination] = useState<Pick<Paginated<Product>, 'current_page' | 'last_page' | 'per_page' | 'total'> | null>(null);
  const [cartCount, setCartCount] = useState(0);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sort, setSort] = useState('latest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);

  const loadCartCount = useCallback(async () => {
    try {
      const token = getCartToken(slug);
      const cart = await apiFetch<Cart>(`/storefront/${slug}/cart`, { cartToken: token });
      setCartCount(cart.items.reduce((sum, i) => sum + i.quantity, 0));
    } catch {
      // ignore
    }
  }, [slug]);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('q', search);
      if (selectedCategory) qs.set('category', selectedCategory);
      if (sort) qs.set('sort', sort);
      qs.set('page', String(productPage));

      const [info, prodRes] = await Promise.all([
        apiFetch<StorefrontInfoResponse>(`/storefront/${slug}`),
        apiFetch<Paginated<Product>>(`/storefront/${slug}/products?${qs.toString()}`),
      ]);
      setStore(info.store);
      setError(null);
      setCategories(info.categories);
      setProducts(prodRes.data);
      setProductPagination({ current_page: prodRes.current_page, last_page: prodRes.last_page, per_page: prodRes.per_page, total: prodRes.total });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load storefront.');
    } finally {
      setLoading(false);
    }
  }, [slug, search, selectedCategory, sort, productPage]);

  useEffect(() => {
    load();
    loadCartCount();
  }, [load, loadCartCount]);

  const handleQuickAdd = async (product: Product) => {
    const firstActiveVariant = product.variants.find((v) => v.is_active && v.stock > 0);
    if (!firstActiveVariant) {
      notify('This product is currently out of stock.', 'error');
      return;
    }

    setAddingId(product.id);
    try {
      const cartToken = getCartToken(slug);
      const cart = await apiFetch<Cart>(`/storefront/${slug}/cart/items`, {
        method: 'POST',
        cartToken,
        body: JSON.stringify({
          product_variant_id: firstActiveVariant.id,
          quantity: 1,
        }),
      });
      setCartCount(cart.items.reduce((sum, i) => sum + i.quantity, 0));
      notify(`Added "${product.name}" to cart.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add to cart.', 'error');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <StorefrontHeader storeSlug={slug} storeName={store?.name || slug} cartCount={cartCount} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {error ? (
          <ErrorBanner message={error} onRetry={load} />
        ) : (
          <>
            {/* Store Hero */}
            <section className="rounded-2xl bg-slate-900 text-white p-6 sm:p-10">
              <div className="max-w-2xl space-y-2">
                <h1 className="text-2xl sm:text-3xl font-semibold">{store?.name || 'Storefront'}</h1>
                <p className="text-sm text-slate-300">
                  {store?.description || 'Welcome to our online store. Browse our catalog below.'}
                </p>
              </div>
            </section>

            {/* Filters */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => { setSelectedCategory(''); setProductPage(1); }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    selectedCategory === ''
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  All Products
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => { setSelectedCategory(c.slug); setProductPage(1); }}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      selectedCategory === c.slug
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setProductPage(1); }}
                    placeholder="Search products..."
                    className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs"
                  />
                </div>
                <select
                  value={sort}
                  onChange={(e) => { setSort(e.target.value); setProductPage(1); }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <option value="latest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : products.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200">
                <EmptyState
                  title="No products available"
                  description="Try clearing your search or category filter."
                  icon={<ShoppingBag className="h-6 w-6" />}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {products.map((product) => {
                  const firstVar = product.variants[0];
                  const rawPrice = Number(firstVar?.price ?? product.base_price);
                  const finalPrice = computeDiscountedPrice(
                    rawPrice,
                    product.discount_type,
                    product.discount_value
                  );
                  const hasDiscount = finalPrice < rawPrice;
                  const totalStock = product.variants.reduce((acc, v) => acc + v.stock, 0);

                  return (
                    <div
                      key={product.id}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:shadow-sm transition-shadow"
                    >
                      <Link href={`/store/${slug}/products/${product.slug}`} className="block">
                        <div className="aspect-4/3 bg-slate-100 flex items-center justify-center overflow-hidden">
                          {product.images[0] ? (
                            <img
                              src={product.images[0].url}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ShoppingBag className="h-10 w-10 text-slate-300" />
                          )}
                        </div>
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-slate-400">
                              {product.category?.name || 'General'}
                            </span>
                            {totalStock <= 0 ? (
                              <Badge tone="rose">Out of Stock</Badge>
                            ) : hasDiscount ? (
                              <Badge tone="emerald">Sale</Badge>
                            ) : null}
                          </div>
                          <h3 className="font-semibold text-slate-900 text-sm line-clamp-1">
                            {product.name}
                          </h3>
                          <div className="flex items-baseline gap-2">
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(finalPrice, store?.currency)}
                            </span>
                            {hasDiscount && (
                              <span className="text-xs text-slate-400 line-through tabular-nums">
                                {formatCurrency(rawPrice, store?.currency)}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                      <div className="px-4 pb-4 pt-1 flex gap-2">
                        <Button
                          size="sm"
                          className="w-full"
                          disabled={totalStock <= 0}
                          loading={addingId === product.id}
                          onClick={() => handleQuickAdd(product)}
                        >
                          {totalStock > 0 ? 'Add to Cart' : 'Out of Stock'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {productPagination && !loading && <PaginationControls currentPage={productPagination.current_page} lastPage={productPagination.last_page} total={productPagination.total} perPage={productPagination.per_page} onPageChange={setProductPage} />}
          </>
        )}
      </main>
    </div>
  );
}
