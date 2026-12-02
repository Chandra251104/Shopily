'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Tags,
  Boxes,
  ShoppingBag,
  Users,
  BarChart3,
  ShieldCheck,
  Settings,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Store as StoreIcon,
  ChevronDown,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingSkeleton } from '@/components/ui/States';

export function AdminShell({
  storeSlug,
  children,
}: {
  storeSlug: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const membership = user?.store_memberships?.find((m) => m.store?.slug === storeSlug);
  const storeName = membership?.store?.name || storeSlug;

  const can = (perm: string) => {
    if (!membership || membership.status !== 'active') return false;
    if (membership.role === 'owner') return true;
    return membership.permissions?.includes(perm) ?? false;
  };

  const requiredPermission = (() => {
    const section = pathname.split('/')[3];
    if (!section) return null;
    if (section === 'products') return 'products.manage';
    if (section === 'categories') return 'categories.manage';
    if (section === 'inventory') return 'inventory.manage';
    if (section === 'orders') return 'orders.manage';
    if (section === 'customers') return 'customers.view';
    if (section === 'analytics') return 'analytics.view';
    if (section === 'settings') return 'store.settings';
    if (section === 'staff') return membership?.role === 'owner' ? null : 'staff.manage';
    return null;
  })();

  const navItems = [
    { href: `/admin/${storeSlug}`, label: 'Overview', icon: LayoutDashboard, show: true },
    { href: `/admin/${storeSlug}/products`, label: 'Products', icon: Package, show: can('products.manage') },
    { href: `/admin/${storeSlug}/categories`, label: 'Categories', icon: Tags, show: can('categories.manage') },
    { href: `/admin/${storeSlug}/inventory`, label: 'Inventory', icon: Boxes, show: can('inventory.manage') },
    { href: `/admin/${storeSlug}/orders`, label: 'Orders', icon: ShoppingBag, show: can('orders.manage') },
    { href: `/admin/${storeSlug}/customers`, label: 'Customers', icon: Users, show: can('customers.view') },
    { href: `/admin/${storeSlug}/analytics`, label: 'Analytics', icon: BarChart3, show: can('analytics.view') },
    { href: `/admin/${storeSlug}/staff`, label: 'Staff & Access', icon: ShieldCheck, show: membership?.role === 'owner' },
    { href: `/admin/${storeSlug}/settings`, label: 'Store Settings', icon: Settings, show: can('store.settings') },
    { href: '/pricing', label: 'Paket & Harga', icon: CreditCard, show: membership?.role === 'owner' },
  ].filter((item) => item.show);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (!loading && !user) {
    router.push('/login');
    return null;
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#17324d] text-white flex items-center justify-center font-bold text-sm">
              S
            </div>
            <div>
              <span className="font-semibold text-slate-900 text-sm block leading-none">Shopily</span>
              <span className="text-[11px] text-slate-500">Merchant Admin</span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Store switcher */}
        <div className="p-3 border-b border-slate-100">
          <div className="relative">
            <select
              aria-label="Switch Store"
              value={storeSlug}
              onChange={(e) => router.push(`/admin/${e.target.value}`)}
              className="min-h-11 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-8 py-2 text-sm font-medium text-slate-800 focus:ring-2 focus:ring-slate-900/10"
            >
              {(user?.store_memberships || []).map((m) => (
                <option key={m.store_id} value={m.store.slug}>
                  {m.store.name}
                </option>
              ))}
              {!membership && <option value={storeSlug}>{storeName}</option>}
            </select>
            <StoreIcon className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
          {membership?.store?.status && (
            <div className="mt-2 flex items-center justify-between px-1">
              <span className="text-[11px] text-slate-500 capitalize">Role: {membership.role}</span>
              <Badge status={membership.store.status}>{membership.store.status}</Badge>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href.endsWith('/products') && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex min-h-11 items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#17324d] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-1">
          <Link
            href={`/store/${storeSlug}`}
            target="_blank"
            className="flex min-h-11 items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            <span>Open Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          {user?.is_platform_admin && (
            <Link
              href="/platform"
              className="flex min-h-11 items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-indigo-600 hover:bg-indigo-50"
            >
              <span>Platform Super Admin</span>
              <ShieldCheck className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex min-h-11 items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-slate-900">{storeName}</h1>
              <p className="text-xs text-slate-500 font-mono">/store/{storeSlug}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-slate-500">{user?.email}</span>
            <div className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-semibold">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : !membership || membership.status !== 'active' ? (
            <Card className="p-8 text-center">
              <h2 className="font-semibold text-slate-900">Store access unavailable</h2>
              <p className="mt-2 text-sm text-slate-500">Your account does not have active membership in this store.</p>
              <Button className="mt-5" onClick={() => router.push('/admin')}>Choose a store</Button>
            </Card>
          ) : requiredPermission && !can(requiredPermission) ? (
            <Card className="p-8 text-center">
              <h2 className="font-semibold text-slate-900">You do not have access to this page</h2>
              <p className="mt-2 text-sm text-slate-500">Ask the store owner to grant the permission required for this section.</p>
              <Button className="mt-5" variant="secondary" onClick={() => router.push(`/admin/${storeSlug}`)}>Back to dashboard</Button>
            </Card>
          ) : children}
        </main>
      </div>
    </div>
  );
}
