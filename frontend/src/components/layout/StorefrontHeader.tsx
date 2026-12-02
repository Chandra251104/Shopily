'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingCart, Store as StoreIcon, ArrowLeft } from 'lucide-react';

export function StorefrontHeader({
  storeSlug,
  storeName,
  cartCount = 0,
}: {
  storeSlug: string;
  storeName: string;
  cartCount?: number;
}) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>StoreOS</span>
          </Link>
          <span className="hidden sm:inline text-slate-300">/</span>
          <Link href={`/store/${storeSlug}`} className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <StoreIcon className="h-4 w-4" />
            </div>
            <span className="font-semibold text-slate-900 text-sm sm:text-base">{storeName}</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/store/${storeSlug}/cart`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Cart</span>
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
