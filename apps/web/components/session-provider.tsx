'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { ApiError, get, session } from '@/lib/api';
import { resetSocket } from '@/lib/socket';
import type { Role } from '@/lib/permissions';

export interface BusinessSummary {
  id: string; name: string; slug: string; role: Role;
  permissions: string[]; whatsappConnected: boolean;
}

interface SessionState {
  loading: boolean;
  error: string | null;
  /** HTTP status behind `error`, when known — e.g. 403 means "no ShopFlow account for this session". */
  errorStatus: number | null;
  user: { id: string; fullName: string } | null;
  businesses: BusinessSummary[];
  active: BusinessSummary | null;
  can: (permission: string) => boolean;
  switchBusiness: (id: string) => void;
  switchUser: (devUser: string) => void;
}

const Ctx = createContext<SessionState | null>(null);
export const useSession = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Omit<SessionState, 'can' | 'switchBusiness' | 'switchUser'>>({
    loading: true, error: null, errorStatus: null, user: null, businesses: [], active: null,
  });

  async function load() {
    setState((s) => ({ ...s, loading: true, error: null, errorStatus: null }));
    try {
      const me = await get<{ user: any; businesses: BusinessSummary[] }>('/me');
      const stored = session.businessId;
      const active = me.businesses.find((b) => b.id === stored) ?? me.businesses[0] ?? null;
      if (active) session.businessId = active.id;
      setState({ loading: false, error: null, errorStatus: null, user: me.user, businesses: me.businesses, active });
    } catch (err) {
      const status = err instanceof ApiError ? err.status : null;
      setState((s) => ({ ...s, loading: false, error: (err as Error).message, errorStatus: status }));
    }
  }

  useEffect(() => { void load(); }, []);

  const value: SessionState = {
    ...state,
    can: (permission) => !!state.active?.permissions.includes(permission),
    switchBusiness: (id) => {
      session.businessId = id;
      resetSocket();
      setState((s) => ({ ...s, active: s.businesses.find((b) => b.id === id) ?? s.active }));
    },
    switchUser: (devUser) => {
      session.devUser = devUser;
      resetSocket();
      void load();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
