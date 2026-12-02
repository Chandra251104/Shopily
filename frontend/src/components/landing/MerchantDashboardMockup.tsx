import { ArrowUpRight, PackageCheck, Users, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';

const sampleOrders = [
  { code: 'SH-1058', buyer: 'Nadia Putri', item: 'Tas harian', amount: 'Rp385.000', status: 'Perlu diproses' },
  { code: 'SH-1057', buyer: 'Riko Saputra', item: 'Kemeja linen', amount: 'Rp212.000', status: 'Dibayar' },
  { code: 'SH-1056', buyer: 'Maya Lestari', item: 'Paket perawatan', amount: 'Rp148.000', status: 'Selesai' },
];

const metrics = [
  { label: 'Pesanan hari ini', value: '12', note: '8 menunggu diproses', icon: PackageCheck, tone: 'bg-[var(--neo-lime)]' },
  { label: 'Pendapatan', value: 'Rp2,8 jt', note: 'Pesanan yang dibayar', icon: Wallet, tone: 'bg-[var(--neo-yellow)]' },
  { label: 'Pengunjung', value: '238', note: 'Etalase toko hari ini', icon: Users, tone: 'bg-[var(--neo-blue)]' },
];

export function MerchantDashboardMockup() {
  return (
    <figure className="mx-auto w-full max-w-[680px] min-w-0">
      <figcaption className="mb-4 inline-flex min-h-10 items-center rounded-lg border-[3px] border-[#111111] bg-white px-3 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111]">
        Contoh tampilan - data ilustrasi
      </figcaption>
      <Card className="overflow-hidden">
        <div className="flex min-h-16 items-center justify-between gap-3 border-b-[3px] border-[#111111] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[3px] border-[#111111] bg-[var(--neo-purple)] text-base font-bold text-[#111111]">S</span>
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-[#111111]">Dashboard toko</p>
              <p className="truncate text-sm text-[#333333]">Toko Loka Pagi</p>
            </div>
          </div>
          <Badge tone="emerald">Hari ini</Badge>
        </div>

        <div className="bg-[var(--neo-lime)] p-3 sm:p-5">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#111111] sm:text-xl">Ringkasan toko</h2>
              <p className="mt-1 text-sm text-[#333333] sm:text-base">Aktivitas penjualan hari ini</p>
            </div>
            <span className="shrink-0 text-sm font-semibold text-[#222222]">12 Mei</span>
          </div>

          <div className="grid min-w-0 grid-cols-3 gap-2 sm:gap-3">
            {metrics.map(({ label, value, note, icon: Icon, tone }) => (
              <Card key={label} className={`min-w-0 p-2.5 sm:p-4 ${tone}`}>
                <Icon aria-hidden="true" className="mb-2 h-5 w-5 text-[#111111] sm:h-6 sm:w-6" />
                <p className="min-h-10 text-sm font-semibold leading-5 text-[#111111] sm:min-h-0 sm:text-base">{label}</p>
                <p className="mt-1 break-words text-lg font-bold leading-tight tabular-nums text-[#111111] sm:text-2xl">{value}</p>
                <p className="mt-2 hidden text-sm leading-5 text-[#222222] sm:block">{note}</p>
              </Card>
            ))}
          </div>

          <Card className="mt-3 overflow-hidden sm:mt-4">
            <div className="flex min-h-12 items-center justify-between gap-2 border-b-[3px] border-[#111111] bg-white px-3 sm:px-4">
              <h3 className="text-base font-bold text-[#111111]">Pesanan terbaru</h3>
              <span className="text-sm text-[#333333]">3 contoh</span>
            </div>
            <div className="divide-y-[2px] divide-[#111111]">
              {sampleOrders.map((order) => (
                <div key={order.code} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-4 sm:px-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#111111] sm:text-base">{order.code} · {order.buyer}</p>
                    <p className="truncate text-sm text-[#333333]">{order.item}</p>
                  </div>
                  <span className="hidden text-sm font-semibold text-[#222222] sm:block">{order.status}</span>
                  <span className="flex items-center gap-1 text-sm font-bold tabular-nums text-[#111111] sm:text-base">{order.amount}<ArrowUpRight aria-hidden="true" className="hidden h-4 w-4 sm:block" /></span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </Card>
    </figure>
  );
}
