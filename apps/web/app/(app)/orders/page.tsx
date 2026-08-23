'use client';
import { useCallback, useEffect, useState } from 'react';
import { get, post } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { formatGHS } from '@/lib/money';
import { useSession } from '@/components/session-provider';
import { PageHeader } from '@/components/page-header';
import { Avatar, Loading, ErrorNote, Toast, useToast } from '@/components/ui';

const COLUMNS = [
  { key: 'PENDING', name: 'Pending', dot: '#8A5D00' },
  { key: 'CONFIRMED', name: 'Confirmed', dot: '#1E7A4F' },
  { key: 'PREPARING', name: 'Preparing', dot: '#D99B1F' },
  { key: 'READY', name: 'Ready', dot: '#0F241D' },
  { key: 'OUT_FOR_DELIVERY', name: 'Out for delivery', dot: '#3B6FB0' },
  { key: 'DELIVERED', name: 'Delivered', dot: '#67746B' },
  { key: 'CANCELLED', name: 'Cancelled', dot: '#C0402B' },
] as const;

type Board = Record<string, any[]>;

export default function OrdersPage() {
  const { can, active } = useSession();
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    try { setBoard(await get<Board>('/orders/board')); setError(null); }
    catch (e) { setError((e as Error).message); }
  }, []);

  useEffect(() => { void load(); }, [load, active?.id]);

  // Realtime: everyone's board moves together.
  useEffect(() => {
    const socket = getSocket();
    const refresh = () => void load();
    socket.on('order.created', refresh);
    socket.on('order.updated', refresh);
    return () => { socket.off('order.created', refresh); socket.off('order.updated', refresh); };
  }, [load]);

  /** Optimistic: on a 3G tap the staff member must not wait for the server. */
  async function advance(order: any) {
    const from = order.status;
    const idx = COLUMNS.findIndex((c) => c.key === from);
    const next = COLUMNS[idx + 1];
    if (!next || from === 'DELIVERED' || from === 'CANCELLED') return;

    setBoard((b) => {
      if (!b) return b;
      const copy: Board = { ...b };
      copy[from] = copy[from].filter((o) => o.id !== order.id);
      copy[next.key] = [{ ...order, status: next.key }, ...(copy[next.key] ?? [])];
      return copy;
    });

    try {
      await post(`/orders/${order.id}/advance`);
      toast.show(next.key === 'DELIVERED' ? `${order.reference} delivered — stock reduced` : `${order.reference} → ${next.name}`);
    } catch (e) {
      toast.show((e as Error).message);
    } finally {
      void load(); // reconcile against the server, always
    }
  }

  return (
    <>
      <PageHeader title="Orders" sub="Tap a ticket to push it to the next stage" />
      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} retry={load} />}
        {!board && !error && <Loading what="Loading the board" />}

        {board && (
          <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory">
            {COLUMNS.map((col) => {
              const list = board[col.key] ?? [];
              return (
                <div key={col.key} className="min-w-[216px] flex-1 bg-white/60 border border-line rounded-[10px] flex flex-col snap-start">
                  <div className="px-3 py-2.5 border-b border-line flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: col.dot }} />
                    <span className="text-xs font-bold">{col.name}</span>
                    <span className="ml-auto font-mono text-[11px] text-muted">{list.length}</span>
                  </div>
                  <div className="p-2.5 flex flex-col gap-2 min-h-[80px]">
                    {list.length === 0 && <div className="text-xs text-muted px-0.5 py-1.5">No orders here yet</div>}
                    {list.map((order) => (
                      <button key={order.id} onClick={() => advance(order)} disabled={!can('orders.write')}
                        className="card p-2.5 text-left w-full hover:border-service disabled:hover:border-line">
                        <div className="flex items-center gap-2">
                          <span className="oid text-[11px] text-muted">{order.reference}</span>
                          <span className={`badge ml-auto ${order.paymentStatus === 'VERIFIED' ? 'badge-g' : 'badge-a'}`}>
                            {order.paymentStatus === 'VERIFIED' ? 'PAID' : 'UNPAID'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <Avatar name={order.customer?.name} size={5} />
                          <div className="font-semibold text-[13px]">{order.customer?.name ?? order.customer?.phoneE164}</div>
                        </div>
                        <div className="text-xs text-muted mt-0.5">
                          {order.items.map((i: any) => `${i.quantity}× ${i.productName}`).join(', ')}
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                          {/* Kitchen never sees money. */}
                          <span className="money font-bold text-[13px]">
                            {can('orders.seePrices') ? formatGHS(order.totalMinor) : '—'}
                          </span>
                          <span className="badge">{order.source}</span>
                          {!['DELIVERED', 'CANCELLED'].includes(order.status) && can('orders.write') && (
                            <span className="ml-auto text-[11px] text-service font-semibold">advance →</span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}
