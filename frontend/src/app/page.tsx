'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, Package, ShoppingBag, Store as StoreIcon, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { StoreSummary } from '@/lib/types';
import { useAuth } from '@/lib/auth-context';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

const demoProducts = [
  { name: 'Kemeja linen Nara', price: 'Rp289.000', image: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=700&q=80', alt: 'Kemeja linen warna netral' },
  { name: 'Tas bahu quilted hitam', price: 'Rp175.000', image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=700&q=80', alt: 'Tas bahu hitam bermotif quilt dengan rantai emas' },
  { name: 'Sepatu lari merah', price: 'Rp329.000', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=80', alt: 'Sepatu lari merah' },
];

export default function HomePage() {
  const { user } = useAuth();
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStores = useCallback(async () => {
    try {
      const result = await apiFetch<StoreSummary[]>('/storefront');
      setStores(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Daftar toko belum dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadStores(); }, [loadStores]);
  const firstStoreSlug = user?.store_memberships?.[0]?.store?.slug;

  return (
    <div className="shopily-home min-h-screen bg-[#f7f8f5] text-[#17324d]">
      <header className="sticky top-0 z-30 border-b border-[#dce3e4] bg-[#f7f8f5]/95 backdrop-blur">
        <div className="shopily-home-header-inner mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex min-h-11 items-center gap-2.5" aria-label="Shopily, halaman depan">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#17324d] text-sm font-bold text-white">S</span>
            <span className="text-lg font-semibold tracking-tight">Shopily</span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-3" aria-label="Navigasi utama">
            <Link href="/pricing" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[#445b6c] hover:bg-white">Paket</Link>
            {user ? (
              <Link href={firstStoreSlug ? `/admin/${firstStoreSlug}` : '/admin'} className="inline-flex min-h-11 items-center rounded-lg bg-[#256d85] px-4 text-sm font-semibold text-white hover:bg-[#1d596e]">Buka dasbor</Link>
            ) : (
              <>
                <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[#445b6c] hover:bg-white">Masuk</Link>
                <Link href="/register" className="inline-flex min-h-11 items-center rounded-lg bg-[#256d85] px-4 text-sm font-semibold text-white hover:bg-[#1d596e]">Buat toko</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="min-w-0 overflow-x-clip">
        <section className="shopily-home-hero mx-auto grid min-w-0 max-w-7xl grid-cols-1 items-center gap-9 px-4 pb-12 pt-9 sm:px-6 sm:pb-16 sm:pt-14 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14 lg:py-16">
          <div className="min-w-0 max-w-xl">
            <p className="mb-3 text-sm font-semibold text-[#256d85]">Untuk toko baju, skincare, dan makanan kemasan</p>
            <h1 className="w-full max-w-full text-[2rem] font-semibold leading-[1.12] tracking-[-0.045em] text-[#17324d] sm:max-w-none sm:text-5xl lg:text-[3.45rem]">
              Produk dan pesanan rapi. Stok mudah dipantau.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-[#536874]">
              Buka etalase online sendiri. Catat produk dan harga, cek pesanan masuk, lalu siapkan barang tanpa berpindah-pindah aplikasi.
            </p>
            <div className="mt-7 flex flex-col gap-3 min-[430px]:flex-row">
              <Link href="/register" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#256d85] px-5 text-base font-semibold text-white hover:bg-[#1d596e]">
                Mulai buat toko <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#bfcdd0] bg-white px-5 text-base font-semibold text-[#17324d] hover:bg-[#f0f4f3]">
                Lihat paket
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#536874]">
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-[#256d85]" /> Etalase toko sendiri</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-[#256d85]" /> Pesanan tercatat</span>
            </div>
          </div>

          <div className="shopily-home-preview relative mx-auto w-full min-w-0 max-w-[690px] pb-4 sm:pb-7">
            <div className="rounded-[20px] bg-[#17324d] p-2.5 shadow-[0_24px_55px_-30px_rgba(23,50,77,0.5)] sm:rounded-[24px] sm:p-3">
              <div className="overflow-hidden rounded-[13px] bg-white sm:rounded-[16px]">
                <div className="flex h-10 items-center justify-between border-b border-[#e7ecea] px-3 sm:h-12 sm:px-5">
                  <div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#e9f1ef] text-[11px] font-bold text-[#256d85]">L</span><span className="text-xs font-semibold text-[#17324d] sm:text-sm">Loka Pagi</span></div>
                  <div className="hidden items-center gap-4 text-[11px] text-[#66727b] sm:flex"><span>Kemeja</span><span>Tas</span><span>Tentang kami</span></div>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f2f5f2] text-[#17324d]"><ShoppingBag className="h-4 w-4" /></span>
                </div>
                <div className="shopily-home-preview-grid grid grid-cols-2 gap-3 p-3 sm:gap-4 sm:p-5">
                  <div className="col-span-2 flex items-end justify-between rounded-xl bg-[#e8f0ed] px-3 py-3 sm:px-5 sm:py-4">
                    <div><p className="text-[11px] text-[#536874] sm:text-xs">Koleksi baru</p><p className="mt-1 text-sm font-semibold text-[#17324d] sm:text-lg">Nyaman dipakai seharian</p></div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#256d85] sm:text-xs">Lihat koleksi</span>
                  </div>
                  {demoProducts.map((product) => (
                    <article key={product.name} className="min-w-0">
                      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-[#edf0ec] sm:rounded-xl">
                        <Image src={product.image} alt={product.alt} fill sizes="(max-width: 639px) 42vw, 250px" className="object-cover" priority />
                      </div>
                      <p className="mt-2 truncate text-[11px] font-medium text-[#17324d] sm:text-sm">{product.name}</p>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#256d85] sm:text-sm">{product.price}</p>
                    </article>
                  ))}
                </div>
              </div>
            </div>
            <div className="absolute -bottom-1 right-2 w-[112px] rounded-[21px] border-[5px] border-[#17324d] bg-white p-1.5 shadow-xl sm:right-0 sm:w-[150px] sm:rounded-[26px] sm:border-[7px] sm:p-2">
              <div className="mb-1 flex items-center justify-between px-1 text-[7px] font-semibold text-[#17324d] sm:text-[9px]"><span>9:41</span><span>● ● ▰</span></div>
              <div className="relative aspect-[0.62] overflow-hidden rounded-[12px] bg-[#edf0ec] sm:rounded-[15px]">
                <Image src={demoProducts[0].image} alt="Tampilan toko Loka Pagi di ponsel" fill sizes="150px" className="object-cover" />
                <div className="absolute inset-x-1 bottom-1 rounded-lg bg-white/95 p-1.5 sm:inset-x-2 sm:bottom-2 sm:p-2"><p className="truncate text-[7px] font-semibold text-[#17324d] sm:text-[9px]">Kemeja linen Nara</p><p className="mt-0.5 text-[7px] font-semibold text-[#256d85] sm:text-[9px]">Rp289.000</p></div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-[#dce3e4] bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-[#e7ecea] px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6">
            <div className="flex items-center gap-3 py-4 sm:px-5 sm:py-5"><Package className="h-5 w-5 shrink-0 text-[#256d85]" /><p className="text-sm font-medium text-[#344e5e]">Daftar harga dan varian produk</p></div>
            <div className="flex items-center gap-3 py-4 sm:px-5 sm:py-5"><ShoppingBag className="h-5 w-5 shrink-0 text-[#256d85]" /><p className="text-sm font-medium text-[#344e5e]">Pesanan masuk dalam satu daftar</p></div>
            <div className="flex items-center gap-3 py-4 sm:px-5 sm:py-5"><Users className="h-5 w-5 shrink-0 text-[#256d85]" /><p className="text-sm font-medium text-[#344e5e]">Akses kerja untuk pemilik dan staf</p></div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div><h2 className="text-2xl font-semibold tracking-tight text-[#17324d] sm:text-3xl">Toko yang bisa dikunjungi</h2><p className="mt-2 text-base text-[#66727b]">Lihat contoh etalase yang sudah aktif di Shopily.</p></div>
          </div>

          {error && <ErrorBanner message={error} onRetry={() => void loadStores()} />}
          {loading ? <LoadingSkeleton rows={3} /> : error ? null : stores.length === 0 ? (
            <div className="border-y border-[#dce3e4] bg-white"><EmptyState title="Belum ada toko aktif" description="Etalase toko akan muncul di bagian ini." /></div>
          ) : (
            <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {stores.map((store) => (
                <Link key={store.id} href={`/store/${store.slug}`} className="group flex min-h-[116px] items-center gap-4 border-b border-[#dce3e4] py-4 focus-visible:outline-offset-2">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-[#e8f0ed] text-[#256d85] group-hover:bg-[#dcebe7]"><StoreIcon className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-base font-semibold text-[#17324d]">{store.name}</span><Badge status="active">{store.products_count ?? 0} produk</Badge></span><span className="mt-1 block line-clamp-2 text-sm leading-5 text-[#66727b]">{store.description || 'Produk pilihan dengan harga yang jelas.'}</span></span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#66727b] transition-transform group-hover:translate-x-1" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="border-t border-[#dce3e4] bg-[#e8f0ed]">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-12">
            <div><h2 className="text-xl font-semibold text-[#17324d] sm:text-2xl">Mulai dari produk yang sudah Anda jual.</h2><p className="mt-2 text-base text-[#536874]">Buat toko, masukkan harga, lalu bagikan alamat etalase ke pelanggan.</p></div>
            <Link href="/register" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#17324d] px-5 text-base font-semibold text-white hover:bg-[#244760]">Buat toko <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>
      </main>

      <footer className="bg-[#17324d] px-4 py-6 text-sm text-white sm:px-6"><div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><span className="font-semibold">Shopily</span><span className="text-white/75">Kelola toko online dari Indonesia.</span><Link href="/pricing" className="min-h-11 inline-flex items-center text-white hover:underline">Paket dan batas toko</Link></div></footer>
    </div>
  );
}
