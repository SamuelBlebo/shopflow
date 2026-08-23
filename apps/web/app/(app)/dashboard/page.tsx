'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { get, post } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { formatGHS } from '@/lib/money';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Toast, useToast, useCountUp } from '@/components/ui';
import { useSession } from '@/components/session-provider';

export default function DashboardPage() {
  const { can } = useSession();
  const [summary, setSummary] = useState<any | null>(null);
  const [days, setDays] = useState<any[]>([]);
  const [top, setTop] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [board, setBoard] = useState<Record<string, any[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [demoRunning, setDemoRunning] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    Promise.all([
      get<any>('/analytics/summary'),
      get<any[]>('/analytics/revenue?days=7'),
      get<any[]>('/analytics/top-products'),
      get<any[]>('/inventory/alerts'),
      get<any[]>('/payments'),
      get<Record<string, any[]>>('/orders/board'),
    ]).then(([s, d, t, low, pay, b]) => {
      setSummary(s); setDays(d); setTop(t); setLowStock(low); setPayments(pay); setBoard(b);
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  // Live: a demo run (or any real order) moves these numbers without a refresh.
  useEffect(() => {
    const socket = getSocket();
    const refresh = () => load();
    const onOrderCreated = (order: any) => { toast.show(`New order — ${order.reference}`); refresh(); };
    const onOrderUpdated = (payload: { order: any; from: string }) => {
      if (payload.order.status === 'READY') toast.show(`Order ready — ${payload.order.reference}`);
      refresh();
    };
    const onLowStock = (e: { name: string }) => toast.show(`Low stock — ${e.name}`);
    const onPayment = (e: { amountMinor: number }) => toast.show(`Payment received — ${formatGHS(e.amountMinor)}`);
    socket.on('order.created', onOrderCreated);
    socket.on('order.updated', onOrderUpdated);
    socket.on('inventory.low', onLowStock);
    socket.on('payment.received', onPayment);
    return () => {
      socket.off('order.created', onOrderCreated);
      socket.off('order.updated', onOrderUpdated);
      socket.off('inventory.low', onLowStock);
      socket.off('payment.received', onPayment);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  async function runDemo() {
    setDemoRunning(true);
    try {
      await post('/demo/run');
      toast.show('Demo order started — watch the inbox and orders board');
      setTimeout(() => setDemoRunning(false), 40000);
    } catch (e) {
      toast.show((e as Error).message);
      setDemoRunning(false);
    }
  }

  async function resetDemo() {
    try { await post('/demo/reset'); toast.show('Demo reset'); setDemoRunning(false); load(); }
    catch (e) { toast.show((e as Error).message); }
  }

  const max = Math.max(1, ...days.map((d) => d.revenueMinor));
  const pendingOrders = board.PENDING?.length ?? 0;
  const paymentsAwaitingMinor = payments.reduce((sum, p) => sum + p.amountMinor, 0);

  const attention = [
    pendingOrders > 0 && {
      href: '/orders', icon: '▦', count: pendingOrders,
      label: (n: number) => `${n === 1 ? 'order needs' : 'orders need'} confirming.`,
    },
    lowStock.length > 0 && {
      href: '/inventory', icon: '◫', count: lowStock.length,
      label: (n: number) => `${n === 1 ? 'item is' : 'items are'} low on stock.`,
    },
    payments.length > 0 && {
      href: '/payments', icon: '₵', count: payments.length,
      label: (n: number) => `${n === 1 ? 'payment' : 'payments'} awaiting verification (${formatGHS(paymentsAwaitingMinor)}).`,
    },
    summary?.unansweredMessages > 0 && {
      href: '/inbox', icon: '⏱', count: summary.unansweredMessages,
      label: (n: number) => `WhatsApp ${n === 1 ? 'message is' : 'messages are'} waiting for a human reply.`,
    },
  ].filter(Boolean) as { href: string; icon: string; count: number; label: (n: number) => string }[];

  return (
    <>
      <PageHeader title="Dashboard" sub="What today actually made"
        right={can('orders.write') ? (
          <>
            <button className="btn btn-sm btn-ghost" onClick={resetDemo}>Reset demo</button>
            <button className="btn btn-sm" onClick={runDemo} disabled={demoRunning}>
              {demoRunning ? 'Running…' : 'Run demo order'}
            </button>
          </>
        ) : null} />
      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} />}
        {!summary && !error && <Loading />}

        {summary && (
          <>
            <div className="grid gap-3 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
              <Stat label="Revenue today" value={summary.revenueTodayMinor} format={formatGHS} />
              <Stat label="Revenue this month" value={summary.revenueMonthMinor} format={formatGHS} />
              <Stat label="Orders today" value={summary.ordersToday} note={`${formatGHS(summary.averageTicketMinor)} average ticket`} />
              <Stat label="From WhatsApp" value={summary.channelSplit?.WHATSAPP ?? 0} format={(n) => `${n}%`}
                note={`${summary.channelSplit?.QR ?? 0}% scanned the QR`} />
            </div>

            {attention.length > 0 && (
              <div className="card p-4 mb-3.5">
                <h2 className="text-sm font-bold mb-2">Needs your attention</h2>
                <div className="grid gap-2">
                  {attention.map((a) => (
                    <AttentionRow key={a.href + a.icon} {...a} />
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-3.5">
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
          </>
        )}
      </main>
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}

function Stat({ label, value, note, format = String }: { label: string; value: number; note?: string; format?: (n: number) => string }) {
  const animated = useCountUp(value);
  return (
    <div className="card p-3.5">
      <div className="eyebrow">{label}</div>
      <div className="font-mono text-[25px] font-bold -tracking-[1px] mt-1.5 tabular-nums">{format(animated)}</div>
      {note && <div className="text-[11.5px] text-muted mt-0.5">{note}</div>}
    </div>
  );
}

function AttentionRow({ href, icon, count, label }: { href: string; icon: string; count: number; label: (n: number) => string }) {
  const animated = useCountUp(count);
  return (
    <Link href={href}
      className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-gold-soft border border-[#EBD9AA] text-[13px] hover:brightness-95">
      <span>{icon}</span>
      <span className="font-mono font-bold tabular-nums">{animated}</span>
      <div>{label(count)}</div>
    </Link>
  );
}
