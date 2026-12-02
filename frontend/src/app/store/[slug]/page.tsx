'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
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
      setError(err instanceof Error ? err.message : 'Etalase toko belum dapat dimuat.');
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
      notify('Produk sedang habis.', 'error');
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
      notify(`${product.name} ditambahkan ke keranjang.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Produk belum dapat ditambahkan.', 'error');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <StorefrontHeader storeSlug={slug} storeName={store?.name || slug} cartCount={cartCount} />

      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-8 overflow-x-clip px-4 py-8 sm:px-6">
        {error ? (
          <ErrorBanner message={error} onRetry={load} />
        ) : (
          <>
            {/* Store Hero */}
            <section className="border-b border-[#dce3e4] bg-[#e8f0ed] px-5 py-7 sm:px-8 sm:py-10">
              <div className="max-w-2xl space-y-2">
                <p className="text-sm font-medium text-[#256d85]">Etalase toko</p>
                <h1 className="text-2xl font-semibold tracking-tight text-[#17324d] sm:text-3xl">{store?.name || 'Toko'}</h1>
                <p className="text-base leading-6 text-[#536874]">
                  {store?.description || 'Lihat produk pilihan toko ini.'}
                </p>
              </div>
            </section>

            {/* Filters */}
            <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex max-w-full flex-wrap items-center gap-2">
                <button
                  onClick={() => { setSelectedCategory(''); setProductPage(1); }}
                  className={`min-h-11 px-3 py-2 rounded-full text-sm font-medium cursor-pointer transition-colors ${
                    selectedCategory === ''
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Semua produk
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => { setSelectedCategory(c.slug); setProductPage(1); }}
                    className={`min-h-11 px-3 py-2 rounded-full text-sm font-medium cursor-pointer transition-colors ${
                      selectedCategory === c.slug
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row md:w-auto">
                <div className="relative w-full min-w-0 flex-1 sm:w-56">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setProductPage(1); }}
                    placeholder="Cari produk"
                    className="min-h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-base"
                  />
                </div>
                <select
                  value={sort}
                  onChange={(e) => { setSort(e.target.value); setProductPage(1); }}
                  className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-base sm:w-48"
                >
                  <option value="latest">Terbaru</option>
                  <option value="price_asc">Harga terendah</option>
                  <option value="price_desc">Harga tertinggi</option>
                </select>
              </div>
            </div>

            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : products.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200">
                <EmptyState
                  title="Belum ada produk"
                  description="Coba ubah pencarian atau pilihan kategori."
                  icon={<ShoppingBag className="h-6 w-6" />}
                />
              </div>
            ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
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
                      className="flex flex-col justify-between overflow-hidden border-b border-[#dce3e4] bg-white"
                    >
                      <Link href={`/store/${slug}/products/${product.slug}`} className="block">
                        <div className="relative aspect-4/3 bg-slate-100 flex items-center justify-center overflow-hidden">
                          {product.images[0] ? (
                            <Image src={product.images[0].url} alt={product.name} fill unoptimized sizes="(max-width: 639px) 48vw, (max-width: 1023px) 46vw, 31vw" className="object-cover" />
                          ) : (
                            <ShoppingBag className="h-10 w-10 text-slate-300" />
                          )}
                        </div>
                        <div className="space-y-1.5 p-3 sm:p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-500">
                              {product.category?.name || 'Umum'}
                            </span>
                            {totalStock <= 0 ? (
                              <Badge tone="rose">Stok habis</Badge>
                            ) : hasDiscount ? (
                              <Badge tone="emerald">Sale</Badge>
                            ) : null}
                          </div>
                          <h3 className="line-clamp-1 text-base font-semibold text-slate-900">
                            {product.name}
                          </h3>
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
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
                      <div className="px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
                        <Button
                          size="md"
                          className="min-h-11 w-full"
                          disabled={totalStock <= 0}
                          loading={addingId === product.id}
                          onClick={() => handleQuickAdd(product)}
                        >
                          {totalStock > 0 ? 'Tambah ke keranjang' : 'Stok habis'}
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
