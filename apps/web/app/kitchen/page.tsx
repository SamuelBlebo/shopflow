'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { get, post } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { SessionProvider, useSession } from '@/components/session-provider';
import { Toast, useToast } from '@/components/ui';

const COLUMNS = [
  { key: 'PENDING', name: 'Pending', dot: '#8A5D00' },
  { key: 'CONFIRMED', name: 'Confirmed', dot: '#1E7A4F' },
  { key: 'PREPARING', name: 'Preparing', dot: '#D99B1F' },
  { key: 'READY', name: 'Ready', dot: '#0F241D' },
] as const;

const ACTIONS: Record<string, { key: string; label: string; run: (id: string) => Promise<unknown> }> = {
  PENDING: { key: 'c', label: 'Confirm', run: (id) => post(`/orders/${id}/advance`) },
  CONFIRMED: { key: 'p', label: 'Start preparing', run: (id) => post(`/orders/${id}/advance`) },
  PREPARING: { key: 'r', label: 'Mark ready', run: (id) => post(`/orders/${id}/advance`) },
  // READY -> DELIVERED skips the delivery-logistics hop /advance would take (READY -> OUT_FOR_DELIVERY).
  // A kitchen tablet has no concept of "out for delivery" — the ticket is done once handed off.
  READY: { key: 'd', label: 'Mark delivered', run: (id) => post(`/orders/${id}/status`, { toStatus: 'DELIVERED' }) },
};

type Board = Record<string, any[]>;

export default function KitchenPage() {
  return (
    <SessionProvider>
      <KitchenShell />
    </SessionProvider>
  );
}

function KitchenShell() {
  const { loading, error, active, can } = useSession();
  const [board, setBoard] = useState<Board | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [fullscreen, setFullscreen] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    try { setBoard(await get<Board>('/orders/board')); setBoardError(null); }
    catch (e) { setBoardError((e as Error).message); }
  }, []);

  useEffect(() => { if (active) void load(); }, [active, load]);

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => void load();
    socket.on('order.created', refresh);
    socket.on('order.updated', refresh);
    return () => { socket.off('order.created', refresh); socket.off('order.updated', refresh); };
  }, [load]);

  // Ticket-age timers tick display-only, once a second — no polling, data itself only moves via sockets.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const allOrders = COLUMNS.flatMap((c) => board?.[c.key] ?? []);

  const act = useCallback(async (order: any) => {
    if (!can('orders.write')) return;
    const action = ACTIONS[order.status];
    if (!action) return;
    setSelectedId(order.id);
    setBoard((b) => {
      if (!b) return b;
      const copy: Board = { ...b };
      copy[order.status] = (copy[order.status] ?? []).filter((o) => o.id !== order.id);
      return copy;
    });
    try { await action.run(order.id); }
    catch (e) { toast.show((e as Error).message); }
    finally { void load(); }
  }, [can, load, toast]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!selectedId || !can('orders.write')) return;
      const order = allOrders.find((o) => o.id === selectedId);
      if (!order) return;
      const action = ACTIONS[order.status];
      if (!action || action.key !== e.key.toLowerCase()) return;
      void act(order);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, board, can]);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  }

  if (loading) return <Centered>Opening the kitchen…</Centered>;
  if (error || !active) {
    return (
      <Centered>
        <div>Couldn't open the kitchen display.</div>
        <Link href="/login" className="btn btn-g mt-4 inline-block">Log in</Link>
      </Centered>
    );
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="flex items-center gap-3 px-5 py-3 bg-ink text-white">
        <div className="font-extrabold text-[18px]">Kitchen — <span className="text-gold">{active.name}</span></div>
        <div className="ml-auto flex items-center gap-2">
          <button className="btn btn-sm btn-ghost !text-white !border-white/25" onClick={toggleFullscreen}>
            {fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          </button>
          <Link href="/dashboard" className="btn btn-sm btn-ghost !text-white !border-white/25">Exit to dashboard</Link>
        </div>
      </header>

      <main className="p-4 flex-1">
        {boardError && <div className="text-pepper-deep text-[14px] mb-3">{boardError}</div>}
        {!board && !boardError && <div className="text-muted text-[14px]">Loading the board…</div>}

        {board && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {COLUMNS.map((col) => {
              const list = board[col.key] ?? [];
              return (
                <div key={col.key} className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 px-1">
                    <span className="w-3 h-3 rounded-full" style={{ background: col.dot }} />
                    <span className="text-[16px] font-bold">{col.name}</span>
                    <span className="ml-auto font-mono text-[14px] text-muted">{list.length}</span>
                  </div>
                  {list.length === 0 && <div className="text-muted text-[14px] px-1">Nothing here</div>}
                  {list.map((order) => (
                    <KitchenCard key={order.id} order={order} now={now} selected={selectedId === order.id}
                      canAct={can('orders.write')} onSelect={() => setSelectedId(order.id)} onAct={() => void act(order)} />
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </main>
      <Toast message={toast.message} onDone={toast.clear} />
    </div>
  );
}

function KitchenCard({ order, now, selected, canAct, onSelect, onAct }: {
  order: any; now: number; selected: boolean; canAct: boolean; onSelect: () => void; onAct: () => void;
}) {
  const mins = (now - +new Date(order.placedAt)) / 60000;
  const urgency = mins >= 10 ? 'urgent' : mins >= 5 ? 'warn' : 'ok';
  const secs = Math.max(0, Math.floor((now - +new Date(order.placedAt)) / 1000));
  const elapsed = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const action = ACTIONS[order.status];

  const urgencyClass = {
    ok: 'bg-white border-line',
    warn: 'bg-gold-soft border-[#EBD9AA]',
    urgent: 'bg-pepper-soft border-[#EEC7BF]',
  }[urgency];

  return (
    <div onClick={onSelect}
      className={`rounded-xl border-2 p-4 cursor-pointer ${urgencyClass} ${selected ? 'ring-4 ring-service' : ''}`}>
      <div className="flex items-center gap-2">
        <span className="oid text-[18px] font-bold">{order.reference}</span>
        <span className="ml-auto font-mono text-[18px] font-bold tabular-nums">{elapsed}</span>
      </div>
      <div className="text-[20px] font-bold mt-1.5">{order.customer?.name ?? order.customer?.phoneE164}</div>
      <div className="text-[16px] text-ink mt-2 leading-snug">
        {order.items.map((i: any) => `${i.quantity}× ${i.productName}`).join(', ')}
      </div>
      {action && (
        <button disabled={!canAct}
          onClick={(e) => { e.stopPropagation(); onSelect(); onAct(); }}
          className="btn btn-g w-full mt-3.5 !text-[16px] !py-3 disabled:opacity-40">
          {action.label} <span className="opacity-70 font-mono text-[13px] ml-1">({action.key.toUpperCase()})</span>
        </button>
      )}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper flex items-center justify-center px-6 text-center text-[15px]">
      {children}
    </div>
  );
}
