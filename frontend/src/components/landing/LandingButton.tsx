import Link from 'next/link';
import type { ReactNode } from 'react';

export function LandingButton({
  href,
  children,
  tone = 'primary',
  className = '',
}: {
  href: string;
  children: ReactNode;
  tone?: 'primary' | 'secondary';
  className?: string;
}) {
  const color = tone === 'primary' ? 'bg-[var(--neo-purple)]' : 'bg-white';

  return (
    <Link
      href={href}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-[3px] border-[#111111] ${color} px-5 text-base font-bold text-[#111111] shadow-[4px_4px_0_#111111] transition-[transform,box-shadow] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_#111111] active:translate-x-1 active:translate-y-1 active:shadow-none ${className}`}
    >
      {children}
    </Link>
  );
}
