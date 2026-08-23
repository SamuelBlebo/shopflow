'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SessionProvider, useSession } from '@/components/session-provider';
import { NAV, ROLE_HINT } from '@/lib/permissions';
import { Loading, ErrorNote } from '@/components/ui';

const DEV_USERS = [
  { id: 'dev_ama', label: 'Ama — Owner' },
  { id: 'dev_kojo', label: 'Kojo — Manager' },
  { id: 'dev_yaw', label: 'Yaw — Kitchen' },
  { id: 'dev_efua', label: 'Efua — Cashier' },
];

function Shell({ children }: { children: React.ReactNode }) {
  const { loading, error, errorStatus, businesses, active, can, switchBusiness, switchUser } = useSession();
  const path = usePathname();
  const [navOpen, setNavOpen] = useState(false);

  // Don't let the page behind the mobile drawer scroll while it's open.
  useEffect(() => {
    document.body.style.overflow = navOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [navOpen]);

  if (loading) return <div className="p-10"><Loading what="Opening your shop" /></div>;
  if (errorStatus === 403) {
    return (
      <div className="p-10 max-w-md mx-auto text-center">
        <div className="card p-6">
          <div className="font-semibold text-[15px]">Let's get you set up</div>
          <div className="text-muted text-[13px] mt-1.5">We couldn't find a ShopFlow account for this session.</div>
          <div className="flex items-center justify-center gap-2 mt-4">
            <Link href="/signup" className="btn btn-g btn-sm">Sign up</Link>
            <Link href="/login" className="btn btn-ghost btn-sm">Log in</Link>
          </div>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-10 max-w-lg mx-auto">
        <ErrorNote error={`${error} — is the API running on port 4000?`} />
      </div>
    );
  }
  if (!active) {
    return (
      <div className="p-10 max-w-md mx-auto text-center">
        <div className="card p-6">
          <div className="font-semibold text-[15px]">Create your business</div>
          <div className="text-muted text-[13px] mt-1.5">This account isn't attached to a shop yet.</div>
          <Link href="/onboarding" className="btn btn-g btn-sm inline-block mt-4">Set up my shop</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="lg:grid lg:grid-cols-[236px_1fr] min-h-screen">
      <div className="lg:hidden sticky top-0 z-20 bg-ink text-white flex items-center gap-3 px-4 py-3">
        <button onClick={() => setNavOpen(true)} aria-label="Open menu" className="text-[20px] leading-none px-1">☰</button>
        <div className="font-extrabold text-[16px] -tracking-[0.5px]">Shop<span className="text-gold">Flow</span></div>
      </div>

      {navOpen && <div className="lg:hidden fixed inset-0 bg-ink/50 z-30" onClick={() => setNavOpen(false)} />}

      <aside className={`bg-ink text-[#DCE6DF] flex flex-col fixed inset-y-0 left-0 z-40 w-[236px] transform transition-transform duration-200
        lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:z-auto ${navOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="px-4 pt-5 pb-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="font-extrabold text-[19px] -tracking-[0.5px]">Shop<span className="text-gold">Flow</span></div>
            <div className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#7E9689] mt-0.5">WhatsApp business OS</div>
          </div>
          <button onClick={() => setNavOpen(false)} aria-label="Close menu" className="lg:hidden text-[18px] leading-none px-1 text-[#7E9689]">✕</button>
        </div>

        <div className="px-3.5 py-3 border-b border-white/10">
          <label className="block font-mono text-[9.5px] tracking-[0.16em] uppercase text-[#7E9689] mb-1.5" htmlFor="biz">Business</label>
          <select id="biz" value={active.id} onChange={(e) => switchBusiness(e.target.value)}
            className="w-full bg-ink-2 text-[#EAF2ED] border border-white/15 rounded-lg px-2 py-1.5 text-[13px]">
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>

        <nav className="p-2 flex-1 overflow-y-auto">
          {NAV.map((group) => {
            const items = group.items.filter((i) => can(i.perm));
            if (!items.length) return null;
            return (
              <div key={group.group}>
                <div className="font-mono text-[9.5px] tracking-[0.16em] uppercase text-[#6D8377] px-2.5 pt-3.5 pb-1.5">{group.group}</div>
                {items.map((item) => (
                  <Link key={item.href} href={item.href} onClick={() => setNavOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] mb-px ${
                      path.startsWith(item.href) ? 'bg-service text-white font-semibold' : 'text-[#C3D3CA] hover:bg-white/5 hover:text-white'
                    }`}>
                    <span className="w-[18px] text-center opacity-90">{item.icon}</span>{item.label}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="px-3.5 py-3 border-t border-white/10">
          <label className="block font-mono text-[9.5px] tracking-[0.16em] uppercase text-[#7E9689] mb-1.5" htmlFor="who">Signed in as</label>
          <select id="who" defaultValue={typeof window !== 'undefined' ? localStorage.getItem('sf.devUser') ?? 'dev_ama' : 'dev_ama'}
            onChange={(e) => switchUser(e.target.value)}
            className="w-full bg-ink-2 text-[#EAF2ED] border border-white/15 rounded-lg px-2 py-1.5 text-[13px]">
            {DEV_USERS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
          <div className="text-[11px] text-[#7E9689] mt-1.5 leading-snug">{ROLE_HINT[active.role]}</div>
        </div>
      </aside>

      <div className="flex flex-col min-w-0">{children}</div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider><Shell>{children}</Shell></SessionProvider>;
}
