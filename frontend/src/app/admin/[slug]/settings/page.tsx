'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import { StoreSummary } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

export default function StoreSettingsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    email: '',
    phone: '',
    address: '',
    currency: 'IDR',
    flat_shipping_fee: '15000',
    low_stock_threshold: '5',
    subdomain: '',
    custom_domain: '',
  });

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ store: StoreSummary }>(`/stores/${slug}`);
      setError(null);
      const s = res.store;
      setForm({
        name: s.name || '',
        description: s.description || '',
        email: s.email || '',
        phone: s.phone || '',
        address: s.address || '',
        currency: s.currency || 'IDR',
        flat_shipping_fee: String(s.settings?.flat_shipping_fee ?? 15000),
        low_stock_threshold: String(s.settings?.low_stock_threshold ?? 5),
        subdomain: s.subdomain || '',
        custom_domain: s.custom_domain || '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load store settings.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          email: form.email || null,
          phone: form.phone || null,
          address: form.address || null,
          currency: form.currency,
          subdomain: form.subdomain || null,
          custom_domain: form.custom_domain || null,
          settings: {
            flat_shipping_fee: Number(form.flat_shipping_fee || 0),
            low_stock_threshold: Number(form.low_stock_threshold || 5),
          },
        }),
      });
      notify('Store settings updated.');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell storeSlug={slug}>
      <div className="max-w-2xl space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Store Settings</h2>
          <p className="text-xs text-slate-500">
            Configure store identity, shipping fees, and reserved future domain metadata.
          </p>
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        <Card>
          <CardHeader title="General Profile & Operations" />
          {loading ? (
            <div className="p-5">
              <LoadingSkeleton rows={4} />
            </div>
          ) : (
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Store Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Business Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="max-w-xs">
                <label className="block text-xs font-medium text-slate-700 mb-1">Store Currency (ISO 4217)</label>
                <input
                  required
                  minLength={3}
                  maxLength={3}
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono uppercase"
                />
                <p className="mt-1 text-[11px] text-slate-400">Prices are displayed and stored in this currency.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Flat Shipping Fee (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.flat_shipping_fee}
                    onChange={(e) => setForm({ ...form, flat_shipping_fee: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Default Low-Stock Alert</label>
                  <input
                    type="number"
                    min={0}
                    value={form.low_stock_threshold}
                    onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Subdomain <span className="text-slate-400">(Reserved for future)</span>
                  </label>
                  <input
                    value={form.subdomain}
                    onChange={(e) => setForm({ ...form, subdomain: e.target.value })}
                    placeholder="e.g. technova"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Custom Domain <span className="text-slate-400">(Reserved for future)</span>
                  </label>
                  <input
                    value={form.custom_domain}
                    onChange={(e) => setForm({ ...form, custom_domain: e.target.value })}
                    placeholder="shop.yourdomain.com"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div className="pt-2">
                <Button type="submit" loading={saving}>
                  Save Store Settings
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
