'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Store as StoreIcon,
  Users,
  CreditCard,
  Activity,
  Settings,
  LogOut,
  LayoutDashboard,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { formatDateTime } from '@/lib/format';
import { Paginated, Payment, StoreSummary, User } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/Modal';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';
import { PaginationControls } from '@/components/ui/PaginationControls';

type Tab = 'overview' | 'stores' | 'users' | 'transactions' | 'activity' | 'settings';

interface PlatformDashboardData {
  kpis: {
    total_stores: number;
    active_stores: number;
    suspended_stores: number;
    deactivated_stores: number;
    total_users: number;
    active_users: number;
    total_orders: number;
    paid_orders: number;
    total_gmv: number;
  };
  recent_stores: StoreSummary[];
  recent_transactions: Payment[];
}

interface ActivityEntry {
  id: number;
  action: string;
  actor_role?: string;
  created_at: string;
  store?: { name: string; slug: string } | null;
  user?: { name: string; email: string } | null;
}

interface SettingRow {
  id: number;
  key: string;
  value: unknown;
  description?: string;
}

export default function PlatformAdminPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState<{ current_page: number; last_page: number; per_page: number; total: number } | null>(null);

  const [dashboard, setDashboard] = useState<PlatformDashboardData | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [transactions, setTransactions] = useState<Payment[]>([]);
  const [logs, setLogs] = useState<ActivityEntry[]>([]);
  const [settings, setSettings] = useState<SettingRow[]>([]);

  const [pendingAction, setPendingAction] = useState<{
    kind: 'store' | 'user';
    idOrSlug: string | number;
    label: string;
    nextStatus: 'active' | 'suspended' | 'deactivated';
  } | null>(null);
  const [mutating, setMutating] = useState(false);
  const [platformNameInput, setPlatformNameInput] = useState('Shopily Commerce Cloud');

  const loadTabData = useCallback(async () => {
    try {
      if (tab === 'overview') {
        const d = await apiFetch<PlatformDashboardData>('/platform/dashboard');
        setDashboard(d);
        setError(null);
        setPagination(null);
      } else if (tab === 'stores') {
        const params = new URLSearchParams({ page: String(page) });
        if (search.trim()) params.set('q', search.trim());
        const res = await apiFetch<Paginated<StoreSummary>>(`/platform/stores?${params}`);
        setStores(res.data);
        setError(null);
        setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
      } else if (tab === 'users') {
        const params = new URLSearchParams({ page: String(page) });
        if (search.trim()) params.set('q', search.trim());
        const res = await apiFetch<Paginated<User>>(`/platform/users?${params}`);
        setUsers(res.data);
        setError(null);
        setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
      } else if (tab === 'transactions') {
        const params = new URLSearchParams({ page: String(page) });
        if (search.trim()) params.set('q', search.trim());
        const res = await apiFetch<Paginated<Payment>>(`/platform/transactions?${params}`);
        setTransactions(res.data);
        setError(null);
        setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
      } else if (tab === 'activity') {
        const params = new URLSearchParams({ page: String(page) });
        if (search.trim()) params.set('action', search.trim());
        const res = await apiFetch<Paginated<ActivityEntry>>(`/platform/activity-logs?${params}`);
        setLogs(res.data);
        setError(null);
        setPagination({ current_page: res.current_page, last_page: res.last_page, per_page: res.per_page, total: res.total });
      } else if (tab === 'settings') {
        const res = await apiFetch<SettingRow[]>('/platform/settings');
        setSettings(res);
        setError(null);
        setPagination(null);
        const found = res.find((s) => s.key === 'platform_name');
        if (found && typeof found.value === 'string') {
          setPlatformNameInput(found.value);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform data.');
    } finally {
      setLoading(false);
    }
  }, [tab, page, search]);

  useEffect(() => {
    if (!authLoading && user?.is_platform_admin) {
      loadTabData();
    }
  }, [authLoading, user, loadTabData]);

  if (!authLoading && (!user || !user.is_platform_admin)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <Card className="max-w-md w-full p-6 text-center space-y-4">
          <ShieldCheck className="h-10 w-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">Platform Admin Access Required</h2>
          <p className="text-xs text-slate-500">
            Only Super Administrators can access platform-level controls.
          </p>
          <div className="flex justify-center gap-2">
            <Link href="/platform/login">
              <Button size="sm">Masuk admin platform</Button>
            </Link>
            <Link href="/">
              <Button size="sm" variant="secondary">Back Home</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const executeStatusChange = async () => {
    if (!pendingAction) return;
    setMutating(true);
    try {
      if (pendingAction.kind === 'store') {
        await apiFetch(`/platform/stores/${pendingAction.idOrSlug}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: pendingAction.nextStatus }),
        });
      } else {
        await apiFetch(`/platform/users/${pendingAction.idOrSlug}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: pendingAction.nextStatus }),
        });
      }
      notify(`Updated ${pendingAction.label} to ${pendingAction.nextStatus}.`);
      setPendingAction(null);
      loadTabData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    } finally {
      setMutating(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMutating(true);
    try {
      await apiFetch('/platform/settings', {
        method: 'PUT',
        body: JSON.stringify({
          settings: [
            {
              key: 'platform_name',
              value: platformNameInput,
              description: 'Global SaaS brand name',
            },
          ],
        }),
      });
      notify('Platform settings saved.');
      loadTabData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setMutating(false);
    }
  };

  const navTabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'stores', label: 'Stores', icon: StoreIcon },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: CreditCard },
    { id: 'activity', label: 'Activity Logs', icon: Activity },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="hidden w-60 border-r-[3px] border-[#111111] bg-white text-[#111111] md:flex md:flex-col">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b-[3px] border-[#111111]">
          <ShieldCheck className="h-4 w-4 text-[#111111]" />
          <div>
            <p className="text-base font-bold text-[#111111] leading-none">Shopily</p>
            <p className="text-base font-semibold text-[#333333]">Platform Super Admin</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {navTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => { setTab(item.id); setPage(1); setSearch(''); }}
                className={`w-full flex min-h-12 items-center gap-3 rounded-xl border-[3px] px-3 py-2 text-base font-bold text-[#111111] cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'border-[#111111] bg-[var(--neo-purple)] text-[#111111] shadow-[3px_3px_0_#111111]'
                    : 'border-transparent bg-transparent text-[#111111] hover:border-[#111111] hover:bg-[var(--neo-lime)]'
                }`}
              >
                <Icon className="h-4 w-4 text-[#111111]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="space-y-1 border-t-[3px] border-[#111111] p-3">
          <Link
            href="/admin"
            className="flex min-h-12 items-center rounded-xl border-[3px] border-transparent px-3 py-2 text-base font-bold text-[#111111] hover:border-[#111111] hover:bg-[var(--neo-lime)]"
          >
            Merchant Workspace
          </Link>
          <button
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
            className="w-full flex min-h-12 items-center gap-2 rounded-xl border-[3px] border-[#111111] bg-[var(--neo-pink)] px-3 py-2 text-base font-bold text-[#111111] shadow-[3px_3px_0_#111111] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Platform Administration</h1>
            <p className="text-xs text-slate-500">Global tenant governance & transaction monitor</p>
          </div>
          <div className="fixed inset-x-3 bottom-3 z-40 flex gap-2 overflow-x-auto rounded-xl border-[3px] border-[#111111] bg-white p-2 shadow-[4px_4px_0_#111111] md:hidden">
            {navTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); setPage(1); setSearch(''); }}
                className={`min-h-11 shrink-0 rounded-xl border-[3px] px-3 py-2 text-base font-bold text-[#111111] ${
                  tab === t.id ? 'border-[#111111] bg-[var(--neo-purple)] text-[#111111] shadow-[3px_3px_0_#111111]' : 'border-transparent bg-transparent hover:border-[#111111] hover:bg-[var(--neo-lime)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl space-y-6 p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6">
          {error && <ErrorBanner message={error} onRetry={loadTabData} />}
          {['stores', 'users', 'transactions', 'activity'].includes(tab) && !loading && (
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={tab === 'stores' ? 'Search store name or slug' : tab === 'users' ? 'Search name or email' : tab === 'transactions' ? 'Search Midtrans reference' : 'Search action type'} className="w-full max-w-md rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
          )}
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : (
            <>
              {tab === 'overview' && dashboard && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="p-5">
                      <p className="text-xs text-slate-500">Paid volume (native amounts)</p>
                      <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                        {new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(dashboard.kpis.total_gmv)}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {dashboard.kpis.paid_orders} paid / {dashboard.kpis.total_orders} orders · currencies not converted
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="text-xs text-slate-500">Active Stores</p>
                      <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                        {dashboard.kpis.active_stores}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {dashboard.kpis.total_stores} total ({dashboard.kpis.suspended_stores} suspended)
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="text-xs text-slate-500">Platform Users</p>
                      <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
                        {dashboard.kpis.total_users}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {dashboard.kpis.active_users} active accounts
                      </p>
                    </Card>
                    <Card className="p-5">
                      <p className="text-xs text-slate-500">Payment Gateway</p>
                      <p className="text-lg font-semibold text-slate-900 mt-1">Midtrans Sandbox</p>
                      <p className="text-xs text-emerald-600 mt-1">Centralized Backend Mode</p>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader title="Recent Stores" description="Latest registered tenant stores" />
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                          <tr>
                            <th className="px-5 py-3">Store</th>
                            <th className="px-5 py-3">Owner</th>
                            <th className="px-5 py-3">Status</th>
                            <th className="px-5 py-3">Storefront</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dashboard.recent_stores.map((s) => (
                            <tr key={s.id}>
                              <td className="px-5 py-3 font-medium text-slate-900">{s.name}</td>
                              <td className="px-5 py-3 text-slate-600 text-xs">{s.owner?.email}</td>
                              <td className="px-5 py-3">
                                <Badge status={s.status}>{s.status}</Badge>
                              </td>
                              <td className="px-5 py-3">
                                <Link
                                  href={`/store/${s.slug}`}
                                  target="_blank"
                                  className="text-xs font-mono text-indigo-600 hover:underline"
                                >
                                  /store/{s.slug}
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {dashboard.recent_stores.length === 0 && <EmptyState title="No stores registered yet" description="New tenant stores will appear here." />}
                  </Card>
                </div>
              )}

              {tab === 'stores' && (
                <Card>
                  <CardHeader
                    title="Tenant Stores"
                    description="Manage store lifecycle independently from owner user accounts"
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-5 py-3">Store</th>
                          <th className="px-5 py-3">Owner</th>
                          <th className="px-5 py-3">Products / Orders</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {stores.map((s) => (
                          <tr key={s.id}>
                            <td className="px-5 py-3">
                              <p className="font-medium text-slate-900">{s.name}</p>
                              <p className="text-xs font-mono text-slate-400">/{s.slug}</p>
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-600">
                              <p>{s.owner?.name}</p>
                              <p className="text-slate-400">{s.owner?.email}</p>
                            </td>
                            <td className="px-5 py-3 text-xs tabular-nums text-slate-600">
                              {s.products_count ?? 0} products / {s.orders_count ?? 0} orders
                            </td>
                            <td className="px-5 py-3">
                              <Badge status={s.status}>{s.status}</Badge>
                            </td>
                            <td className="px-5 py-3 text-right space-x-2">
                              {s.status !== 'active' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    setPendingAction({
                                      kind: 'store',
                                      idOrSlug: s.slug,
                                      label: s.name,
                                      nextStatus: 'active',
                                    })
                                  }
                                >
                                  Activate
                                </Button>
                              )}
                              {s.status === 'active' && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() =>
                                    setPendingAction({
                                      kind: 'store',
                                      idOrSlug: s.slug,
                                      label: s.name,
                                      nextStatus: 'suspended',
                                    })
                                  }
                                >
                                  Suspend
                                </Button>
                              )}
                              {s.status !== 'deactivated' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setPendingAction({
                                      kind: 'store',
                                      idOrSlug: s.slug,
                                      label: s.name,
                                      nextStatus: 'deactivated',
                                    })
                                  }
                                >
                                  Deactivate
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {stores.length === 0 && <EmptyState title="No stores found" description={search ? 'Try another search term.' : 'There are no tenant stores yet.'} />}
                  {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
                </Card>
              )}

              {tab === 'users' && (
                <Card>
                  <CardHeader
                    title="Platform Users"
                    description="Manage account access independently from store status"
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-5 py-3">User</th>
                          <th className="px-5 py-3">Role</th>
                          <th className="px-5 py-3">Owned Stores</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {users.map((u) => (
                          <tr key={u.id}>
                            <td className="px-5 py-3">
                              <p className="font-medium text-slate-900">{u.name}</p>
                              <p className="text-xs text-slate-500">{u.email}</p>
                            </td>
                            <td className="px-5 py-3 text-xs">
                              {u.is_platform_admin ? (
                                <Badge tone="indigo">Super Admin</Badge>
                              ) : (
                                <Badge tone="slate">Standard User</Badge>
                              )}
                            </td>
                            <td className="px-5 py-3 text-xs tabular-nums">{u.owned_stores_count ?? 0}</td>
                            <td className="px-5 py-3">
                              <Badge status={u.status}>{u.status}</Badge>
                            </td>
                            <td className="px-5 py-3 text-right space-x-2">
                              {u.id !== user?.id && (
                                <>
                                  {u.status !== 'active' ? (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() =>
                                        setPendingAction({
                                          kind: 'user',
                                          idOrSlug: u.id,
                                          label: u.email,
                                          nextStatus: 'active',
                                        })
                                      }
                                    >
                                      Activate
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="danger"
                                      onClick={() =>
                                        setPendingAction({
                                          kind: 'user',
                                          idOrSlug: u.id,
                                          label: u.email,
                                          nextStatus: 'suspended',
                                        })
                                      }
                                    >
                                      Suspend
                                    </Button>
                                  )}
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {users.length === 0 && <EmptyState title="No users found" description={search ? 'Try another search term.' : 'There are no platform users yet.'} />}
                  {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
                </Card>
              )}

              {tab === 'transactions' && (
                <Card>
                  <CardHeader
                    title="Platform Payment Transactions"
                    description="All centralized Midtrans transactions tagged with store_id & order_id"
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-5 py-3">Midtrans Order ID</th>
                          <th className="px-5 py-3">Store</th>
                          <th className="px-5 py-3">Order</th>
                          <th className="px-5 py-3">Amount (store currency)</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transactions.map((tx) => (
                          <tr key={tx.id}>
                            <td className="px-5 py-3 font-mono text-xs">{tx.midtrans_order_id}</td>
                            <td className="px-5 py-3 text-xs">
                              {tx.store?.name} <span className="text-slate-400">(#{tx.store_id})</span>
                            </td>
                            <td className="px-5 py-3 font-mono text-xs">{tx.order?.order_number}</td>
                            <td className="px-5 py-3 font-medium tabular-nums">
                              {new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(tx.gross_amount))}
                            </td>
                            <td className="px-5 py-3">
                              <Badge status={tx.transaction_status}>{tx.transaction_status}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {transactions.length === 0 && <EmptyState title="No transactions found" description={search ? 'Try another Midtrans reference.' : 'Payment transactions will appear here after checkout.'} />}
                  {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
                </Card>
              )}

              {tab === 'activity' && (
                <Card>
                  <CardHeader title="Platform Audit Logs" description="Chronological security & operation events" />
                  <div className="divide-y divide-slate-100">
                    {logs.map((log) => (
                      <div key={log.id} className="px-5 py-3 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                          <span className="text-slate-500 ml-2">
                            {log.user?.email || log.actor_role || 'system'}
                            {log.store ? ` @ ${log.store.name}` : ''}
                          </span>
                        </div>
                        <span className="text-slate-400">{formatDateTime(log.created_at)}</span>
                      </div>
                    ))}
                  </div>
                  {logs.length === 0 && <EmptyState title="No activity found" description={search ? 'Try another action name.' : 'Platform events will appear here.'} />}
                  {pagination && <PaginationControls currentPage={pagination.current_page} lastPage={pagination.last_page} total={pagination.total} perPage={pagination.per_page} onPageChange={setPage} />}
                </Card>
              )}

              {tab === 'settings' && (
                <Card className="max-w-xl">
                  <CardHeader title="Platform Configuration" description="Global SaaS metadata" />
                  <form onSubmit={handleSaveSettings} className="p-5 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Platform Name
                      </label>
                      <input
                        value={platformNameInput}
                        onChange={(e) => setPlatformNameInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <Button type="submit" loading={mutating}>
                      Save Configuration
                    </Button>
                    {settings.length > 0 && (
                      <p className="text-xs text-slate-400">
                        Active keys stored: {settings.map((s) => s.key).join(', ')}
                      </p>
                    )}
                  </form>
                </Card>
              )}
            </>
          )}
        </main>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={executeStatusChange}
        loading={mutating}
        variant={pendingAction?.nextStatus === 'active' ? 'primary' : 'danger'}
        title="Confirm Status Change"
        message={`Set ${pendingAction?.kind} "${pendingAction?.label}" to "${pendingAction?.nextStatus}"?`}
        confirmLabel={`Set ${pendingAction?.nextStatus ?? ''}`}
      />
    </div>
  );
}
