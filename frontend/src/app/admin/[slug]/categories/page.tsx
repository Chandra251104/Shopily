'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Edit2, Plus, Search, Tags, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import { Category } from '@/lib/types';

interface CategoryDraft {
  name: string;
  slug: string;
  parent_id: string;
  description: string;
  is_active: boolean;
}

const emptyDraft: CategoryDraft = { name: '', slug: '', parent_id: '', description: '', is_active: true };

export default function CategoriesPage() {
  const { slug } = useParams<{ slug: string }>();
  const { notify } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await apiFetch<Category[]>(`/stores/${slug}/categories`);
      setCategories(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { void load(); }, [load]);

  const visibleCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return categories;
    return categories.filter((category) =>
      [category.name, category.slug, category.description || ''].some((value) => value.toLowerCase().includes(query))
    );
  }, [categories, search]);

  const descendantIds = useMemo(() => {
    const descendants = new Set<number>();
    if (!editing) return descendants;
    let changed = true;
    while (changed) {
      changed = false;
      categories.forEach((category) => {
        if (category.parent_id && (category.parent_id === editing.id || descendants.has(category.parent_id)) && !descendants.has(category.id)) {
          descendants.add(category.id);
          changed = true;
        }
      });
    }
    return descendants;
  }, [categories, editing]);

  const openCreate = () => {
    setEditing(null);
    setDraft(emptyDraft);
    setModalOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setDraft({
      name: category.name,
      slug: category.slug,
      parent_id: category.parent_id ? String(category.parent_id) : '',
      description: category.description || '',
      is_active: category.is_active,
    });
    setModalOpen(true);
  };

  const saveCategory = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        slug: draft.slug.trim() || undefined,
        parent_id: draft.parent_id ? Number(draft.parent_id) : null,
        description: draft.description.trim() || null,
        is_active: draft.is_active,
      };
      await apiFetch(`/stores/${slug}/categories${editing ? `/${editing.id}` : ''}`, {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      notify(editing ? 'Category updated.' : 'Category created.');
      setModalOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}/categories/${deleteTarget.id}`, { method: 'DELETE' });
      notify('Category deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-indigo-600">Catalog</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">Categories</h2>
            <p className="mt-1 text-sm text-slate-500">Organize products into storefront collections and manage their visibility.</p>
          </div>
          <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add category</Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4"><p className="text-xs text-slate-500">Total categories</p><p className="mt-1 text-2xl font-semibold">{categories.length}</p></Card>
          <Card className="p-4"><p className="text-xs text-slate-500">Visible in storefront</p><p className="mt-1 text-2xl font-semibold">{categories.filter((item) => item.is_active).length}</p></Card>
          <Card className="p-4"><p className="text-xs text-slate-500">Products assigned</p><p className="mt-1 text-2xl font-semibold">{categories.reduce((sum, item) => sum + (item.products_count || 0), 0)}</p></Card>
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void load()} />}

        <Card>
          <CardHeader title="Category directory" action={<span className="text-xs text-slate-400">{visibleCategories.length} shown</span>} />
          <div className="border-b border-slate-100 p-4">
            <label className="relative block max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search categories" className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm" />
            </label>
          </div>
          {loading ? <div className="p-5"><LoadingSkeleton rows={4} /></div> : visibleCategories.length === 0 ? (
            <EmptyState icon={<Tags className="h-6 w-6" />} title={search ? 'No matching categories' : 'No categories yet'} description={search ? 'Try another search term.' : 'Create categories to make your catalog easier to browse.'} action={!search ? <Button onClick={openCreate}>Create first category</Button> : undefined} />
          ) : (
            <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Category</th><th className="px-5 py-3">Parent</th><th className="px-5 py-3">Products</th><th className="px-5 py-3">Visibility</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleCategories.map((category) => {
                    const parent = categories.find((item) => item.id === category.parent_id);
                    return <tr key={category.id}>
                      <td className="px-5 py-4"><p className="font-medium text-slate-900">{category.name}</p><p className="mt-0.5 font-mono text-xs text-slate-400">/{category.slug}</p>{category.description && <p className="mt-1 max-w-md text-xs text-slate-500">{category.description}</p>}</td>
                      <td className="px-5 py-4 text-xs text-slate-600">{parent?.name || '—'}</td>
                      <td className="px-5 py-4 tabular-nums text-slate-700">{category.products_count ?? 0}</td>
                      <td className="px-5 py-4"><Badge status={category.is_active ? 'active' : 'disabled'}>{category.is_active ? 'Active' : 'Hidden'}</Badge></td>
                      <td className="px-5 py-4"><div className="flex justify-end gap-1"><button onClick={() => openEdit(category)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`Edit ${category.name}`}><Edit2 className="h-4 w-4" /></button><button onClick={() => setDeleteTarget(category)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50" aria-label={`Delete ${category.name}`}><Trash2 className="h-4 w-4" /></button></div></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#dce3e4] sm:hidden">
              {visibleCategories.map((category) => {
                const parent = categories.find((item) => item.id === category.parent_id);
                return <article key={category.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-[#17324d]">{category.name}</h3><p className="text-sm text-[#66727b]">{parent ? `Subkategori dari ${parent.name}` : 'Kategori utama'}</p></div><Badge status={category.is_active ? 'active' : 'disabled'}>{category.is_active ? 'Tampil' : 'Disembunyikan'}</Badge></div>
                  <p className="text-sm text-[#536874]">{category.products_count ?? 0} produk</p>
                  <div className="flex gap-2"><Button className="min-h-11 flex-1" variant="secondary" onClick={() => openEdit(category)}>Ubah kategori</Button><Button className="min-h-11 flex-1" variant="danger" onClick={() => setDeleteTarget(category)}>Hapus</Button></div>
                </article>;
              })}
            </div>
            </>
          )}
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit category' : 'Create category'} description="Changes are saved to this store's catalog.">
        <form onSubmit={saveCategory} className="space-y-4">
          <label className="block text-xs font-medium text-slate-700">Name<input required maxLength={150} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="block text-xs font-medium text-slate-700">Slug <span className="font-normal text-slate-400">(leave blank to generate)</span><input maxLength={150} pattern="[A-Za-z0-9_-]*" value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="block text-xs font-medium text-slate-700">Parent category<select value={draft.parent_id} onChange={(event) => setDraft({ ...draft, parent_id: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">No parent</option>{categories.filter((item) => item.id !== editing?.id && !descendantIds.has(item.id)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="block text-xs font-medium text-slate-700">Description<textarea maxLength={1000} rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} /> Show this category on the storefront</label>
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" loading={saving}>{editing ? 'Save changes' : 'Create category'}</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={() => void deleteCategory()} loading={saving} title="Delete category" message={`Delete “${deleteTarget?.name}”? Products in this category may become uncategorized.`} confirmLabel="Delete category" />
    </AdminShell>
  );
}
