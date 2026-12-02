import React from 'react';

type Tone = 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate';

const toneClasses: Record<Tone, string> = {
  emerald: 'bg-[var(--neo-lime)] text-[#111111]',
  amber: 'bg-[var(--neo-yellow)] text-[#111111]',
  rose: 'bg-[var(--neo-pink)] text-[#111111]',
  indigo: 'bg-[var(--neo-blue)] text-[#111111]',
  slate: 'bg-white text-[#111111]',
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
      className={`inline-flex min-h-8 items-center rounded-lg border-[3px] border-[#111111] px-2.5 py-0.5 text-xs font-bold capitalize ${toneClasses[resolvedTone]}`}
    >
      {children}
    </span>
  );
}
