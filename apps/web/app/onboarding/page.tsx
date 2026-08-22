'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { post, session } from '@/lib/api';

const BUSINESS_TYPES = ['Restaurant / chop bar', 'Bakery', 'Grocery / provisions', 'Fashion & retail', 'Salon / spa', 'Other'];

function OnboardingForm() {
  const router = useRouter();
  const phone = useSearchParams().get('phone') ?? '';
  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) { setError('Give your business a name.'); return; }
    setBusy(true);
    setError(null);
    try {
      const business = await post<{ id: string }>('/businesses', { name, phoneE164: phone, businessType });
      session.businessId = business.id;
      router.push('/menu');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="font-extrabold text-[19px] -tracking-[0.5px] block text-center mb-8">
          Shop<span className="text-gold">Flow</span>
        </Link>
        <div className="card p-6">
          <h1 className="font-bold text-[17px]">Tell us about your business</h1>
          <p className="text-muted text-[13px] mt-1">Two fields and you're in.</p>

          <form onSubmit={submit} className="mt-5">
            <label className="eyebrow block mb-1" htmlFor="name">Business name</label>
            <input id="name" className="field" placeholder="Auntie Muni's Kitchen" value={name}
              onChange={(e) => setName(e.target.value)} autoFocus />

            <label className="eyebrow block mb-1 mt-3" htmlFor="type">Business type</label>
            <select id="type" className="field" value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
              {BUSINESS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>

            {error && <div className="text-pepper-deep text-[12.5px] mt-2">{error}</div>}

            <button className="btn btn-g w-full mt-4" disabled={busy}>{busy ? 'Setting up…' : 'Create my shop'}</button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingForm />
    </Suspense>
  );
}
