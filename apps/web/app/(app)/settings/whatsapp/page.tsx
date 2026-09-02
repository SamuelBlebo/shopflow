'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { get, post } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Toast, useToast } from '@/components/ui';
import { useSession } from '@/components/session-provider';

export default function WhatsAppSettingsPage() {
  const { can } = useSession();
  const [status, setStatus] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ phoneNumberId: '', accessToken: '', businessAccountId: '' });
  const [testPhone, setTestPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = () => get<any>('/whatsapp/status').then(setStatus).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    if (!form.phoneNumberId.trim() || !form.accessToken.trim()) {
      toast.show('Phone Number ID and access token are both required.');
      return;
    }
    setBusy(true);
    try {
      await post('/whatsapp/connect', {
        phoneNumberId: form.phoneNumberId.trim(),
        accessToken: form.accessToken.trim(),
        businessAccountId: form.businessAccountId.trim() || undefined,
      });
      toast.show('Connected');
      setForm({ phoneNumberId: '', accessToken: '', businessAccountId: '' });
      load();
    } catch (err) {
      toast.show((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try { await post('/whatsapp/disconnect'); toast.show('Disconnected'); load(); }
    catch (err) { toast.show((err as Error).message); }
    finally { setBusy(false); }
  }

  async function testWebhook() {
    if (!testPhone.trim()) { toast.show('Enter a phone number to send the test message to.'); return; }
    setBusy(true);
    try {
      const res = await post<{ sent: boolean; reason?: string }>('/whatsapp/test', { toPhoneE164: testPhone.trim() });
      toast.show(res.sent ? 'Test message sent — check that phone.' : (res.reason ?? 'Test failed.'));
    } catch (err) {
      toast.show((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const canWrite = can('settings.write');

  return (
    <>
      <PageHeader title="WhatsApp connection" sub="Meta Cloud API credentials for this business"
        right={<Link href="/settings" className="text-[13px] text-muted hover:text-ink">← Back to Settings</Link>} />
      <main className="p-5 flex-1 max-w-2xl">
        {error && <ErrorNote error={error} />}
        {!status && !error && <Loading />}

        {status && (
          <>
            <div className="card p-4 mb-3.5">
              <div className="flex items-center gap-2.5 mb-3">
                <h2 className="text-sm font-bold m-0">Status</h2>
                <span className={`badge ${status.connected ? 'badge-g' : 'badge-a'}`}>
                  {status.connected ? 'LIVE' : 'NOT CONNECTED'}
                </span>
              </div>
              <table className="w-full">
                <tbody>
                  <Row label="Phone Number ID" value={status.phoneNumberId ?? 'Not set'} mono />
                  <Row label="Business Account ID" value={status.businessAccountId ?? 'Not set'} mono />
                  <Row label="Connected since" value={status.connectedAt ? new Date(status.connectedAt).toLocaleString('en-GH') : '—'} />
                  <Row label="Last message received" value={status.lastEventAt ? new Date(status.lastEventAt).toLocaleString('en-GH') : 'None yet'} />
                  <Row label="Webhook URL" value={`${process.env.NEXT_PUBLIC_API_URL}/wa/webhook`} mono />
                </tbody>
              </table>
              {status.connected && canWrite && (
                <button className="btn btn-ghost btn-sm mt-3" disabled={busy} onClick={disconnect}>Disconnect</button>
              )}
            </div>

            {canWrite && (
              <div className="card p-4 mb-3.5">
                <h2 className="text-sm font-bold mb-1">{status.connected ? 'Reconnect / update credentials' : 'Connect'}</h2>
                <p className="text-[12px] text-muted mb-3">
                  Get these from your Meta App's WhatsApp product page — see docs/WHATSAPP_SETUP.md for the full walkthrough.
                </p>
                <form onSubmit={connect}>
                  <Field label="Phone Number ID" value={form.phoneNumberId}
                    onChange={(v) => setForm({ ...form, phoneNumberId: v })} placeholder="e.g. 109876543210987" />
                  <Field label="Access token" value={form.accessToken}
                    onChange={(v) => setForm({ ...form, accessToken: v })} type="password" placeholder="EAAG..." />
                  <Field label="Business Account ID (optional)" value={form.businessAccountId}
                    onChange={(v) => setForm({ ...form, businessAccountId: v })} placeholder="e.g. 123456789012345" />
                  <button className="btn btn-g mt-1" disabled={busy}>{busy ? 'Saving…' : 'Save & connect'}</button>
                </form>
              </div>
            )}

            {status.connected && canWrite && (
              <div className="card p-4">
                <h2 className="text-sm font-bold mb-1">Test Webhook</h2>
                <p className="text-[12px] text-muted mb-3">
                  Sends a real WhatsApp message through this connection — the surest way to confirm it's actually live.
                </p>
                <div className="flex gap-2">
                  <input className="field" placeholder="Phone number to test with, e.g. 0244000111"
                    value={testPhone} onChange={(e) => setTestPhone(e.target.value)} />
                  <button className="btn btn-g shrink-0" disabled={busy} onClick={testWebhook}>Send test</button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <tr>
      <td className="td text-muted">{label}</td>
      <td className={`td text-right ${mono ? 'data text-[11.5px]' : ''}`}>{value}</td>
    </tr>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
}) {
  return (
    <div className="mb-3">
      <label className="eyebrow block mb-1">{label}</label>
      <input className="field" type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
