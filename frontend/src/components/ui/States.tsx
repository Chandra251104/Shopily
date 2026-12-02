import React from 'react';
import { AlertCircle, Inbox } from 'lucide-react';

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-label="Loading" className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 w-full rounded-xl border-[3px] border-[#111111] bg-[var(--neo-blue)] shadow-[3px_3px_0_#111111]" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border-[3px] border-[#111111] bg-[var(--neo-yellow)] text-[#111111] shadow-[3px_3px_0_#111111]">
        {icon || <Inbox className="h-6 w-6" />}
      </div>
      <h4 className="text-sm font-bold text-[#111111]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-[#333333]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border-[3px] border-[#111111] bg-[var(--neo-pink)] px-4 py-3 text-sm font-medium text-[#111111] shadow-[4px_4px_0_#111111]">
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#111111]" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="min-h-11 shrink-0 rounded-lg border-[3px] border-[#111111] bg-white px-3 text-xs font-bold text-[#111111] underline shadow-[3px_3px_0_#111111]"
        >
          Coba lagi
        </button>
      )}
    </div>
  );
}
