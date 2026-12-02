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
    { href: `/admin/${storeSlug}`, label: 'Ringkasan', icon: LayoutDashboard, show: true },
    { href: `/admin/${storeSlug}/products`, label: 'Produk', icon: Package, show: can('products.manage') },
    { href: `/admin/${storeSlug}/categories`, label: 'Kategori', icon: Tags, show: can('categories.manage') },
    { href: `/admin/${storeSlug}/inventory`, label: 'Stok', icon: Boxes, show: can('inventory.manage') },
    { href: `/admin/${storeSlug}/orders`, label: 'Pesanan', icon: ShoppingBag, show: can('orders.manage') },
    { href: `/admin/${storeSlug}/customers`, label: 'Pelanggan', icon: Users, show: can('customers.view') },
    { href: `/admin/${storeSlug}/analytics`, label: 'Analitik', icon: BarChart3, show: can('analytics.view') },
    { href: `/admin/${storeSlug}/staff`, label: 'Staf & Akses', icon: ShieldCheck, show: membership?.role === 'owner' },
    { href: `/admin/${storeSlug}/settings`, label: 'Pengaturan Toko', icon: Settings, show: can('store.settings') },
    { href: '/pricing', label: 'Paket Langganan', icon: CreditCard, show: membership?.role === 'owner' },
  ].filter((item) => item.show);

  const dashboardItem = navItems.find((item) => item.href === `/admin/${storeSlug}`)!;
  const secondMobileItem = navItems.find((item) => item.href.endsWith('/orders'))
    || navItems.find((item) => item.href.endsWith('/categories'))
    || navItems.find((item) => item.href.endsWith('/inventory'));
  const primaryMobileItem = navItems.find((item) => item.href.endsWith('/products')) || {
    href: `/store/${storeSlug}`,
    label: 'Etalase',
    icon: StoreIcon,
    show: true,
  };
  const fourthMobileItem = navItems.find((item) => item.href.endsWith('/analytics'))
    || navItems.find((item) => item.href.endsWith('/customers'))
    || navItems.find((item) => item.href.endsWith('/settings'));

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (!loading && !user) {
    router.push('/login');
    return null;
  }

  return (
    <div className="min-h-screen flex bg-[var(--neo-lime)]">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#111111]/55 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r-[3px] border-[#111111] bg-white shadow-[4px_0_0_#111111] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b-[3px] border-[#111111]">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl border-[3px] border-[#111111] bg-[var(--neo-purple)] text-[#111111] flex items-center justify-center font-bold text-sm shadow-[3px_3px_0_#111111]">
              S
            </div>
            <div>
              <span className="font-bold uppercase text-[#111111] text-sm block leading-none">Shopily</span>
              <span className="text-sm font-semibold text-[#222222]">Panel toko</span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border-[3px] border-[#111111] bg-white text-[#111111] shadow-[3px_3px_0_#111111] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0_#111111]"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Store switcher */}
        <div className="p-3 border-b-[3px] border-[#111111]">
          <div className="relative">
            <select
              aria-label="Pilih toko"
              value={storeSlug}
              onChange={(e) => router.push(`/admin/${e.target.value}`)}
              className="min-h-11 w-full appearance-none rounded-xl border-[3px] border-[#111111] bg-white pl-8 pr-8 py-2 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111]"
            >
              {(user?.store_memberships || []).map((m) => (
                <option key={m.store_id} value={m.store.slug}>
                  {m.store.name}
                </option>
              ))}
              {!membership && <option value={storeSlug}>{storeName}</option>}
            </select>
            <StoreIcon className="h-3.5 w-3.5 text-[#111111] absolute left-2.5 top-2.5 pointer-events-none" />
            <ChevronDown className="h-3.5 w-3.5 text-[#111111] absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
          {membership?.store?.status && (
            <div className="mt-2 flex items-center justify-between px-1">
              <span className="text-[11px] text-[#333333] capitalize">Peran: {membership.role === 'owner' ? 'pemilik' : 'staf'}</span>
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
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 text-base font-bold transition-colors ${
                  active
                  ? 'border-[3px] border-[#111111] bg-[var(--neo-purple)] text-[#111111] shadow-[3px_3px_0_#111111]'
                    : 'border-[3px] border-transparent text-[#222222] hover:border-[#111111] hover:bg-[var(--neo-lime)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t-[3px] border-[#111111] space-y-1">
          <Link
            href={`/store/${storeSlug}`}
            target="_blank"
            className="flex min-h-12 items-center justify-between rounded-xl border-[3px] border-[#111111] bg-white px-3 py-2 text-base font-bold text-[#111111] shadow-[3px_3px_0_#111111]"
          >
            <span>Lihat etalase</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          {user?.is_platform_admin && (
            <Link
              href="/platform"
              className="flex min-h-12 items-center justify-between rounded-xl border-[3px] border-[#111111] bg-[var(--neo-blue)] px-3 py-2 text-base font-bold text-[#111111] shadow-[3px_3px_0_#111111]"
            >
              <span>Admin platform</span>
              <ShieldCheck className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex min-h-12 items-center gap-2 rounded-xl border-[3px] border-[#111111] bg-[var(--neo-pink)] px-3 py-2 text-base font-bold text-[#111111] shadow-[3px_3px_0_#111111]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b-[3px] border-[#111111] bg-[var(--neo-lime)] px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-bold text-[#111111]">{storeName}</h1>
              <p className="text-xs text-[#333333] font-mono">/store/{storeSlug}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-[#222222]">{user?.email}</span>
            <div className="h-9 w-9 rounded-full border-[3px] border-[#111111] bg-white text-[#111111] flex items-center justify-center text-xs font-bold shadow-[2px_2px_0_#111111]">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 min-w-0 p-4 pb-28 sm:p-6 sm:pb-28 lg:pb-6">
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : !membership || membership.status !== 'active' ? (
            <Card className="p-8 text-center">
              <h2 className="font-semibold text-slate-900">Akses toko belum tersedia</h2>
              <p className="mt-2 text-base text-slate-500">Akun Anda belum menjadi anggota aktif di toko ini.</p>
              <Button className="mt-5" onClick={() => router.push('/admin')}>Pilih toko</Button>
            </Card>
          ) : requiredPermission && !can(requiredPermission) ? (
            <Card className="p-8 text-center">
              <h2 className="font-semibold text-slate-900">Anda tidak memiliki akses ke halaman ini</h2>
              <p className="mt-2 text-base text-slate-500">Minta pemilik toko memberi izin untuk membuka bagian ini.</p>
              <Button className="mt-5" variant="secondary" onClick={() => router.push(`/admin/${storeSlug}`)}>Kembali ke ringkasan</Button>
            </Card>
          ) : children}
        </main>
      </div>

      <nav aria-label="Navigasi toko" className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-5 items-end rounded-2xl border-[3px] border-[#111111] bg-white px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-2 shadow-[4px_4px_0_#111111] lg:hidden">
        <Link href={dashboardItem.href} aria-label={dashboardItem.label} className="flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-base font-bold text-[#111111]">
          <dashboardItem.icon className="h-4 w-4" aria-hidden="true" />
          <span className="max-w-full truncate">{dashboardItem.label}</span>
        </Link>
        {secondMobileItem ? (
          <Link href={secondMobileItem.href} aria-label={secondMobileItem.label} className="flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-base font-bold text-[#111111]">
            <secondMobileItem.icon className="h-4 w-4" aria-hidden="true" />
            <span className="max-w-full truncate">{secondMobileItem.label}</span>
          </Link>
        ) : <span />}
        <Link href={primaryMobileItem.href} aria-label={primaryMobileItem.label} className="-mt-8 flex min-w-0 min-h-[68px] flex-col items-center justify-center gap-1 rounded-xl border-[3px] border-[#111111] bg-[var(--neo-purple)] px-1 text-base font-bold text-[#111111] shadow-[4px_4px_0_#111111]">
          <primaryMobileItem.icon className="h-4 w-4" aria-hidden="true" />
          <span className="max-w-full truncate">{primaryMobileItem.label}</span>
        </Link>
        {fourthMobileItem ? (
          <Link href={fourthMobileItem.href} aria-label={fourthMobileItem.label} className="flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-base font-bold text-[#111111]">
            <fourthMobileItem.icon className="h-4 w-4" aria-hidden="true" />
            <span className="max-w-full truncate">{fourthMobileItem.label}</span>
          </Link>
        ) : <span />}
        <button type="button" onClick={() => setSidebarOpen(true)} aria-label="Menu lainnya" className="flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg border-0 bg-transparent px-0.5 text-base font-bold text-[#111111] shadow-none">
          <Menu className="h-4 w-4" aria-hidden="true" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
