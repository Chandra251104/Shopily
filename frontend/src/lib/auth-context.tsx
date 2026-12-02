'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from './api';
import { User } from './types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    password_confirmation: string;
    store_name?: string;
  }) => Promise<{ user: User; created_store?: { slug: string } | null }>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<User | null>;
  hasStorePermission: (storeSlug: string, permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    await Promise.resolve();
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const data = await apiFetch<{ user: User }>('/auth/me');
      setUser(data.user);
      return data.user;
    } catch {
      setAuthToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    password_confirmation: string;
    store_name?: string;
  }) => {
    const data = await apiFetch<{
      token: string;
      user: User;
      created_store?: { slug: string } | null;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    setUser(data.user);
    return { user: data.user, created_store: data.created_store };
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken(null);
    setUser(null);
  };

  const hasStorePermission = (storeSlug: string, permission: string) => {
    const membership = user?.store_memberships?.find((m) => m.store?.slug === storeSlug);
    if (!membership || membership.status !== 'active') return false;
    if (membership.role === 'owner') return true;
    return membership.permissions?.includes(permission) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, refreshMe, hasStorePermission }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function useStoreCurrency(storeSlug: string): string {
  const { user } = useAuth();
  return user?.store_memberships?.find((membership) => membership.store?.slug === storeSlug)?.store.currency || 'IDR';
}
