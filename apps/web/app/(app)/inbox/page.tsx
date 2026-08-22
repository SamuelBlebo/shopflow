'use client';
import { useCallback, useEffect, useState } from 'react';
import { get, post } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { formatGHS } from '@/lib/money';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Empty, Toast, useToast } from '@/components/ui';
import { useSession } from '@/components/session-provider';

interface Draft {
  kind: string; customerId?: string; messageId?: string; confidence: number;
  lines: { productId: string; productName: string; qty: number; unitPriceMinor: number; lineTotalMinor: number }[];
  totalMinor?: number; unmatched?: string[]; matchedPhrases?: string[];
}

export default function InboxPage() {
  const { can } = useSession();
  const [threads, setThreads] = useState<any[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [thread, setThread] = useState<any | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const loadThreads = useCallback(async () => {
    try {
      const list = await get<any[]>('/whatsapp/threads');
      setThreads(list);
      setActiveId((current) => current ?? list[0]?.customerId ?? null);
    } catch (e) { setError((e as Error).message); }
  }, []);

  const loadThread = useCallback(async (customerId: string) => {
    setThread(await get(`/whatsapp/threads/${customerId}`));
  }, []);

  useEffect(() => { void loadThreads(); }, [loadThreads]);
  useEffect(() => { if (activeId) void loadThread(activeId); }, [activeId, loadThread]);

  useEffect(() => {
    const socket = getSocket();
    const onMessage = () => { void loadThreads(); if (activeId) void loadThread(activeId); };
    socket.on('message.received', onMessage);
    return () => { socket.off('message.received', onMessage); };
  }, [activeId, loadThreads, loadThread]);

  /** Reads the chat into a draft ticket. Writes nothing until Create order. */
  async function readOrder(messageId: string) {
    try {
      const parsed = await post<Draft>('/whatsapp/parse', { messageId });
      if (parsed.kind !== 'ORDER' || !parsed.lines.length) {
        toast.show("Couldn't find an order in that message — reply by hand.");
        return;
      }
      setDraft(parsed);
    } catch (e) { toast.show((e as Error).message); }
  }

  async function createOrder() {
    if (!draft) return;
    try {
      const order = await post<any>('/orders', {
        customerId: draft.customerId,
        source: 'WHATSAPP',
        fromMessageId: draft.messageId,
        items: draft.lines.map((l) => ({ productId: l.productId, quantity: l.qty })),
      });
      setDraft(null);
      toast.show(`${order.reference} created — customer notified`);
      void loadThreads();
      if (activeId) void loadThread(activeId);
    } catch (e) { toast.show((e as Error).message); }
  }

  async function send() {
    if (!reply.trim() || !activeId) return;
    try {
      await post(`/whatsapp/threads/${activeId}/reply`, { body: reply });
      setReply('');
      void loadThread(activeId);
    } catch (e) { toast.show((e as Error).message); }
  }

  if (error) return <><PageHeader title="Inbox" /><main className="p-5"><ErrorNote error={error} /></main></>;
  if (!threads) return <><PageHeader title="Inbox" /><main className="p-5"><Loading /></main></>;

  return (
    <>
      <PageHeader title="Inbox" sub="Every conversation, one queue" />
      <main className="p-4 flex-1">
        {threads.length === 0 ? (
          <Empty title="No messages yet"
            hint="Once your WhatsApp number is connected, every customer chat lands here and can be turned into an order." />
        ) : (
          <div className="grid grid-cols-[270px_1fr_320px] gap-3.5 h-[calc(100vh-118px)] max-xl:grid-cols-[240px_1fr] max-md:grid-cols-1">
            {/* threads */}
            <div className="card overflow-y-auto">
              {threads.map((t) => (
                <button key={t.customerId} onClick={() => { setActiveId(t.customerId); setDraft(null); }}
                  className={`block w-full text-left border-b border-line-soft px-3.5 py-3 hover:bg-paper ${
                    activeId === t.customerId ? 'bg-service-soft border-l-[3px] border-l-service pl-3' : ''}`}>
                  <div className="font-semibold text-[13.5px] flex items-center gap-2">
                    {t.name ?? t.waProfileName ?? t.phoneE164}
                    {t.unread > 0 && <span className="ml-auto w-[7px] h-[7px] rounded-full bg-pepper" />}
                  </div>
                  <div className="phone text-[11px] text-muted">{t.phoneE164}</div>
                  <div className="text-xs text-muted mt-1 truncate">
                    {t.direction === 'OUTBOUND' ? 'You: ' : ''}{t.body}
                  </div>
                </button>
              ))}
            </div>

            {/* chat */}
            <div className="card flex flex-col overflow-hidden">
              {thread && (
                <>
                  <div className="px-4 py-3 border-b border-line flex items-center gap-2.5">
                    <div>
                      <div className="font-bold">{thread.customer.name ?? thread.customer.phoneE164}</div>
                      <div className="phone text-[11px] text-muted">{thread.customer.phoneE164}</div>
                    </div>
                    <span className="badge badge-g ml-auto">{thread.customer.orderCount} past orders</span>
                    <span className="badge money">{formatGHS(thread.customer.totalSpendMinor)} lifetime</span>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 bg-white">
                    {thread.messages.map((m: any) => (
                      <div key={m.id} className={`max-w-[74%] px-3 py-2.5 rounded-xl mb-2.5 text-[13.5px] ${
                        m.direction === 'INBOUND'
                          ? 'bg-paper border border-line-soft rounded-bl-[3px]'
                          : 'bg-service-soft border border-[#CBE4D7] ml-auto rounded-br-[3px]'}`}>
                        {m.body}
                        <span className="time block text-[10px] text-muted mt-1">
                          {new Date(m.receivedAt).toLocaleTimeString('en-GH', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {m.direction === 'INBOUND' && m.intent === 'ORDER' && can('orders.write') && (
                          <button className="btn btn-sm btn-g mt-2" onClick={() => readOrder(m.id)}>Read order</button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="px-4 py-3 border-t border-line flex gap-2 items-center">
                    <input value={reply} onChange={(e) => setReply(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && send()}
                      placeholder={thread.windowOpen ? 'Reply…' : 'Older than 24h — WhatsApp allows templates only'}
                      disabled={!thread.windowOpen || !can('inbox.reply')}
                      className="flex-1 border border-line rounded-full px-3.5 py-2 text-[13px] disabled:bg-paper" />
                    <button className="btn btn-g" onClick={send} disabled={!thread.windowOpen}>Send</button>
                  </div>
                </>
              )}
            </div>

            {/* the signature panel */}
            <div className="card flex flex-col overflow-hidden max-xl:hidden">
              <div className="px-3.5 py-3 border-b border-line">
                <div className="eyebrow">Read from this chat</div>
                <div className="text-[12.5px] text-muted mt-0.5">Nothing is saved until you confirm.</div>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5">
                {!draft ? (
                  <div className="text-muted text-[12.5px] text-center py-10">
                    Tap <strong>Read order</strong> on a customer message to turn it into a ticket.
                  </div>
                ) : (
                  <>
                    <div className="eyebrow">Draft ticket</div>
                    <div className="font-bold my-2">
                      {threads.find((t) => t.customerId === draft.customerId)?.name}
                    </div>
                    {draft.lines.map((l) => (
                      <div key={l.productId} className="flex gap-2.5 items-baseline py-2 border-b border-dashed border-line-soft">
                        <span className="data text-xs text-muted min-w-[22px]">{l.qty}×</span>
                        <span className="flex-1 text-[13px]">{l.productName}</span>
                        <span className="money text-[12.5px]">{formatGHS(l.lineTotalMinor)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-3 font-bold">
                      <span>Total</span><span className="money">{formatGHS(draft.totalMinor ?? 0)}</span>
                    </div>
                    <div className="font-mono text-[10.5px] text-muted mt-2.5 leading-relaxed">
                      MATCH CONFIDENCE {draft.confidence.toFixed(2)} · RULES ENGINE v1<br />
                      Unmatched words: {draft.unmatched?.length ? draft.unmatched.join(', ') : 'none'}
                    </div>
                  </>
                )}
              </div>

              {draft && (
                <div className="px-3.5 py-3 border-t border-line grid gap-2">
                  <button className="btn btn-g" onClick={createOrder}>
                    Create order · {formatGHS(draft.totalMinor ?? 0)}
                  </button>
                  <button className="btn btn-ghost" onClick={() => setDraft(null)}>Discard</button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}
