export const subscriptionPlans = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'Untuk mulai menata katalog dan menerima pesanan online.',
    products: 250,
    staff: 1,
    priceNote: 'Harga belum ditetapkan',
    features: ['Maksimal 250 produk', '1 staf tambahan', 'Dasbor dan laporan toko'],
  },
  {
    id: 'growth',
    name: 'Growth',
    description: 'Untuk toko dengan katalog dan tim yang lebih besar.',
    products: 2000,
    staff: 5,
    priceNote: 'Harga belum ditetapkan',
    features: ['Maksimal 2.000 produk', '5 staf tambahan', 'Dasbor dan laporan toko'],
  },
] as const;

export type SubscriptionPlanId = (typeof subscriptionPlans)[number]['id'];
