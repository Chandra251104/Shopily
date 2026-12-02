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
      notify(`Store "${store.name}" created and activated!`);
      setCreateOpen(false);
      router.push(`/admin/${store.slug}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create store.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center text-sm font-bold">
            S
          </div>
          <span>Shopily</span>
        </Link>
        <div className="flex items-center gap-2">
          {user.is_platform_admin && (
            <Link
              href="/platform"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Platform Admin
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
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Your Stores</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a store to manage or register a new storefront.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Store
          </Button>
        </div>

        {!user.store_memberships || user.store_memberships.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200">
            <EmptyState
              title="No stores yet"
              description="Create your first self-service store — it becomes active immediately."
              action={<Button onClick={() => setCreateOpen(true)}>Create First Store</Button>}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {user.store_memberships.map((m) => (
              <Link
                key={m.id}
                href={`/admin/${m.store.slug}`}
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                      <StoreIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 text-sm">{m.store.name}</h3>
                      <p className="text-xs font-mono text-slate-400">/store/{m.store.slug}</p>
                    </div>
                  </div>
                  <Badge status={m.store.status}>{m.store.status}</Badge>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <span className="capitalize">Role: {m.role}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                    Open Admin <ArrowRight className="h-3.5 w-3.5" />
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
        title="Create New Store"
        description="Your store will be activated immediately upon creation."
      >
        <form onSubmit={handleCreateStore} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Store Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Atelier Studio"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does your store sell?"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create & Activate Store
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
