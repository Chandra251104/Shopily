import Link from 'next/link';
import { ArrowRight, Boxes, Check, CreditCard, PackageCheck, ShieldCheck, Store, Users } from 'lucide-react';
import { LandingButton } from '@/components/landing/LandingButton';
import { LandingNav } from '@/components/landing/LandingNav';
import { MerchantDashboardMockup } from '@/components/landing/MerchantDashboardMockup';
import { Card } from '@/components/ui/Card';
import { subscriptionPlans } from '@/lib/plans';

const features = [
  { title: 'Kelola produk, varian, dan stok', icon: Boxes },
  { title: 'Pesanan dan pembayaran lewat Midtrans', icon: CreditCard },
  { title: 'Pelanggan dan analitik penjualan', icon: Users },
  { title: 'Staf dengan hak akses berbeda', icon: ShieldCheck },
  { title: 'Toko di alamat sendiri', icon: Store, detail: 'Bagikan tautan toko seperti /store/nama-toko.' },
];

const faqs = [
  {
    question: 'Apa itu Shopily?',
    answer: 'Shopily adalah platform untuk membuat storefront dan mengelola produk, stok, pesanan, pelanggan, serta laporan toko dari satu dashboard.',
  },
  {
    question: 'Perlu bisa coding untuk membuat toko?',
    answer: 'Tidak. Toko dan katalog dikelola melalui halaman dashboard Shopily; kamu tidak perlu menulis kode.',
  },
  {
    question: 'Metode pembayaran apa yang didukung?',
    answer: 'Checkout menggunakan Midtrans Snap. Pilihan metode pembayaran mengikuti konfigurasi dan ketersediaan pada Midtrans.',
  },
  {
    question: 'Berapa batas produk setiap paket?',
    answer: `Starter memuat maksimal ${subscriptionPlans[0].products.toLocaleString('id-ID')} produk dan Growth maksimal ${subscriptionPlans[1].products.toLocaleString('id-ID')} produk. Batas Enterprise belum diumumkan.`,
  },
  {
    question: 'Bisa menambahkan staf ke toko?',
    answer: `Bisa. Starter menyediakan ${subscriptionPlans[0].staff} staf tambahan dan Growth ${subscriptionPlans[1].staff} staf tambahan. Pemilik dapat mengatur izin staf.`,
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--neo-lime)] text-[#111111]">
      <LandingNav />

      <main>
        <section className="mx-auto grid w-full max-w-7xl min-w-0 items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-16">
          <div className="min-w-0">
            <p className="inline-flex min-h-10 items-center rounded-lg border-[3px] border-[#111111] bg-white px-3 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111]">
              Toko online dengan nama brand-mu sendiri
            </p>
            <h1 className="mt-6 max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-[#111111] sm:text-5xl lg:text-6xl">
              Jualan di <span className="box-decoration-clone border-[3px] border-[#111111] bg-[var(--neo-purple)] px-1.5 py-0.5 shadow-[4px_4px_0_#111111]">web milik sendiri</span>, bukan cuma numpang di marketplace.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#222222] sm:text-lg sm:leading-8">
              Buat toko online dengan brand-mu, pajang produk, terima pesanan, dan pantau penjualan dari satu dashboard.
            </p>
            <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row">
              <LandingButton href="#pricing">Lihat paket <ArrowRight aria-hidden="true" className="h-5 w-5" /></LandingButton>
              <LandingButton href="/store/technova" tone="secondary">Coba demo toko</LandingButton>
            </div>
          </div>
          <MerchantDashboardMockup />
        </section>

        <section id="fitur" className="scroll-mt-24 border-y-[3px] border-[#111111] bg-white" aria-labelledby="features-heading">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="max-w-2xl">
              <h2 id="features-heading" className="text-3xl font-bold leading-tight sm:text-4xl">Semua yang dibutuhkan toko onlinemu</h2>
              <p className="mt-3 text-base leading-7 text-[#333333]">Fitur untuk menjalankan katalog dan pesanan toko dari satu tempat.</p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ title, detail, icon: Icon }) => (
                <Card key={title} className="flex min-h-36 items-start gap-4 p-5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[3px] border-[#111111] bg-[var(--neo-blue)] text-[#111111] shadow-[3px_3px_0_#111111]">
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold leading-6">{title}</h3>
                    {detail && <p className="mt-2 text-base leading-6 text-[#333333]">{detail}</p>}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-24 border-b-[3px] border-[#111111] bg-[var(--neo-yellow)]" aria-labelledby="pricing-heading">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="pricing-heading" className="text-3xl font-bold leading-tight sm:text-4xl">Paket untuk kapasitas tokomu</h2>
                <p className="mt-3 max-w-2xl text-base leading-7 text-[#222222]">Batas dan keterangan di bawah mengikuti paket yang tersedia saat ini.</p>
              </div>
              <Link href="/pricing" className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg px-2 text-base font-bold text-[#111111] underline underline-offset-4 hover:bg-white sm:self-auto">Rincian paket <ArrowRight aria-hidden="true" className="h-5 w-5" /></Link>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {subscriptionPlans.map((plan) => (
                <Card key={plan.id} className="flex min-w-0 flex-col p-5 sm:p-6">
                  <h3 className="text-2xl font-bold">{plan.name}</h3>
                  <p className="mt-2 min-h-12 text-base leading-6 text-[#333333]">{plan.description}</p>
                  <p className="mt-5 border-y-[3px] border-[#111111] py-3 text-base font-bold">{plan.priceNote}</p>
                  <p className="mt-4 text-base font-bold">Maksimal {plan.products.toLocaleString('id-ID')} produk</p>
                  <p className="mt-1 text-base text-[#333333]">{plan.staff} staf tambahan</p>
                  <ul className="mt-4 space-y-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-base leading-6 text-[#222222]">
                        <Check aria-hidden="true" className="mt-1 h-5 w-5 shrink-0" />{feature}
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
              <Card className="flex min-w-0 flex-col justify-between bg-white p-5 sm:p-6">
                <div>
                  <h3 className="text-2xl font-bold">Enterprise</h3>
                  <p className="mt-2 text-base leading-6 text-[#333333]">Informasi paket belum tersedia.</p>
                </div>
                <p className="mt-6 inline-flex min-h-11 items-center self-start rounded-lg border-[3px] border-[#111111] bg-[var(--neo-pink)] px-3 text-base font-bold text-[#111111] shadow-[3px_3px_0_#111111]">Segera hadir</p>
              </Card>
            </div>
            <p className="mt-5 text-base font-medium text-[#222222]">Pembayaran langganan merchant belum tersedia; aktivasi paket saat ini masih simulasi.</p>
          </div>
        </section>

        <section id="faq" className="scroll-mt-24 border-b-[3px] border-[#111111] bg-[var(--neo-blue)]" aria-labelledby="faq-heading">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[0.7fr_1.3fr] lg:gap-14">
            <div>
              <h2 id="faq-heading" className="text-3xl font-bold sm:text-4xl">Pertanyaan yang sering muncul</h2>
              <p className="mt-3 text-base leading-7 text-[#222222]">Jawaban singkat tentang toko, pembayaran, dan kapasitas paket.</p>
            </div>
            <div className="divide-y-[3px] divide-[#111111] border-y-[3px] border-[#111111] bg-white px-4 sm:px-6">
              {faqs.map(({ question, answer }) => (
                <details key={question} className="group py-3">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#111111] focus-visible:outline-offset-4">
                    {question}<span aria-hidden="true" className="text-xl transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-3 pr-6 text-base leading-7 text-[#333333]">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[var(--neo-purple)]" aria-labelledby="closing-heading">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-12 sm:px-6 sm:py-16 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <h2 id="closing-heading" className="text-3xl font-bold leading-tight sm:text-4xl">Siapkan toko online dengan nama brand-mu.</h2>
              <p className="mt-3 text-base leading-7 text-[#111111]">Mulai dari katalog, lalu kelola pesanan melalui dashboard Shopily.</p>
            </div>
            <LandingButton href="/register" tone="secondary" className="shrink-0">Buat toko <ArrowRight aria-hidden="true" className="h-5 w-5" /></LandingButton>
          </div>
        </section>
      </main>

      <footer className="border-t-[3px] border-[#111111] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-base font-bold uppercase text-[#111111]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[3px] border-[#111111] bg-[var(--neo-lime)]">S</span> Shopily
          </Link>
          <nav aria-label="Navigasi footer" className="flex flex-wrap gap-2 sm:gap-4">
            <Link href="#pricing" className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-[#111111] underline underline-offset-4">Pricing</Link>
            <Link href="#faq" className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-[#111111] underline underline-offset-4">FAQ</Link>
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-[#111111] underline underline-offset-4">Masuk</Link>
          </nav>
          <p className="text-sm text-[#333333]">© Shopily</p>
        </div>
      </footer>
    </div>
  );
}
