'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { get, post } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Empty, Modal, Toast, useToast } from '@/components/ui';
import { useSession } from '@/components/session-provider';

export default function InventoryPage() {
  const { can } = useSession();
  const [levels, setLevels] = useState<any[] | null>(null);
  const [movements, setMovements] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [restocking, setRestocking] = useState<any | null>(null);
  const [qty, setQty] = useState('20');
  const [reason, setReason] = useState('RESTOCK');
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const [l, m] = await Promise.all([get<any[]>('/inventory'), get<any[]>('/inventory/movements')]);
      setLevels(l); setMovements(m); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function addStock() {
    try {
      await post('/inventory/movements', { productId: restocking.id, changeQty: Number(qty), reason });
      setRestocking(null); toast.show(`${restocking.name} restocked`); void load();
    } catch (e) { toast.show((e as Error).message); }
  }

  const low = (levels ?? []).filter((p) => p.trackStock && p.stockQty <= p.lowStockAt);

  return (
    <>
      <PageHeader title="Inventory" sub="Stock moves when orders move" />
      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} retry={load} />}
        {!levels && !error && <Loading />}

        {low.map((p) => (
          <div key={p.id} className="flex gap-2.5 items-start px-3 py-2.5 rounded-lg bg-pepper-soft border border-[#EEC7BF] text-[13px] mb-2.5">
            ⚠ <div><strong>{p.name}</strong> is down to <span className="data">{p.stockQty}</span> (alert at {p.lowStockAt}). Restock before the rush.</div>
          </div>
        ))}

        {levels?.length === 0 && (
          <Empty title="Nothing to track yet" hint="Stock levels come from your menu — add a product first."
            action={<Link href="/menu" className="btn btn-g">Go to menu</Link>} />
        )}

        {!!levels?.length && (
          <div className="card overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><th className="th">Item</th><th className="th">In stock</th><th className="th">Alert at</th><th className="th">Status</th><th className="th" /></tr></thead>
              <tbody>
                {levels.map((p) => (
                  <tr key={p.id}>
                    <td className="td">{p.name}</td>
                    <td className="td data font-bold">{p.stockQty}</td>
                    <td className="td data">{p.lowStockAt}</td>
                    <td className="td">
                      <span className={`badge ${p.stockQty <= p.lowStockAt ? 'badge-r' : 'badge-g'}`}>
                        {p.stockQty <= p.lowStockAt ? 'RESTOCK' : 'OK'}
                      </span>
                    </td>
                    <td className="td text-right">
                      {can('inventory.write') && (
                        <button className="btn btn-sm btn-ghost" onClick={() => { setRestocking(p); setQty('20'); }}>Add stock</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!!levels?.length && (
          <>
            <div className="flex items-baseline gap-2.5 mt-6 mb-3">
              <h2 className="text-sm font-bold m-0">Recent movements</h2>
              <span className="text-xs text-muted">Every change is a row — nothing edits stock silently.</span>
            </div>
            {movements.length === 0 ? (
              <Empty title="No stock movements yet" hint="Restocks, sales, and corrections will show up here." />
            ) : (
              <div className="card overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead><tr><th className="th">When</th><th className="th">Item</th><th className="th">Change</th><th className="th">Reason</th></tr></thead>
                  <tbody>
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td className="td time">{new Date(m.at).toLocaleString('en-GH', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                        <td className="td">{m.product?.name}</td>
                        <td className="td data font-bold" style={{ color: m.changeQty < 0 ? '#C0402B' : '#1E7A4F' }}>
                          {m.changeQty > 0 ? '+' : ''}{m.changeQty}
                        </td>
                        <td className="td text-muted">{m.note ?? m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>

      {restocking && (
        <Modal title={`Add stock — ${restocking.name}`} onClose={() => setRestocking(null)} onSave={addStock} saveLabel="Add stock">
          <div className="mb-3">
            <label className="eyebrow block mb-1">Quantity to add</label>
            <input className="field" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div>
            <label className="eyebrow block mb-1">Reason</label>
            <select className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="RESTOCK">Morning prep / supplier delivery</option>
              <option value="CORRECTION">Stock count correction</option>
              <option value="WASTAGE">Wastage</option>
              <option value="RETURN">Customer return</option>
            </select>
          </div>
        </Modal>
      )}
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}
