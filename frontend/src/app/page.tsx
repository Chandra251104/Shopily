import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  LayoutTemplate,
  Menu,
  PackageCheck,
  Truck,
  Users,
} from 'lucide-react';
import { subscriptionPlans } from '@/lib/plans';

const illustrationOrders = [
  { number: '#1058', customer: 'Nur Aulia', city: 'Jakarta', amount: 'Rp385.000', status: 'Perlu disiapkan' },
  { number: '#1057', customer: 'Riko Saputra', city: 'Bandung', amount: 'Rp212.000', status: 'Dikirim' },
  { number: '#1056', customer: 'Maya Putri', city: 'Surabaya', amount: 'Rp148.000', status: 'Selesai' },
];

function DashboardIllustration() {
  return (
    <figure className="relative mx-auto w-full max-w-[700px]">
      <figcaption className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#dce3e4] bg-white px-3 py-1.5 text-xs font-medium text-[#536874]">
        <span className="h-2 w-2 rounded-full bg-[#e7b44a]" />
        Contoh tampilan - data ilustrasi
      </figcaption>
      <div className="overflow-hidden rounded-[18px] border border-[#cbd6d8] bg-white shadow-[0_24px_60px_-40px_rgba(23,50,77,0.65)] sm:rounded-[22px]">
        <div className="flex min-h-14 items-center justify-between border-b border-[#e6ebeb] px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#17324d] text-xs font-bold text-white">S</span>
            <div>
              <p className="text-sm font-semibold text-[#17324d]">Shopily</p>
              <p className="hidden text-xs text-[#66727b] sm:block">Toko Loka Pagi</p>
            </div>
          </div>
          <span className="rounded-full bg-[#e8f0ed] px-3 py-1 text-xs font-medium text-[#256d85]">Hari ini</span>
        </div>

        <div className="bg-[#f7f8f5] p-3 sm:p-5">
          <div className="mb-3 flex items-center justify-between px-1 sm:mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#17324d] sm:text-lg">Ringkasan toko</h2>
              <p className="hidden text-sm text-[#66727b] sm:block">Aktivitas penjualan hari ini</p>
            </div>
            <span className="text-xs text-[#66727b] sm:text-sm">Senin, 12 Mei</span>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#dce3e4] border-y border-[#dce3e4] bg-white py-3 sm:py-4">
            <div className="px-2 sm:px-4">
              <p className="text-[11px] leading-4 text-[#66727b] sm:text-sm">Pesanan hari ini</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[#17324d] sm:text-2xl">12</p>
              <p className="hidden text-xs text-[#256d85] sm:block">8 perlu diproses</p>
            </div>
            <div className="px-2 sm:px-4">
              <p className="text-[11px] leading-4 text-[#66727b] sm:text-sm">Pendapatan</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[#17324d] sm:text-2xl">Rp2,8 jt</p>
              <p className="hidden text-xs text-[#66727b] sm:block">Dari pesanan dibayar</p>
            </div>
            <div className="px-2 sm:px-4">
              <p className="text-[11px] leading-4 text-[#66727b] sm:text-sm">Pengunjung</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[#17324d] sm:text-2xl">238</p>
              <p className="hidden text-xs text-[#66727b] sm:block">Etalase toko</p>
            </div>
          </div>

          <div className="mt-3 overflow-hidden border border-[#dce3e4] bg-white sm:mt-4">
            <div className="flex items-center justify-between border-b border-[#e6ebeb] px-3 py-3 sm:px-4">
              <h3 className="text-sm font-semibold text-[#17324d]">Pesanan terbaru</h3>
              <span className="text-xs text-[#66727b]">3 contoh</span>
            </div>
            {illustrationOrders.map((order, index) => (
              <div key={order.number} className={`grid grid-cols-[1fr_auto] items-center gap-x-2 px-3 py-2.5 sm:grid-cols-[1fr_1fr_auto] sm:px-4 ${index < illustrationOrders.length - 1 ? 'border-b border-[#edf0ef]' : ''}`}>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#17324d] sm:text-sm">{order.number} · {order.customer}</p>
                  <p className="mt-0.5 text-[11px] text-[#66727b] sm:text-xs">{order.city}</p>
                </div>
                <p className="hidden text-xs text-[#66727b] sm:block">{order.status}</p>
                <p className="text-xs font-semibold tabular-nums text-[#17324d] sm:text-sm">{order.amount}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

const features = [
  {
    icon: LayoutTemplate,
    title: 'Etalase dengan nama toko Anda',
    description: 'Tampilkan katalog di halaman toko sendiri. Bagikan tautannya lewat WhatsApp atau media sosial.',
  },
  {
    icon: PackageCheck,
    title: 'Pesanan mudah ditindaklanjuti',
    description: 'Lihat produk, jumlah, alamat, dan status setiap pesanan dalam satu daftar.',
  },
  {
    icon: Truck,
    title: 'Detail pengiriman tercatat',
    description: 'Simpan alamat tujuan, biaya kirim, dan catatan pembeli saat pesanan dibuat.',
  },
  {
    icon: Users,
    title: 'Riwayat pelanggan tersusun',
    description: 'Temukan kontak dan transaksi pelanggan untuk membantu layanan setelah pembelian.',
  },
];

const faqs = [
  {
    question: 'Apakah saya perlu membuat website sendiri?',
    answer: 'Tidak. Shopily menyediakan etalase toko yang bisa Anda isi dengan produk, harga, dan informasi toko.',
  },
  {
    question: 'Apa bedanya paket Starter dan Growth?',
    answer: 'Starter memuat hingga 250 produk dan 1 staf tambahan. Growth memuat hingga 2.000 produk dan 5 staf tambahan.',
  },
  {
    question: 'Apakah langganan sudah memproses pembayaran?',
    answer: 'Belum. Pemilihan paket di aplikasi saat ini masih simulasi dan belum memotong pembayaran.',
  },
  {
    question: 'Bisakah saya mengelola toko dari ponsel?',
    answer: 'Bisa. Halaman toko dan dasbor dapat dibuka dari ponsel maupun komputer.',
  },
];

export default function HomePage() {
  return (
    <div className="shopily-home min-h-screen bg-[#f7f8f5] text-[#17324d]">
      <header className="sticky top-0 z-30 border-b border-[#dce3e4] bg-[#f7f8f5]/95 backdrop-blur">
        <div className="shopily-home-header-inner mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2.5" aria-label="Shopily, halaman depan">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#17324d] text-sm font-bold text-white">S</span>
            <span className="text-lg font-semibold tracking-tight">Shopily</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Navigasi utama">
            <Link href="/pricing" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[#445b6c] hover:bg-white">Paket</Link>
            <a href="#faq" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[#445b6c] hover:bg-white">FAQ</a>
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[#445b6c] hover:bg-white">Masuk</Link>
            <Link href="/pricing" className="ml-1 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#256d85] px-4 text-sm font-semibold text-white hover:bg-[#1d596e]">Lihat paket</Link>
          </nav>

          <details className="group relative sm:hidden">
            <summary className="flex min-h-11 list-none cursor-pointer items-center gap-2 rounded-lg border border-[#bfcdd0] bg-white px-3 text-sm font-medium text-[#17324d] focus-visible:outline-offset-2">
              <Menu className="h-4 w-4" /> Menu <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <nav className="absolute right-0 top-[calc(100%+8px)] flex w-52 flex-col border border-[#dce3e4] bg-white p-2 shadow-lg" aria-label="Navigasi utama">
              <Link href="/pricing" className="flex min-h-11 items-center px-3 text-sm hover:bg-[#f7f8f5]">Paket</Link>
              <a href="#faq" className="flex min-h-11 items-center px-3 text-sm hover:bg-[#f7f8f5]">FAQ</a>
              <Link href="/login" className="flex min-h-11 items-center px-3 text-sm hover:bg-[#f7f8f5]">Masuk</Link>
              <Link href="/pricing" className="mt-1 flex min-h-11 items-center justify-center rounded-md bg-[#256d85] px-3 text-sm font-semibold text-white hover:bg-[#1d596e]">Lihat paket</Link>
            </nav>
          </details>
        </div>
      </header>

      <main className="min-w-0 overflow-x-clip">
        <section className="shopily-home-hero mx-auto grid min-w-0 max-w-7xl grid-cols-1 items-center gap-9 px-4 pb-12 pt-9 sm:px-6 sm:pb-16 sm:pt-14 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12 lg:py-16">
          <div className="min-w-0 max-w-xl">
            <h1 className="w-full max-w-full text-[2rem] font-semibold leading-[1.12] tracking-[-0.045em] text-[#17324d] sm:text-5xl lg:text-[3.35rem]">
              Atur toko online, pesanan, dan pelanggan dalam satu dasbor.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-[#536874]">
              Buat etalase dengan nama toko Anda, cek pesanan yang masuk, dan ikuti stok dari ponsel atau komputer.
            </p>
            <div className="mt-7 flex flex-col gap-3 min-[430px]:flex-row">
              <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#17324d] px-5 text-base font-semibold text-white hover:bg-[#244760]">
                Lihat paket <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/register" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#bfcdd0] bg-white px-5 text-base font-semibold text-[#17324d] hover:bg-[#f0f4f3]">
                Coba Gratis
              </Link>
            </div>
            <p className="mt-5 flex items-start gap-2 text-sm leading-6 text-[#536874]">
              <Check className="mt-1 h-4 w-4 shrink-0 text-[#256d85]" />
              Tidak perlu menata pesanan dari banyak aplikasi.
            </p>
          </div>

          <DashboardIllustration />
        </section>

        <section className="border-y border-[#dce3e4] bg-white" aria-labelledby="features-title">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[0.72fr_1.28fr] lg:gap-16">
            <div className="max-w-md">
              <h2 id="features-title" className="text-2xl font-semibold leading-tight tracking-tight text-[#17324d] sm:text-3xl">Pekerjaan toko harian, lebih mudah diikuti.</h2>
              <p className="mt-4 text-base leading-7 text-[#66727b]">Etalase, pesanan, pengiriman, dan pelanggan berada di alur kerja yang sama.</p>
            </div>
            <div className="divide-y divide-[#e5eaea]">
              {features.map(({ icon: Icon, title, description }) => (
                <article key={title} className="grid grid-cols-[42px_1fr] gap-4 py-4 first:pt-0 last:pb-0 sm:grid-cols-[48px_1fr] sm:gap-5 sm:py-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#e8f0ed] text-[#256d85] sm:h-11 sm:w-11"><Icon className="h-5 w-5" /></span>
                  <div>
                    <h3 className="text-base font-semibold text-[#17324d]">{title}</h3>
                    <p className="mt-1 text-base leading-6 text-[#66727b]">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="paket" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16" aria-labelledby="plans-title">
          <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="plans-title" className="text-2xl font-semibold tracking-tight text-[#17324d] sm:text-3xl">Paket sesuai ukuran katalog.</h2>
              <p className="mt-2 max-w-2xl text-base leading-6 text-[#66727b]">Pilih batas produk dan staf yang sesuai dengan kebutuhan toko Anda.</p>
            </div>
            <Link href="/pricing" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-[#256d85] hover:underline sm:self-auto">Bandingkan paket <ArrowRight className="h-4 w-4" /></Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2 md:gap-5">
            {subscriptionPlans.map((plan) => (
              <article key={plan.id} className={`flex min-w-0 flex-col border bg-white p-5 sm:p-7 ${plan.id === 'growth' ? 'border-[#9bbec2]' : 'border-[#dce3e4]'}`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-semibold text-[#17324d]">{plan.name}</h3>
                    <p className="mt-2 max-w-md text-base leading-6 text-[#66727b]">{plan.description}</p>
                  </div>
                  {plan.id === 'growth' && <span className="shrink-0 rounded-full bg-[#e8f0ed] px-2.5 py-1 text-xs font-semibold text-[#256d85]">Katalog besar</span>}
                </div>
                <div className="mt-5 flex flex-wrap items-baseline gap-x-2 border-y border-[#e5eaea] py-4">
                  <span className="text-lg font-semibold text-[#17324d]">{plan.priceNote}</span>
                  <span className="text-sm text-[#66727b]">· aktivasi masih simulasi</span>
                </div>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {plan.features.map((feature) => <li key={feature} className="flex items-start gap-2 text-sm leading-5 text-[#445b6c]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#256d85]" />{feature}</li>)}
                </ul>
                <Link href="/pricing" className="mt-6 inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-[#17324d] hover:text-[#256d85]">
                  Lihat rincian {plan.name} <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-y border-[#dce3e4] bg-[#eef3f1]" aria-labelledby="faq-title">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
            <div>
              <h2 id="faq-title" className="text-2xl font-semibold tracking-tight text-[#17324d] sm:text-3xl">Yang sering ditanyakan.</h2>
              <p className="mt-3 text-base leading-6 text-[#66727b]">Informasi singkat sebelum Anda membuat toko.</p>
            </div>
            <div className="divide-y divide-[#cfdcda] border-y border-[#cfdcda]">
              {faqs.map((faq) => (
                <details key={faq.question} className="group py-4">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[#17324d] focus-visible:outline-offset-4">
                    {faq.question}<ChevronDown className="h-4 w-4 shrink-0 text-[#256d85] transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="max-w-2xl pb-2 pr-8 text-base leading-7 text-[#536874]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#17324d] text-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 sm:py-12 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Mulai dengan katalog yang sudah Anda punya.</h2>
              <p className="mt-3 text-base leading-6 text-white/75">Buat akun, masukkan produk, lalu bagikan alamat toko kepada pelanggan.</p>
            </div>
            <Link href="/register" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#e7b44a] px-5 text-base font-semibold text-[#17324d] hover:bg-[#f0c66c]">
              Coba Gratis <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-[#10283d] px-4 py-6 text-sm text-white sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-semibold">Shopily</span>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-white/75">
            <Link href="/pricing" className="inline-flex min-h-11 items-center hover:text-white">Paket</Link>
            <a href="#faq" className="inline-flex min-h-11 items-center hover:text-white">FAQ</a>
            <Link href="/login" className="inline-flex min-h-11 items-center hover:text-white">Masuk</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
