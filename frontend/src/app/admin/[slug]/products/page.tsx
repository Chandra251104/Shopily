'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { Plus, Trash2, Edit2, Tag, Upload, Images } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import { formatCurrency } from '@/lib/format';
import { Category, Paginated, Product } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { useAuth } from '@/lib/auth-context';
import { useStoreCurrency } from '@/lib/auth-context';
import { PaginationControls } from '@/components/ui/PaginationControls';

interface VariantDraft {
  id?: number;
  name: string;
  sku: string;
  price: string;
  stock: string;
  is_active: boolean;
}

export default function ProductsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { hasStorePermission } = useAuth();
  const currency = useStoreCurrency(slug);
  const { notify } = useToast();
  const canManageCategories = hasStorePermission(slug, 'categories.manage');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pick<Paginated<Product>, 'current_page' | 'last_page' | 'per_page' | 'total'> | null>(null);

  // Product modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category_id: '',
    description: '',
    status: 'active',
    base_price: '',
    discount_type: 'none',
    discount_value: '0',
  });
  const [variants, setVariants] = useState<VariantDraft[]>([
    { name: 'Default', sku: '', price: '', stock: '10', is_active: true },
  ]);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'product' | 'category'; id: number; name: string } | null>(null);
  const [imageProduct, setImageProduct] = useState<Product | null>(null);
  const [imageDeleteTarget, setImageDeleteTarget] = useState<{ productId: number; imageId: number; name: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (search.trim()) params.set('q', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (categoryFilter) params.set('category_id', categoryFilter);
      const [prodRes, catRes] = await Promise.all([
        apiFetch<Paginated<Product>>(`/stores/${slug}/products?${params.toString()}`),
        apiFetch<Category[]>(`/stores/${slug}/categories`),
      ]);
      setProducts(prodRes.data);
      setError(null);
      setPagination({ current_page: prodRes.current_page, last_page: prodRes.last_page, per_page: prodRes.per_page, total: prodRes.total });
      setCategories(catRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load catalog.');
    } finally {
      setLoading(false);
    }
  }, [slug, search, statusFilter, categoryFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateProduct = () => {
    setEditing(null);
    setForm({
      name: '',
      category_id: '',
      description: '',
      status: 'active',
      base_price: '',
      discount_type: 'none',
      discount_value: '0',
    });
    setVariants([{ name: 'Default', sku: '', price: '', stock: '10', is_active: true }]);
    setModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      category_id: p.category_id ? String(p.category_id) : '',
      description: p.description || '',
      status: p.status,
      base_price: String(p.base_price),
      discount_type: p.discount_type,
      discount_value: String(p.discount_value),
    });
    setVariants(
      p.variants.map((v) => ({
        id: v.id,
        name: v.name,
        sku: v.sku,
        price: String(v.price),
        stock: String(v.stock),
        is_active: v.is_active,
      }))
    );
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        category_id: form.category_id ? Number(form.category_id) : null,
        description: form.description,
        status: form.status,
        base_price: Number(form.base_price),
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value || 0),
        variants: variants.map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          name: v.name || 'Default',
          sku: v.sku,
          price: Number(v.price || form.base_price),
          stock: Number(v.stock || 0),
          is_active: v.is_active,
        })),
      };

      if (editing) {
        await apiFetch(`/stores/${slug}/products/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Product updated.');
      } else {
        await apiFetch(`/stores/${slug}/products`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Product created.');
      }

      setModalOpen(false);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (productId: number, file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      await apiFetch(`/stores/${slug}/products/${productId}/images`, {
        method: 'POST',
        body: fd,
      });
      notify('Image uploaded.');
      await load();
      if (imageProduct?.id === productId) {
        setImageProduct(await apiFetch<Product>(`/stores/${slug}/products/${productId}`));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to upload image.', 'error');
    }
  };

  const handleImageDelete = async () => {
    if (!imageDeleteTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}/products/${imageDeleteTarget.productId}/images/${imageDeleteTarget.imageId}`, { method: 'DELETE' });
      notify('Product image removed.');
      setImageDeleteTarget(null);
      await load();
      const updated = await apiFetch<Product>(`/stores/${slug}/products/${imageDeleteTarget.productId}`);
      setImageProduct(updated);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove image.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}/categories`, {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc }),
      });
      notify('Category created.');
      setCatName('');
      setCatDesc('');
      setCatModalOpen(false);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const endpoint =
        deleteTarget.kind === 'product'
          ? `/stores/${slug}/products/${deleteTarget.id}`
          : `/stores/${slug}/categories/${deleteTarget.id}`;
      await apiFetch(endpoint, { method: 'DELETE' });
      notify(`${deleteTarget.kind} deleted.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Products & Categories</h2>
            <p className="text-xs text-slate-500">Manage SKUs, variants, discounts, and product photos.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManageCategories && <Button variant="secondary" size="sm" onClick={() => setCatModalOpen(true)}>
              <Tag className="h-3.5 w-3.5" /> New Category
            </Button>}
            <Button size="sm" onClick={openCreateProduct}>
              <Plus className="h-3.5 w-3.5" /> Add Product
            </Button>
          </div>
        </div>

        {/* Categories bar */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Categories:</span>
          {categories.length === 0 ? (
            <span className="text-xs text-slate-400">None yet</span>
          ) : (
            categories.map((cat) => (
              <span
                key={cat.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs text-slate-700"
              >
                {cat.name}
                <span className="text-slate-400">({cat.products_count ?? 0})</span>
                {canManageCategories && <button
                  onClick={() => setDeleteTarget({ kind: 'category', id: cat.id, name: cat.name })}
                  className="text-slate-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                  aria-label={`Delete ${cat.name}`}
                >
                  ×
                </button>}
              </span>
            ))
          )}
        </div>

        {/* Search */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search product name or SKU..."
            className="w-full sm:max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          />
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">All statuses</option><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select>
          <select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        <Card>
          {loading ? (
            <div className="p-5">
              <LoadingSkeleton rows={4} />
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              title="No products found"
              description="Add your first product with SKU, variants, and stock."
              action={<Button onClick={openCreateProduct}>Add Product</Button>}
            />
          ) : (
            <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Price / Discount</th>
                    <th className="px-5 py-3">Variants & Stock</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => {
                    const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
                    return (
                      <tr key={p.id}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            {p.images[0] ? (
                              <div className="relative h-10 w-10 overflow-hidden rounded-lg border border-slate-200"><Image src={p.images[0].url} alt={p.name} fill sizes="40px" className="object-cover" /></div>
                            ) : (
                              <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">
                                IMG
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-slate-900">{p.name}</p>
                              <p className="text-xs font-mono text-slate-400">{p.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600">{p.category?.name || 'Uncategorized'}</td>
                        <td className="px-5 py-3 tabular-nums">
                          <p className="font-medium text-slate-900">{formatCurrency(p.base_price, currency)}</p>
                          {p.discount_type !== 'none' && Number(p.discount_value) > 0 && (
                            <p className="text-[11px] text-emerald-600">
                              Discount:{' '}
                              {p.discount_type === 'percentage'
                                ? `${p.discount_value}%`
                                : formatCurrency(p.discount_value, currency)}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3 text-xs">
                          <p className="font-medium tabular-nums">{totalStock} in stock</p>
                          <p className="text-slate-400">{p.variants.length} variant(s)</p>
                        </td>
                        <td className="px-5 py-3">
                          <Badge status={p.status}>{p.status}</Badge>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <label className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" title="Upload image">
                              <Upload className="h-4 w-4" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleImageUpload(p.id, e.target.files?.[0])}
                              />
                            </label>
                            <button onClick={() => setImageProduct(p)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" title="Manage images" aria-label={`Manage images for ${p.name}`}>
                              <Images className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openEditProduct(p)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                              title="Edit"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ kind: 'product', id: p.id, name: p.name })}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#dce3e4] sm:hidden">
              {products.map((product) => {
                const stock = product.variants.reduce((total, variant) => total + variant.stock, 0);
                return <article key={product.id} className="flex gap-3 p-4">
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#edf0ec]">
                    {product.images[0] ? <Image src={product.images[0].url} alt={product.name} fill sizes="80px" className="object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-slate-400">Foto</div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2"><h3 className="text-base font-semibold text-[#17324d]">{product.name}</h3><Badge status={product.status}>{product.status}</Badge></div>
                    <p className="mt-1 text-base font-semibold tabular-nums text-[#256d85]">{formatCurrency(product.base_price, currency)}</p>
                    <p className="mt-1 text-sm text-[#66727b]">{stock} stok · {product.variants.length} varian</p>
                    <div className="mt-2 flex gap-1">
                      <button onClick={() => setImageProduct(product)} aria-label={`Kelola foto ${product.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><Images className="h-4 w-4" /></button>
                      <button onClick={() => openEditProduct(product)} aria-label={`Ubah ${product.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><Edit2 className="h-4 w-4" /></button>
                      <button onClick={() => setDeleteTarget({ kind: 'product', id: product.id, name: product.name })} aria-label={`Hapus ${product.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </article>;
              })}
            </div>
            </>
          )}
          {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
        </Card>
      </div>

      {/* Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add Product'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Product Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Base Price</label>
              <input
                type="number"
                min={0}
                required
                value={form.base_price}
                onChange={(e) => setForm({ ...form, base_price: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Discount Type</label>
              <select
                value={form.discount_type}
                onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="none">None</option>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Discount Value</label>
              <input
                type="number"
                min={0}
                value={form.discount_value}
                onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Variants & SKUs</span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setVariants([...variants, { name: '', sku: '', price: form.base_price, stock: '0', is_active: true }])
                }
              >
                + Add Variant
              </Button>
            </div>
            {variants.map((v, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  required
                  placeholder="Variant (e.g. Size L)"
                  value={v.name}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx].name = e.target.value;
                    setVariants(next);
                  }}
                  className="col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <input
                  required
                  placeholder="SKU"
                  value={v.sku}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx].sku = e.target.value;
                    setVariants(next);
                  }}
                  className="col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
                <input
                  type="number"
                  required
                  placeholder="Price"
                  value={v.price}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx].price = e.target.value;
                    setVariants(next);
                  }}
                  className="col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  disabled={Boolean(v.id)}
                  placeholder="Stock"
                  value={v.stock}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx].stock = e.target.value;
                    setVariants(next);
                  }}
                  className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                />
                <label className="col-span-7 flex items-center gap-2 text-xs text-slate-600">
                  <input type="checkbox" checked={v.is_active} onChange={(e) => { const next = [...variants]; next[idx].is_active = e.target.checked; setVariants(next); }} />
                  Available in storefront
                </label>
                {!v.id && variants.length > 1 && <button type="button" onClick={() => setVariants(variants.filter((_, variantIndex) => variantIndex !== idx))} className="col-span-5 text-right text-xs text-rose-600 hover:underline">Remove new variant</button>}
              </div>
            ))}
            {editing && (
              <p className="text-[11px] text-slate-400">
                Existing variant stock is adjusted via the Inventory page for full audit tracking.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(imageProduct)} onClose={() => setImageProduct(null)} title={`Product images${imageProduct ? ` · ${imageProduct.name}` : ''}`} description="Upload and remove storefront photos." maxWidth="max-w-2xl">
        {imageProduct && <div className="space-y-4">
          {imageProduct.images.length === 0 ? <EmptyState title="No product images" description="Upload an image from the product list to add a storefront photo." /> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {imageProduct.images.map((image) => <div key={image.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <Image src={image.url} alt={image.alt_text || imageProduct.name} width={480} height={480} unoptimized className="aspect-square w-full object-cover" />
                <div className="flex items-center justify-between p-2"><span className="truncate text-[11px] text-slate-500">{image.is_primary ? 'Primary image' : image.alt_text || 'Product image'}</span><button onClick={() => setImageDeleteTarget({ productId: imageProduct.id, imageId: image.id, name: image.alt_text || imageProduct.name })} className="rounded p-1 text-rose-500 hover:bg-rose-50" aria-label="Remove image"><Trash2 className="h-3.5 w-3.5" /></button></div>
              </div>)}
            </div>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"><Upload className="h-3.5 w-3.5" /> Upload image<input type="file" accept="image/*" className="hidden" onChange={(event) => { void handleImageUpload(imageProduct.id, event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>
        </div>}
      </Modal>

      <ConfirmDialog open={Boolean(imageDeleteTarget)} onClose={() => setImageDeleteTarget(null)} onConfirm={() => void handleImageDelete()} loading={saving} title="Remove product image" message={`Remove the image “${imageDeleteTarget?.name}” from this product?`} confirmLabel="Remove image" />

      {/* Category Modal */}
      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="New Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category Name</label>
            <input
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Category
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={executeDelete}
        loading={saving}
        title={`Delete ${deleteTarget?.kind ?? ''}`}
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
      />
    </AdminShell>
  );
}
