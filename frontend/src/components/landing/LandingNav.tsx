import Link from 'next/link';
import { ChevronDown, Menu } from 'lucide-react';
import { LandingButton } from './LandingButton';

function Brand() {
  return (
    <Link href="/" aria-label="Shopily, halaman depan" className="inline-flex min-h-11 items-center gap-2.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border-[3px] border-[#111111] bg-[var(--neo-purple)] text-lg font-bold text-[#111111] shadow-[3px_3px_0_#111111]">S</span>
      <span className="text-lg font-bold uppercase tracking-tight text-[#111111]">Shopily</span>
    </Link>
  );
}

function MenuLinks({ mobile = false }: { mobile?: boolean }) {
  const linkClass = mobile
    ? 'flex min-h-12 items-center rounded-lg px-3 text-base font-bold text-[#111111] hover:bg-[var(--neo-lime)]'
    : 'inline-flex min-h-11 items-center rounded-lg px-3 text-base font-bold text-[#111111] hover:bg-[var(--neo-lime)]';

  return (
    <>
      <Link href="#pricing" className={linkClass}>Pricing</Link>
      <Link href="#faq" className={linkClass}>FAQ</Link>
      <Link href="/login" className={linkClass}>Masuk</Link>
      <LandingButton href="#pricing" className={mobile ? 'mt-2 w-full' : 'ml-1'}>Lihat paket</LandingButton>
    </>
  );
}

export function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-[#111111] bg-white shadow-[0_3px_0_#111111]">
      <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Brand />
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 sm:flex">
          <MenuLinks />
        </nav>

        <details className="group relative sm:hidden">
          <summary className="flex min-h-11 list-none cursor-pointer items-center gap-2 rounded-xl border-[3px] border-[#111111] bg-[var(--neo-lime)] px-3 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111]">
            <Menu aria-hidden="true" className="h-4 w-4" /> Menu
            <ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <nav aria-label="Navigasi utama" className="absolute right-0 top-[calc(100%+12px)] flex w-[min(18rem,calc(100vw-2rem))] flex-col rounded-xl border-[3px] border-[#111111] bg-white p-3 shadow-[4px_4px_0_#111111]">
            <MenuLinks mobile />
          </nav>
        </details>
      </div>
    </header>
  );
}
