'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShoppingCart, Store as StoreIcon, ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { StoreSummary } from '@/lib/types';
import { useAuth } from '@/lib/auth-context';

interface StorefrontResponse { store: StoreSummary }

export function StorefrontHeader({
  storeSlug,
  storeName,
  cartCount = 0,
}: {
  storeSlug: string;
  storeName: string;
  cartCount?: number;
}) {
  const [resolvedName, setResolvedName] = useState(storeName);
  const { user } = useAuth();

  useEffect(() => {
    if (storeName !== storeSlug) return;
    let current = true;
    apiFetch<StorefrontResponse>(`/storefront/${storeSlug}`)
      .then((response) => { if (current) setResolvedName(response.store.name); })
      .catch(() => undefined);
    return () => { current = false; };
  }, [storeName, storeSlug]);

  const displayName = storeName === storeSlug ? resolvedName : storeName;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
      <div className="mx-auto flex h-16 min-w-0 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {user && <Link href={`/store/${storeSlug}/orders`} className="hidden min-h-11 items-center text-sm font-medium text-[#445b6c] hover:text-[#17324d] sm:inline-flex">Pesanan saya</Link>}
          {!user && <Link href={`/login?redirect=${encodeURIComponent(`/store/${storeSlug}/orders`)}`} className="hidden min-h-11 items-center text-sm font-medium text-[#445b6c] hover:text-[#17324d] sm:inline-flex">Masuk</Link>}
          <Link
            href="/"
            className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Shopily</span>
          </Link>
          <span className="hidden sm:inline text-slate-300">/</span>
          <Link href={`/store/${storeSlug}`} className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#17324d] text-white">
              <StoreIcon className="h-4 w-4" />
            </div>
            <span className="max-w-[150px] truncate text-sm font-semibold text-slate-900 sm:max-w-none sm:text-base">{displayName}</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/store/${storeSlug}/cart`}
            aria-label={`Keranjang${cartCount > 0 ? `, ${cartCount} barang` : ''}`}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-[#bfcdd0] bg-white px-3 py-2 text-sm font-medium text-[#17324d] hover:bg-[#f0f4f3]"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Keranjang</span>
            {cartCount > 0 && (
              <span className="rounded-full bg-slate-900 text-white text-[11px] font-semibold px-2 py-0.5 tabular-nums">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
