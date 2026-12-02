'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

export function PaginationControls({
  currentPage,
  lastPage,
  total,
  perPage,
  onPageChange,
}: {
  currentPage: number;
  lastPage: number;
  total: number;
  perPage: number;
  onPageChange: (page: number) => void;
}) {
  if (lastPage <= 1) return null;
  const first = (currentPage - 1) * perPage + 1;
  const last = Math.min(currentPage * perPage, total);

  return (
    <nav aria-label="Pagination" className="flex flex-col gap-3 border-t-[3px] border-[#111111] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-[#333333]">Showing <span className="font-bold text-[#111111]">{first}–{last}</span> of <span className="font-bold text-[#111111]">{total}</span></p>
      <div className="flex items-center gap-2">
        <button type="button" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)} className="inline-flex min-h-11 items-center gap-1 rounded-xl border-[3px] border-[#111111] bg-white px-3 text-xs font-bold text-[#111111] shadow-[3px_3px_0_#111111] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0_#111111] active:translate-x-1 active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50"><ChevronLeft className="h-3.5 w-3.5" /> Previous</button>
        <span className="min-w-16 text-center text-xs font-semibold text-[#111111]">Page {currentPage} / {lastPage}</span>
        <button type="button" disabled={currentPage >= lastPage} onClick={() => onPageChange(currentPage + 1)} className="inline-flex min-h-11 items-center gap-1 rounded-xl border-[3px] border-[#111111] bg-white px-3 text-xs font-bold text-[#111111] shadow-[3px_3px_0_#111111] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0_#111111] active:translate-x-1 active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50">Next <ChevronRight className="h-3.5 w-3.5" /></button>
      </div>
    </nav>
  );
}
