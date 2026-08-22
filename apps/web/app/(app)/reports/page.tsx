'use client';
import { useEffect, useState } from 'react';
import { get } from '@/lib/api';
import { formatGHS } from '@/lib/money';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote } from '@/components/ui';

export default function ReportsPage() {
  const [summary, setSummary] = useState<any | null>(null);
  const [days, setDays] = useState<any[]>([]);
  const [top, setTop] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([get<any>('/analytics/summary'), get<any[]>('/analytics/revenue?days=7'), get<any[]>('/analytics/top-products')])
      .then(([s, d, t]) => { setSummary(s); setDays(d); setTop(t); })
      .catch((e) => setError(e.message));
  }, []);

  const max = Math.max(1, ...days.map((d) => d.revenueMinor));

  return (
    <>
      <PageHeader title="Reports" sub="What today actually made" />
      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} />}
        {!summary && !error && <Loading />}

        {summary && (
          <>
            <div className="grid gap-3 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
              <Stat label="Revenue today" value={formatGHS(summary.revenueTodayMinor)} />
              <Stat label="Revenue this month" value={formatGHS(summary.revenueMonthMinor)} />
              <Stat label="Orders today" value={String(summary.ordersToday)} note={`${formatGHS(summary.averageTicketMinor)} average ticket`} />
              <Stat label="From WhatsApp" value={`${summary.channelSplit?.WHATSAPP ?? 0}%`} note={`${summary.channelSplit?.QR ?? 0}% scanned the QR`} />
            </div>

            <div className="grid gap-3.5" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
              <div className="card p-4">
                <div className="flex items-baseline gap-2.5 mb-3">
                  <h2 className="text-sm font-bold m-0">Revenue per day</h2><span className="text-xs text-muted">Last 7 days</span>
                </div>
                <div className="flex items-end gap-2.5 h-44 pt-2">
                  {days.map((d, i) => (
                    <div key={d.day} className="flex-1 flex flex-col justify-end items-center gap-1.5 h-full">
                      <span className="font-mono text-[10.5px] font-bold">{Math.round(d.revenueMinor / 100)}</span>
                      <div className={`w-full rounded-t ${i === days.length - 1 ? 'bg-service' : 'bg-ink'}`}
                        style={{ height: `${(d.revenueMinor / max) * 100}%`, minHeight: 3 }} />
                      <span className="font-mono text-[10px] text-muted">
                        {new Date(d.day).toLocaleDateString('en-GH', { weekday: 'short' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card p-4">
                <div className="flex items-baseline gap-2.5 mb-3">
                  <h2 className="text-sm font-bold m-0">Best sellers</h2><span className="text-xs text-muted">All time</span>
                </div>
                <table className="w-full">
                  <tbody>
                    {top.map((p) => (
                      <tr key={p.name}>
                        <td className="td">{p.name}</td>
                        <td className="td data text-muted">{p.qtySold} sold</td>
                        <td className="td money text-right font-bold">{formatGHS(p.revenueMinor)}</td>
                      </tr>
                    ))}
                    {!top.length && <tr><td className="td text-muted">Nothing delivered yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            {summary.unansweredMessages > 0 && (
              <div className="card p-4 mt-3.5">
                <h2 className="text-sm font-bold mb-2">Needs your attention</h2>
                <div className="flex gap-2.5 px-3 py-2.5 rounded-lg bg-gold-soft border border-[#EBD9AA] text-[13px]">
                  ⏱ <div>{summary.unansweredMessages} WhatsApp {summary.unansweredMessages === 1 ? 'message is' : 'messages are'} waiting for a human reply.</div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card p-3.5">
      <div className="eyebrow">{label}</div>
      <div className="font-mono text-[25px] font-bold -tracking-[1px] mt-1.5 tabular-nums">{value}</div>
      {note && <div className="text-[11.5px] text-muted mt-0.5">{note}</div>}
    </div>
  );
}
