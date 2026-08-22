import { AsyncLocalStorage } from 'node:async_hooks';
import { Role } from '@prisma/client';

export interface TenantContext {
  businessId: string;
  userId: string;
  role: Role;
}

export const tenantStorage = new AsyncLocalStorage<TenantContext>();

/** Throws if called outside a tenant-scoped request — that is the point. */
export function currentTenant(): TenantContext {
  const ctx = tenantStorage.getStore();
  if (!ctx) throw new Error('No tenant context. Did this route skip TenantGuard?');
  return ctx;
}

export const currentTenantOrNull = () => tenantStorage.getStore() ?? null;
