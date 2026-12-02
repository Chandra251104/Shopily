'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Store as StoreIcon, ArrowRight, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { apiFetch } from '@/lib/api';
import { StoreSummary } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { LoadingSkeleton, EmptyState } from '@/components/ui/States';

export default function AdminSelectorPage() {
  const router = useRouter();
  const { user, loading, refreshMe, logout } = useAuth();
  const { notify } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!user) {
    router.push('/login');
    return null;
  }

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const store = await apiFetch<StoreSummary>('/auth/stores', {
        method: 'POST',
        body: JSON.stringify({ name, description }),
      });
      await refreshMe();
      notify(`Toko ${store.name} berhasil dibuat.`);
      setCreateOpen(false);
      router.push(`/admin/${store.slug}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Toko belum dapat dibuat.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8f5] text-[#17324d]">
      <header className="flex h-16 items-center justify-between border-b border-[#dce3e4] bg-white px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2 font-semibold text-[#17324d]">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#17324d] text-sm font-bold text-white">
            S
          </div>
          <span>Shopily</span>
        </Link>
        <div className="flex items-center gap-2">
          {user.is_platform_admin && (
            <Link
              href="/platform"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#e8f0ed] px-3 text-sm font-medium text-[#256d85] hover:bg-[#dcebe7]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin platform
            </Link>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
          >
            <LogOut className="h-3.5 w-3.5" /> Keluar
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-[#17324d]">Pilih toko</h1>
            <p className="mt-1 text-base text-[#66727b]">
              Buka dasbor toko atau daftarkan toko baru.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Toko baru
          </Button>
        </div>

        {!user.store_memberships || user.store_memberships.length === 0 ? (
          <div className="border border-[#dce3e4] bg-white">
            <EmptyState
              title="Belum ada toko"
              description="Buat toko pertama Anda untuk mulai mengelola produk dan pesanan."
              action={<Button onClick={() => setCreateOpen(true)}>Buat toko</Button>}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {user.store_memberships.map((m) => (
              <Link
                key={m.id}
                href={`/admin/${m.store.slug}`}
                className="flex min-h-40 flex-col justify-between border border-[#dce3e4] bg-white p-5 transition-colors hover:border-[#9bbec2]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#e8f0ed] text-[#256d85]">
                      <StoreIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#17324d]">{m.store.name}</h3>
                      <p className="font-mono text-xs text-[#66727b]">/store/{m.store.slug}</p>
                    </div>
                  </div>
                  <Badge status={m.store.status}>{m.store.status}</Badge>
                </div>
                <div className="mt-4 flex min-h-11 items-center justify-between gap-3 border-t border-[#e5eaea] pt-3 text-sm text-[#536874]">
                  <span>{m.role === 'owner' ? 'Pemilik' : 'Staf'}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#17324d]">
                    Buka dasbor <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat toko baru"
        description="Toko akan aktif setelah berhasil dibuat."
      >
        <form onSubmit={handleCreateStore} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#445b6c]">Nama toko</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Pagi Studio"
              className="min-h-12 w-full rounded-lg border border-[#cbd6d8] px-3 text-base"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#445b6c]">Deskripsi</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan produk yang dijual di toko Anda"
              className="min-h-24 w-full rounded-lg border border-[#cbd6d8] px-3 py-2 text-base"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={creating}>
              Buat dan aktifkan toko
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
