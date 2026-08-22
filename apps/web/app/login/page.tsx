'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, devUserForPhone, get, session } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (phone.trim().length < 9) { setError('Enter a valid phone number.'); return; }
    setBusy(true);
    setError(null);
    session.devUser = devUserForPhone(phone);
    try {
      await get('/me');
      router.push('/orders');
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('No account found for this number.');
      } else {
        setError((err as Error).message);
      }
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
          <h1 className="font-bold text-[17px]">Log in</h1>
          <p className="text-muted text-[13px] mt-1">Enter the phone number you signed up with.</p>

          <form onSubmit={submit} className="mt-5">
            <label className="eyebrow block mb-1" htmlFor="phone">Phone number</label>
            <input id="phone" className="field" placeholder="0244 000 111" value={phone}
              onChange={(e) => setPhone(e.target.value)} autoFocus />

            {error && (
              <div className="text-pepper-deep text-[12.5px] mt-2">
                {error} {error.startsWith('No account') && <Link href="/signup" className="underline">Sign up</Link>}
              </div>
            )}

            <button className="btn btn-g w-full mt-4" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
          </form>
        </div>
        <div className="text-center text-[12px] text-muted mt-4">
          Just want to look around? <Link href="/demo" className="text-service font-medium">See the demo</Link>
        </div>
      </div>
    </div>
  );
}
