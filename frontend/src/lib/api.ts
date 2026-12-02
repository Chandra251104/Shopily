export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('shopily_token');
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      localStorage.setItem('shopily_token', token);
    } else {
      localStorage.removeItem('shopily_token');
    }
  } catch {
    // Authentication storage can be unavailable in restricted browser contexts.
  }
}

export function getCartToken(storeSlug: string): string {
  if (typeof window === 'undefined') return '';
  const key = `shopily_cart_${storeSlug}`;
  let existing = localStorage.getItem(key);
  if (!existing) {
    existing = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    localStorage.setItem(key, existing);
  }
  return existing;
}

interface FetchOptions extends RequestInit {
  cartToken?: string;
}

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.cartToken) {
    headers['X-Cart-Token'] = options.cartToken;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const json = await res.json().catch(() => ({
    success: false,
    message: `Request failed with status ${res.status}`,
  }));

  if (!res.ok || json.success === false) {
    const firstError = json.errors
      ? (Object.values(json.errors).flat()[0] as string | undefined)
      : undefined;
    throw new ApiError(firstError || json.message || 'Request failed', res.status, json.errors);
  }

  return json.data as T;
}
