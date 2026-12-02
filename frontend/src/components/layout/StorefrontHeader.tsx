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
    <header className="sticky top-0 z-30 border-b-[3px] border-[#111111] bg-[var(--neo-lime)] shadow-[0_3px_0_#111111]">
      <div className="mx-auto flex h-16 min-w-0 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {user && <Link href={`/store/${storeSlug}/orders`} className="hidden min-h-11 items-center rounded-lg px-2 text-sm font-bold text-[#111111] hover:bg-white sm:inline-flex">Pesanan saya</Link>}
          {!user && <Link href={`/login?redirect=${encodeURIComponent(`/store/${storeSlug}/orders`)}`} className="hidden min-h-11 items-center rounded-lg px-2 text-sm font-bold text-[#111111] hover:bg-white sm:inline-flex">Masuk</Link>}
          <Link
            href="/"
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-[#222222] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Shopily</span>
          </Link>
          <span className="hidden sm:inline text-[#111111]">/</span>
          <Link href={`/store/${storeSlug}`} className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[3px] border-[#111111] bg-[var(--neo-purple)] text-[#111111] shadow-[3px_3px_0_#111111]">
              <StoreIcon className="h-4 w-4" />
            </div>
            <span className="max-w-[150px] truncate text-sm font-bold uppercase text-[#111111] sm:max-w-none sm:text-base">{displayName}</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/store/${storeSlug}/cart`}
            aria-label={`Keranjang${cartCount > 0 ? `, ${cartCount} barang` : ''}`}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border-[3px] border-[#111111] bg-white px-3 py-2 text-sm font-bold text-[#111111] shadow-[4px_4px_0_#111111] transition-[transform,box-shadow] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_#111111] active:translate-x-1 active:translate-y-1 active:shadow-none"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Keranjang</span>
            {cartCount > 0 && (
              <span className="rounded-lg border-[2px] border-[#111111] bg-[var(--neo-yellow)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#111111]">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
