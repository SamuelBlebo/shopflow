'use client';
import { useEffect, useState } from 'react';
import { get, patch } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Toast, useToast } from '@/components/ui';

export default function SettingsPage() {
  const [business, setBusiness] = useState<any | null>(null);
  const [status, setStatus] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    Promise.all([get<any>('/businesses/current'), get<any>('/whatsapp/status')])
      .then(([b, s]) => { setBusiness(b); setStatus(s); })
      .catch((e) => setError(e.message));
  }, []);

  async function save(field: string, value: unknown) {
    try { await patch('/businesses/current', { [field]: value }); setBusiness({ ...business, [field]: value }); toast.show('Saved'); }
    catch (e) { toast.show((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="Settings" sub="Business, WhatsApp and payouts" />
      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} />}
        {!business && !error && <Loading />}

        {business && status && (
          <div className="grid gap-3.5" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
            <div className="card p-4">
              <div className="flex items-center gap-2.5 mb-3">
                <h2 className="text-sm font-bold m-0">WhatsApp connection</h2>
                <span className={`badge ${status.connected ? 'badge-g' : 'badge-a'}`}>{status.connected ? 'LIVE' : 'NOT CONNECTED'}</span>
              </div>
              <table className="w-full">
                <tbody>
                  <Row label="Business number" value={business.phoneE164} mono />
                  <Row label="Phone number ID" value={status.phoneNumberId ?? 'Not connected yet'} mono />
                  <Row label="Webhook" value={`${process.env.NEXT_PUBLIC_API_URL}/wa/webhook`} mono />
                  <Row label="Last event" value={status.lastEventAt ? new Date(status.lastEventAt).toLocaleString('en-GH') : 'None yet'} />
                </tbody>
              </table>
              {!status.connected && (
                <p className="text-[12px] text-muted mt-3">
                  Connect the number your customers already message. They keep chatting exactly as they do today.
                </p>
              )}
            </div>

            <div className="card p-4">
              <h2 className="text-sm font-bold mb-3">Getting paid</h2>
              <table className="w-full">
                <tbody>
                  <Row label="MTN MoMo" value={business.momoMtnNumber ?? 'Not added'} mono />
                  <Row label="Telecel Cash" value={business.momoTelecelNumber ?? 'Not added'} mono />
                  <Row label="Verification" value={business.autoVerifyPayments ? 'Automatic' : 'Manual'} />
                </tbody>
              </table>
            </div>

            <div className="card p-4" style={{ gridColumn: '1 / -1' }}>
              <h2 className="text-sm font-bold mb-3">Auto-replies</h2>
              <label className="flex items-center gap-2.5 text-[13px]">
                <input type="checkbox" checked={business.autoReplyEnabled}
                  onChange={(e) => save('autoReplyEnabled', e.target.checked)} />
                Answer menu, availability and order-status questions without me
              </label>
              <p className="text-[11.5px] text-muted mt-2">
                Anything the rules don&apos;t understand always goes to a human. ShopFlow never confirms an order by itself.
              </p>
            </div>
          </div>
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
