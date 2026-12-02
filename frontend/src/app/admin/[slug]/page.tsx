'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertTriangle, ArrowRight, Package, ShoppingBag, Users, DollarSign, CreditCard } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { Order, ProductVariant } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { useAuth, useStoreCurrency } from '@/lib/auth-context';

interface StoreDashboardData {
  kpis: {
    revenue: number;
    total_orders: number;
    pending_orders: number;
    active_products: number;
    total_customers: number;
    low_stock_count: number;
  };
  low_stock_variants: ProductVariant[];
  recent_orders: Order[];
  subscription: {
    plan: 'starter' | 'growth';
    product_limit: number;
    product_count: number;
    product_remaining: number;
    staff_limit: number;
    staff_count: number;
    staff_remaining: number;
  };
}

export default function StoreDashboardPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, hasStorePermission } = useAuth();
  const isStoreOwner = user?.store_memberships?.some((membership) => membership.store.slug === slug && membership.role === 'owner') ?? false;
  const currency = useStoreCurrency(slug);
  const [data, setData] = useState<StoreDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const canViewAnalytics = hasStorePermission(slug, 'analytics.view');
  const canManageOrders = hasStorePermission(slug, 'orders.manage');
  const canManageProducts = hasStorePermission(slug, 'products.manage');
  const canManageInventory = hasStorePermission(slug, 'inventory.manage');
  const canViewCustomers = hasStorePermission(slug, 'customers.view');
  const primarySection = canManageProducts ? 'products' : hasStorePermission(slug, 'categories.manage') ? 'categories' : canManageInventory ? 'inventory' : canManageOrders ? 'orders' : canViewCustomers ? 'customers' : canViewAnalytics ? 'analytics' : null;

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<StoreDashboardData>(`/stores/${slug}/dashboard`);
      setError(null);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Store Overview</h2>
            <p className="text-xs text-slate-500">A role-aware view of the store areas available to you.</p>
          </div>
          {primarySection && <Link
            href={`/admin/${slug}/${primarySection}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 hover:bg-slate-50 w-fit"
          >
            {primarySection === 'products' ? 'Manage Products' : primarySection === 'categories' ? 'Manage Categories' : primarySection === 'inventory' ? 'Manage Inventory' : primarySection === 'orders' ? 'Manage Orders' : primarySection === 'customers' ? 'View Customers' : 'View Analytics'} <ArrowRight className="h-3.5 w-3.5" />
          </Link>}
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        {loading || !data ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {canViewAnalytics && <Card className="p-5">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Paid Revenue</span>
                  <DollarSign className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
                  {formatCurrency(data.kpis.revenue, currency)}
                </p>
                <p className="text-xs text-slate-400 mt-1">{data.kpis.total_orders} total orders</p>
              </Card>}
              {canManageOrders && <Card className="p-5">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Pending Orders</span>
                  <ShoppingBag className="h-4 w-4 text-amber-600" />
                </div>
                <p className="text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
                  {data.kpis.pending_orders}
                </p>
                <p className="text-xs text-slate-400 mt-1">Awaiting payment or shipment</p>
              </Card>}
              {canManageProducts && <Card className="p-5">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Active Products</span>
                  <Package className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
                  {data.kpis.active_products}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {canManageInventory ? `${data.kpis.low_stock_count} low-stock alerts` : 'Catalog performance'}
                </p>
              </Card>}
              {canViewCustomers && <Card className="p-5">
                <div className="flex items-center justify-between text-slate-500 text-xs">
                  <span>Customers</span>
                  <Users className="h-4 w-4 text-slate-600" />
                </div>
                <p className="text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
                  {data.kpis.total_customers}
                </p>
                <p className="text-xs text-slate-400 mt-1">Store-scoped customer profiles</p>
              </Card>}
            </div>

            {isStoreOwner && <Card className="p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CreditCard className="h-4 w-4 text-[#256d85]" />
                    Paket {data.subscription.plan === 'growth' ? 'Growth' : 'Starter'}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Pemakaian kuota paket toko Anda.</p>
                </div>
                  <Link href="/pricing" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[#256d85] hover:underline">
                  Lihat paket <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {([
                  { label: 'Produk terdaftar', used: data.subscription.product_count, limit: data.subscription.product_limit, remaining: data.subscription.product_remaining },
                  { label: 'Staf tambahan', used: data.subscription.staff_count, limit: data.subscription.staff_limit, remaining: data.subscription.staff_remaining },
                ]).map((quota) => (
                  <div key={quota.label}>
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="font-medium text-slate-700">{quota.label}</span>
                      <span className="tabular-nums text-slate-500">{quota.used} / {quota.limit}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#256d85]" style={{ width: `${Math.min(100, quota.used / quota.limit * 100)}%` }} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">Sisa {quota.remaining} {quota.label.toLowerCase()}.</p>
                  </div>
                ))}
              </div>
            </Card>}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {canManageOrders && <Card className="lg:col-span-2">
                <CardHeader
                  title="Recent Orders"
                  action={
                    <Link href={`/admin/${slug}/orders`} className="text-xs font-medium text-indigo-600 hover:underline">
                      View all
                    </Link>
                  }
                />
                {data.recent_orders.length === 0 ? (
                  <EmptyState title="No orders yet" description="Orders placed on your storefront will appear here." />
                ) : (
                  <>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-5 py-3">Order</th>
                          <th className="px-5 py-3">Customer</th>
                          <th className="px-5 py-3">Total</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.recent_orders.map((o) => (
                          <tr key={o.id}>
                            <td className="px-5 py-3 font-mono text-xs font-medium">{o.order_number}</td>
                            <td className="px-5 py-3 text-xs">{o.customer?.name}</td>
                            <td className="px-5 py-3 font-medium tabular-nums">{formatCurrency(o.grand_total, currency)}</td>
                            <td className="px-5 py-3">
                              <Badge status={o.status}>{o.status.replace('_', ' ')}</Badge>
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(o.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="divide-y divide-[#dce3e4] sm:hidden">
                    {data.recent_orders.map((order) => <article key={order.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-sm font-medium text-[#17324d]">{order.order_number}</p><p className="text-sm text-[#66727b]">{order.customer?.name}</p></div><span className="text-sm font-semibold tabular-nums">{formatCurrency(order.grand_total, currency)}</span></div>
                      <div className="flex items-center justify-between"><Badge status={order.status}>{order.status.replace('_', ' ')}</Badge><span className="text-sm text-[#66727b]">{formatDateTime(order.created_at)}</span></div>
                    </article>)}
                  </div>
                  </>
                )}
              </Card>}

              {canManageInventory && <Card>
                <CardHeader
                  title="Low Stock Alerts"
                  action={
                    <Link href={`/admin/${slug}/inventory`} className="text-xs font-medium text-indigo-600 hover:underline">
                      Restock
                    </Link>
                  }
                />
                {data.low_stock_variants.length === 0 ? (
                  <EmptyState title="Stock levels healthy" description="No SKUs are below their threshold." />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.low_stock_variants.map((v) => (
                      <div key={v.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 truncate">
                            {v.product?.name} — {v.name}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400">{v.sku}</p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 px-2.5 py-0.5 text-xs font-semibold tabular-nums shrink-0">
                          <AlertTriangle className="h-3 w-3" /> {v.stock}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>}
              {!canManageOrders && !canManageInventory && !canViewAnalytics && !canManageProducts && !canViewCustomers && (
                <Card className="lg:col-span-3 p-8 text-center">
                  <h3 className="font-semibold text-slate-900">Welcome to your store</h3>
                  <p className="mt-2 text-sm text-slate-500">Your account does not have dashboard permissions yet. Ask the store owner to grant access to the areas you need.</p>
                </Card>
              )}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
