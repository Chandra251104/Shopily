'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/toast-context';
import { StoreMembership } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/States';

interface StaffResponse {
  members: StoreMembership[];
  available_permissions: string[];
}

export default function StaffPage() {
  const { slug } = useParams<{ slug: string }>();
  const { notify } = useToast();

  const [members, setMembers] = useState<StoreMembership[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>(['products.manage', 'orders.manage']);
  const [saving, setSaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<StoreMembership | null>(null);
  const [manageTarget, setManageTarget] = useState<StoreMembership | null>(null);
  const [memberStatus, setMemberStatus] = useState<'active' | 'disabled'>('active');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<StaffResponse>(`/stores/${slug}/staff`);
      setError(null);
      setMembers(res.members);
      setPermissions(res.available_permissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff list.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const togglePerm = (perm: string) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}/staff`, {
        method: 'POST',
        body: JSON.stringify({ name, email, password, permissions: selectedPerms }),
      });
      notify('Staff member added.');
      setAddOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      setSelectedPerms(['products.manage', 'orders.manage']);
      load();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add staff.');
    } finally {
      setSaving(false);
    }
  };

  const openAccessEditor = (member: StoreMembership) => {
    setManageTarget(member);
    setSelectedPerms(member.permissions || []);
    setMemberStatus(member.status === 'disabled' ? 'disabled' : 'active');
  };

  const handleSaveAccess = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!manageTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}/staff/${manageTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: selectedPerms, status: memberStatus }),
      });
      notify('Staff access updated.');
      setManageTarget(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update staff access.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/stores/${slug}/staff/${removeTarget.id}`, { method: 'DELETE' });
      notify('Staff member removed.');
      setRemoveTarget(null);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove staff.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell storeSlug={slug}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Staff & Access Control</h2>
            <p className="text-xs text-slate-500">Create team accounts, control access by role, and disable access when needed.</p>
          </div>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add Staff
          </Button>
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        <Card>
          {loading ? (
            <div className="p-5">
              <LoadingSkeleton rows={3} />
            </div>
          ) : members.length === 0 ? (
            <EmptyState title="No team members yet" description="Add staff to delegate day-to-day store operations." action={<Button size="sm" onClick={() => setAddOpen(true)}>Add first staff member</Button>} />
          ) : (
            <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Permissions</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{m.user?.name}</p>
                        <p className="text-xs text-slate-500">{m.user?.email}</p>
                      </td>
                      <td className="px-5 py-3 capitalize text-xs font-semibold">{m.role}</td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(m.role === 'owner' ? ['All Owner Permissions'] : m.permissions || []).map((p) => (
                            <span key={p} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-700">
                              {p}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <Badge status={m.status}>{m.status}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {m.role !== 'owner' && (
                          <div className="inline-flex items-center gap-1">
                            <button onClick={() => openAccessEditor(m)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" title="Manage access" aria-label={`Manage access for ${m.user?.name}`}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setRemoveTarget(m)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                              title="Remove staff"
                              aria-label={`Remove ${m.user?.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#dce3e4] sm:hidden">
              {members.map((member) => <article key={member.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-base font-semibold text-[#17324d]">{member.user?.name}</p><p className="truncate text-sm text-[#66727b]">{member.user?.email}</p></div><Badge status={member.status}>{member.status}</Badge></div>
                <p className="text-sm capitalize text-[#536874]">{member.role === 'owner' ? 'Pemilik toko' : 'Staf'} · {member.permissions.length} izin</p>
                {member.role !== 'owner' && <div className="flex gap-2"><Button className="min-h-11 flex-1" variant="secondary" onClick={() => openAccessEditor(member)}>Atur akses</Button><Button className="min-h-11 flex-1" variant="danger" onClick={() => setRemoveTarget(member)}>Hapus staf</Button></div>}
              </article>)}
            </div>
            </>
          )}
        </Card>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Create staff access">
        <form onSubmit={handleAddStaff} className="space-y-4">
          {addError && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{addError}</div>}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Staff Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Initial password</label>
            <input
              type="password"
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-slate-500">At least 10 characters. Used when a new account is created; existing accounts keep their current password.</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">Permissions</label>
            <div className="grid grid-cols-2 gap-2">
              {permissions.map((perm) => (
                <label
                  key={perm}
                  className="flex items-center gap-2 text-xs rounded-lg border border-slate-200 px-3 py-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedPerms.includes(perm)}
                    onChange={() => togglePerm(perm)}
                  />
                  <span className="font-mono">{perm}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create staff access
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(manageTarget)} onClose={() => setManageTarget(null)} title="Manage staff access" description={manageTarget?.user?.email}>
        <form onSubmit={handleSaveAccess} className="space-y-5">
          <label className="block text-xs font-medium text-slate-700">Membership status
            <select value={memberStatus} onChange={(event) => setMemberStatus(event.target.value as 'active' | 'disabled')} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              <option value="active">Active</option><option value="disabled">Disabled</option>
            </select>
          </label>
          <fieldset>
            <legend className="mb-2 text-xs font-medium text-slate-700">Permissions</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {permissions.map((perm) => <label key={perm} className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs cursor-pointer">
                <input type="checkbox" checked={selectedPerms.includes(perm)} onChange={() => togglePerm(perm)} className="mt-0.5" />
                <span><span className="block font-mono text-slate-800">{perm}</span><span className="mt-0.5 block text-slate-500">{permissionDescription(perm)}</span></span>
              </label>)}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setManageTarget(null)}>Cancel</Button><Button type="submit" loading={saving}>Save access</Button></div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemove}
        loading={saving}
        title="Remove Staff Member"
        message={`Revoke store access for ${removeTarget?.user?.email}?`}
        confirmLabel="Remove"
      />
    </AdminShell>
  );
}

function permissionDescription(permission: string): string {
  const descriptions: Record<string, string> = {
    'products.manage': 'Create, update, and publish products.',
    'categories.manage': 'Organize and publish catalog categories.',
    'inventory.manage': 'Adjust stock and view movement history.',
    'orders.manage': 'View orders and update fulfillment status.',
    'customers.view': 'View customer profiles and order history.',
    'analytics.view': 'View revenue, sales, and payment reports.',
    'store.settings': 'Update store profile and business settings.',
  };
  return descriptions[permission] || 'Store access permission.';
}
