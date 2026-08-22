'use client';
import { useCallback, useEffect, useState } from 'react';
import { get, post, patch } from '@/lib/api';
import { formatGHS, toMinor } from '@/lib/money';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Empty, Modal, Toast, useToast } from '@/components/ui';
import { useSession } from '@/components/session-provider';

export default function MenuPage() {
  const { can } = useSession();
  const [products, setProducts] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  const [drafts, setDrafts] = useState<any[] | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    try { setProducts(await get('/products')); setError(null); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!editing) return;
    try {
      const body = {
        name: editing.name,
        priceMinor: typeof editing.price === 'string' ? toMinor(parseFloat(editing.price)) : editing.priceMinor,
        stockQty: Number(editing.stockQty),
        lowStockAt: Number(editing.lowStockAt),
        aliases: String(editing.aliasText ?? '').split(',').map((s: string) => s.trim()).filter(Boolean),
      };
      if (editing.id) await patch(`/products/${editing.id}`, body);
      else await post('/products', body);
      setEditing(null); toast.show('Menu updated'); void load();
    } catch (e) { toast.show((e as Error).message); }
  }

  async function parseMenu() {
    try { setDrafts((await post<any>('/products/bulk-import', { text: importText })).items); }
    catch (e) { toast.show((e as Error).message); }
  }

  async function confirmImport() {
    const good = (drafts ?? []).filter((d) => d.ok);
    for (const item of good) {
      await post('/products', { name: item.name, priceMinor: item.priceMinor, stockQty: 0 }).catch(() => null);
    }
    setImporting(false); setDrafts(null); setImportText('');
    toast.show(`${good.length} items added to your menu`);
    void load();
  }

  return (
    <>
      <PageHeader title="Menu" sub="What customers can order today"
        right={can('catalog.write') ? (
          <>
            <button className="btn btn-sm btn-ghost" onClick={() => setImporting(true)}>Paste a menu</button>
            <button className="btn btn-sm" onClick={() => setEditing({ name: '', price: '', stockQty: 0, lowStockAt: 5 })}>Add item</button>
          </>
        ) : null} />

      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} retry={load} />}
        {!products && !error && <Loading />}
        {products?.length === 0 && (
          <Empty title="Your menu is empty" hint="Paste the menu you already have — one item per line, price at the end."
            action={<button className="btn btn-g" onClick={() => setImporting(true)}>Paste a menu</button>} />
        )}

        {!!products?.length && (
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))' }}>
            {products.map((p) => (
              <button key={p.id} disabled={!can('catalog.write')}
                onClick={() => setEditing({ ...p, price: (p.priceMinor / 100).toString(), aliasText: p.aliases.join(', ') })}
                className="card overflow-hidden text-left w-full p-0 hover:border-service">
                <div className="h-[92px] flex items-center justify-center bg-paper border-b border-line-soft text-muted text-xs">
                  {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-full w-full object-cover" /> : 'No photo yet'}
                </div>
                <div className="p-3">
                  <div className="font-semibold text-[13.5px]">{p.name}</div>
                  <div className="text-[11px] text-muted mt-0.5">{p.category?.name ?? 'Uncategorised'}</div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="money font-bold">{formatGHS(p.priceMinor)}</span>
                    <span className={`badge ml-auto ${p.stockQty <= p.lowStockAt ? 'badge-r' : 'badge-g'}`}>{p.stockQty} left</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      {editing && (
        <Modal title={editing.id ? editing.name : 'Add menu item'} onClose={() => setEditing(null)} onSave={save}
          saveLabel={editing.id ? 'Save changes' : 'Add item'}>
          <Field label="Item name" value={editing.name} onChange={(v) => setEditing({ ...editing, name: v })} />
          <Field label="Price (GHS)" value={editing.price} onChange={(v) => setEditing({ ...editing, price: v })} />
          <Field label="Stock quantity" value={String(editing.stockQty)} onChange={(v) => setEditing({ ...editing, stockQty: v })} />
          <Field label="Low stock alert at" value={String(editing.lowStockAt)} onChange={(v) => setEditing({ ...editing, lowStockAt: v })} />
          <Field label="Other names customers use (comma separated)" value={editing.aliasText ?? ''}
            onChange={(v) => setEditing({ ...editing, aliasText: v })} />
          <p className="text-[11.5px] text-muted mt-1">
            Aliases are what let the chat reader match “jelof” or “waachi” to this item.
          </p>
        </Modal>
      )}

      {importing && (
        <Modal title="Paste your menu" onClose={() => { setImporting(false); setDrafts(null); }}
          onSave={drafts ? confirmImport : parseMenu} saveLabel={drafts ? 'Add these items' : 'Read the menu'}>
          {!drafts ? (
            <>
              <textarea className="field h-40 font-mono text-xs" value={importText} onChange={(e) => setImportText(e.target.value)}
                placeholder={"Jollof Rice with Chicken - 45\nWaakye Special — GHS 35\nKelewele 15"} />
              <p className="text-[11.5px] text-muted mt-2">One item per line, price at the end. Nothing is saved until you confirm.</p>
            </>
          ) : (
            <div className="max-h-64 overflow-y-auto">
              {drafts.map((d, i) => (
                <div key={i} className="flex items-center gap-2 py-1.5 border-b border-line-soft text-[13px]">
                  <span className={d.ok ? '' : 'text-pepper'}>{d.name}</span>
                  <span className="money ml-auto">{d.ok ? formatGHS(d.priceMinor) : 'no price found'}</span>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="mb-3">
      <label className="eyebrow block mb-1">{label}</label>
      <input className="field" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
