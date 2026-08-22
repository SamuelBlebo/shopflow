'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { get, session } from '@/lib/api';
import type { BusinessSummary } from '@/components/session-provider';

export default function DemoPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      session.devUser = 'dev_ama';
      try {
        const me = await get<{ businesses: BusinessSummary[] }>('/me');
        const demo = me.businesses.find((b) => b.slug === 'auntie-munis-kitchen') ?? me.businesses[0];
        if (!demo) throw new Error('Demo business not found — has the database been seeded?');
        session.businessId = demo.id;
        if (!cancelled) router.push('/orders');
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  return (
    <div className="min-h-screen bg-paper flex items-center justify-center px-6 text-center">
      {error
        ? <div className="text-pepper-deep text-[13.5px]">{error}</div>
        : <div className="text-muted text-[13.5px]">Loading the demo shop…</div>}
    </div>
  );
}
