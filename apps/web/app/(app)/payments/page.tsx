'use client';
import { useCallback, useEffect, useState } from 'react';
import { get, post } from '@/lib/api';
import { formatGHS } from '@/lib/money';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Empty, Toast, useToast } from '@/components/ui';

export default function PaymentsPage() {
  const [queue, setQueue] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    try { setQueue(await get('/payments')); setError(null); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(p: any, ok: boolean) {
    try {
      if (ok) { await post(`/payments/${p.id}/verify`); toast.show(`${p.order.reference} marked paid — confirmation sent`); }
      else { await post(`/payments/${p.id}/reject`, { reason: 'Reference did not match' }); toast.show(`${p.externalRef} rejected`); }
      void load();
    } catch (e) { toast.show((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="Payments" sub="Mobile money waiting on your yes" />
      <main className="p-5 flex-1">
        <div className="flex gap-2.5 items-start px-3 py-2.5 rounded-lg bg-gold-soft border border-[#EBD9AA] text-[13px] mb-3">
          📲 <div><strong>Manual verification for now.</strong> Paste the reference from the MoMo SMS. When the MTN API goes live,
          this queue only shows mismatches.</div>
        </div>

        {error && <ErrorNote error={error} retry={load} />}
        {!queue && !error && <Loading />}
        {queue?.length === 0 && <Empty title="Nothing waiting" hint="Every order is settled." />}

        {!!queue?.length && (
          <div className="card overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr>
                <th className="th">Ref</th><th className="th">Order</th><th className="th">Customer</th>
                <th className="th">Amount</th><th className="th">Expected</th><th className="th" />
              </tr></thead>
              <tbody>
                {queue.map((p) => {
                  const mismatch = p.amountMinor !== p.order.totalMinor;
                  return (
                    <tr key={p.id} className={mismatch ? 'bg-gold-soft' : ''}>
                      <td className="td data">{p.externalRef ?? '—'}</td>
                      <td className="td oid">{p.order.reference}</td>
                      <td className="td">{p.order.customer?.name ?? p.order.customer?.phoneE164}</td>
                      <td className="td money font-bold">{formatGHS(p.amountMinor)}</td>
                      <td className="td money">
                        {formatGHS(p.order.totalMinor)}
                        {mismatch && <span className="badge badge-a ml-2">MISMATCH</span>}
                      </td>
                      <td className="td text-right whitespace-nowrap">
                        <button className="btn btn-sm btn-g mr-1.5" onClick={() => act(p, true)}>Mark paid</button>
                        <button className="btn btn-sm btn-ghost" onClick={() => act(p, false)}>Reject</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}
