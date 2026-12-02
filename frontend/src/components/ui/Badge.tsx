import React from 'react';

type Tone = 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate';

const toneClasses: Record<Tone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  slate: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

const statusToneMap: Record<string, Tone> = {
  active: 'emerald',
  paid: 'emerald',
  settlement: 'emerald',
  capture: 'emerald',
  completed: 'emerald',
  processing: 'indigo',
  shipped: 'indigo',
  pending: 'amber',
  pending_payment: 'amber',
  unpaid: 'amber',
  draft: 'slate',
  archived: 'slate',
  suspended: 'rose',
  deactivated: 'rose',
  disabled: 'rose',
  cancelled: 'rose',
  failed: 'rose',
  expired: 'rose',
  expire: 'rose',
  deny: 'rose',
  cancel: 'rose',
  refunded: 'slate',
};

export function Badge({
  children,
  tone,
  status,
}: {
  children: React.ReactNode;
  tone?: Tone;
  status?: string;
}) {
  const resolvedTone = tone ?? (status ? statusToneMap[status.toLowerCase()] ?? 'slate' : 'slate');

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset capitalize ${toneClasses[resolvedTone]}`}
    >
      {children}
    </span>
  );
}
