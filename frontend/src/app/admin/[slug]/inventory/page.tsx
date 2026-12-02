'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertTriangle, SlidersHorizontal, History } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import { formatDateTime } from '@/lib/format';
import { InventoryMovement, Paginated, ProductVariant } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { PaginationControls } from '@/components/ui/PaginationControls';

export default function InventoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const { notify } = useToast();

  const [tab, setTab] = useState<'stock' | 'movements'>('stock');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pick<Paginated<ProductVariant>, 'current_page' | 'last_page' | 'per_page' | 'total'> | null>(null);

  const [adjustTarget, setAdjustTarget] = useState<ProductVariant | null>(null);
  const [qtyChange, setQtyChange] = useState('5');
  const [adjType, setAdjType] = useState<'restock' | 'adjustment' | 'return'>('restock');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      if (tab === 'stock') {
        const res = await apiFetch<Paginated<ProductVariant>>(
          `/stores/${slug}/inventory?low_stock_only=${lowStockOnly ? 1 : 0}&q=${encodeURIComponent(search)}&page=${page}`
        );
        setVariants(res.data);
        setError(null);
        setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
      } else {
        const res = await apiFetch<Paginated<InventoryMovement>>(`/stores/${slug}/inventory/movements?page=${page}`);
        setMovements(res.data);
        setError(null);
        setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [slug, tab, lowStockOnly, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}/inventory/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          product_variant_id: adjustTarget.id,
          quantity_change: Number(qtyChange),
          type: adjType,
          notes,
        }),
      });
      notify('Stock adjusted.');
      setAdjustTarget(null);
      setNotes('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Adjustment rejected.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Inventory Management</h2>
            <p className="text-xs text-slate-500">
              Real-time SKU stock levels, negative-stock protection, and full movement history.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={tab === 'stock' ? 'primary' : 'secondary'}
              onClick={() => { setTab('stock'); setPage(1); }}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Stock Levels
            </Button>
            <Button
              size="sm"
              variant={tab === 'movements' ? 'primary' : 'secondary'}
              onClick={() => { setTab('movements'); setPage(1); }}
            >
              <History className="h-3.5 w-3.5" /> Movement History
            </Button>
          </div>
        </div>

        {tab === 'stock' && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search product or SKU" className="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={lowStockOnly} onChange={(e) => { setLowStockOnly(e.target.checked); setPage(1); }} className="rounded border-slate-300" />
              Show low-stock SKUs only
            </label>
          </div>
        )}

        {error && <ErrorBanner message={error} onRetry={load} />}

        <Card>
          {loading ? (
            <div className="p-5">
              <LoadingSkeleton rows={4} />
            </div>
          ) : tab === 'stock' ? (
            variants.length === 0 ? (
              <EmptyState title="No inventory items" description="No SKUs match the selected filter." />
            ) : (
              <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3">Product / Variant</th>
                      <th className="px-5 py-3">SKU</th>
                      <th className="px-5 py-3">Stock</th>
                      <th className="px-5 py-3">Alert Threshold</th>
                      <th className="px-5 py-3 text-right">Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {variants.map((v) => {
                      const low = v.stock <= v.low_stock_threshold;
                      return (
                        <tr key={v.id}>
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{v.product?.name}</p>
                            <p className="text-xs text-slate-500">{v.name}</p>
                          </td>
                          <td className="px-5 py-3 font-mono text-xs">{v.sku}</td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold tabular-nums">{v.stock}</span>
                              {low && (
                                <Badge tone="amber">
                                  <AlertTriangle className="h-3 w-3 mr-1" /> Low
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3 text-xs tabular-nums text-slate-500">
                            {v.low_stock_threshold}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setAdjustTarget(v);
                                setQtyChange('5');
                              }}
                            >
                              Adjust Stock
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-[#dce3e4] sm:hidden">
                {variants.map((variant) => {
                  const low = variant.stock <= variant.low_stock_threshold;
                  return <article key={variant.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-[#17324d]">{variant.product?.name}</h3><p className="text-sm text-[#66727b]">{variant.name} · {variant.sku}</p></div>{low && <Badge tone="amber">Stok menipis</Badge>}</div>
                    <p className="text-sm text-[#536874]">Stok <strong className="text-base tabular-nums text-[#17324d]">{variant.stock}</strong> · Batas pengingat {variant.low_stock_threshold}</p>
                    <Button className="min-h-11 w-full" variant="secondary" onClick={() => { setAdjustTarget(variant); setQtyChange('5'); }}>Ubah stok</Button>
                  </article>;
                })}
              </div>
              </>
            )
          ) : movements.length === 0 ? (
            <EmptyState title="No movements recorded" description="Stock adjustments and sales appear here." />
          ) : (
            <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">SKU / Product</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Change</th>
                    <th className="px-5 py-3">Before → After</th>
                    <th className="px-5 py-3">Notes / Actor</th>
                    <th className="px-5 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-xs text-slate-900">{m.variant?.product?.name}</p>
                        <p className="text-[11px] font-mono text-slate-400">{m.variant?.sku}</p>
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone="slate">{m.type}</Badge>
                      </td>
                      <td
                        className={`px-5 py-3 font-semibold tabular-nums ${
                          m.quantity_change >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                      </td>
                      <td className="px-5 py-3 text-xs tabular-nums text-slate-600">
                        {m.stock_before} → <span className="font-semibold text-slate-900">{m.stock_after}</span>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        <p>{m.notes || '-'}</p>
                        {m.user && <p className="text-[11px] text-slate-400">by {m.user.name}</p>}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(m.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#dce3e4] sm:hidden">
              {movements.map((movement) => <article key={movement.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-[#17324d]">{movement.variant?.product?.name}</h3><p className="text-sm text-[#66727b]">{movement.variant?.sku}</p></div><Badge tone="slate">{movement.type}</Badge></div>
                <p className={`text-base font-semibold tabular-nums ${movement.quantity_change >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{movement.quantity_change >= 0 ? '+' : ''}{movement.quantity_change} · {movement.stock_before} → {movement.stock_after}</p>
                <p className="text-sm text-[#66727b]">{movement.notes || 'Tanpa catatan'} · {formatDateTime(movement.created_at)}</p>
              </article>)}
            </div>
            </>
          )}
          {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
        </Card>
      </div>

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Stock"
        description={
          adjustTarget
            ? `${adjustTarget.product?.name} (${adjustTarget.sku}) — Current stock: ${adjustTarget.stock}`
            : ''
        }
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as 'restock' | 'adjustment' | 'return')}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="restock">Restock (+)</option>
                <option value="return">Customer Return (+)</option>
                <option value="adjustment">Manual Adjustment (+/-)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity Change</label>
              <input
                type="number"
                required
                value={qtyChange}
                onChange={(e) => setQtyChange(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason / Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Supplier restock batch #12"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Apply Adjustment
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}
