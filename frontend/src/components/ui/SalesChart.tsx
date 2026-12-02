'use client';

import React from 'react';
import { formatCurrency } from '@/lib/format';

export interface ChartPoint {
  period: string;
  revenue: number;
  orders: number;
}

export function SalesChart({
  data,
  currency = 'IDR',
}: {
  data: ChartPoint[];
  currency?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate-400">
        No paid sales recorded in this date range.
      </div>
    );
  }

  const maxRev = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <div className="space-y-3">
      <div className="h-56 flex items-end gap-2 pt-6 pb-2 px-1 overflow-x-auto">
        {data.map((point) => {
          const pct = Math.max(6, Math.round((point.revenue / maxRev) * 100));
          return (
            <div
              key={point.period}
              className="flex-1 min-w-10 flex flex-col items-center justify-end h-full group relative"
            >
              <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-1 z-10 whitespace-nowrap rounded-lg bg-slate-900 text-white text-[11px] px-2 py-1 shadow-md pointer-events-none">
                {point.period}: {formatCurrency(point.revenue, currency)} ({point.orders} orders)
              </div>
              <div
                style={{ height: `${pct}%` }}
                className="w-full max-w-10 rounded-t-md bg-slate-900/85 group-hover:bg-indigo-600 transition-colors"
              />
              <span className="text-[10px] text-slate-500 mt-1.5 truncate max-w-full font-mono">
                {point.period.slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
