export function formatCurrency(amount: number | string | null | undefined, currency = 'IDR'): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: currency || 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function computeDiscountedPrice(
  rawPrice: number | string,
  discountType?: string,
  discountValue?: number | string
): number {
  const price = Number(rawPrice) || 0;
  const val = Number(discountValue) || 0;

  if (discountType === 'percentage') {
    const pct = Math.min(Math.max(val, 0), 100);
    return Math.max(0, Math.round((price - price * (pct / 100)) * 100) / 100);
  }
  if (discountType === 'fixed') {
    return Math.max(0, price - Math.min(Math.max(val, 0), price));
  }
  return price;
}
