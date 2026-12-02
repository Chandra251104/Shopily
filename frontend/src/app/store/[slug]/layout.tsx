import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/ui/States';

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<main className="mx-auto w-full max-w-6xl p-6"><LoadingSkeleton rows={5} /></main>}>{children}</Suspense>;
}
