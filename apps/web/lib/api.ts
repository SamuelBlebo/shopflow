'use client';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';

/** Dev sign-in until Clerk is wired: pick a seeded user in the rail. */
export const session = {
  get devUser() { return typeof window === 'undefined' ? '' : localStorage.getItem('sf.devUser') ?? 'dev_ama'; },
  set devUser(v: string) { localStorage.setItem('sf.devUser', v); },
  get businessId() { return typeof window === 'undefined' ? '' : localStorage.getItem('sf.businessId') ?? ''; },
  set businessId(v: string) { localStorage.setItem('sf.businessId', v); },
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Dev-User': session.devUser,
      ...(session.businessId ? { 'X-Business-Id': session.businessId } : {}),
      ...(init.headers ?? {}),
    },
  });

  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    throw new ApiError(problem.detail ?? 'Something went wrong.', res.status);
  }
  return res.status === 204 ? (null as T) : res.json();
}

/**
 * Temporary stand-in for real Clerk identities: a phone number maps to a
 * stable pseudo-user so signup and login can share one lookup key. Swap for
 * real Clerk session tokens later — nothing else in the app depends on this shape.
 */
export const devUserForPhone = (phone: string) => `dev_${phone.replace(/\D/g, '')}`;

export const get = <T>(p: string) => api<T>(p);
export const post = <T>(p: string, body?: unknown) => api<T>(p, { method: 'POST', body: JSON.stringify(body ?? {}) });
export const patch = <T>(p: string, body: unknown) => api<T>(p, { method: 'PATCH', body: JSON.stringify(body) });
export const del = <T>(p: string) => api<T>(p, { method: 'DELETE' });
