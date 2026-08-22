'use client';
import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { del, get, post } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Empty, Modal, Toast, useToast } from '@/components/ui';
import { useSession } from '@/components/session-provider';

function waLink(phoneE164: string, prefillText: string) {
  return `https://wa.me/${phoneE164.replace(/\D/g, '')}?text=${encodeURIComponent(prefillText)}`;
}

export default function QrPage() {
  const { can } = useSession();
  const [codes, setCodes] = useState<any[] | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState('');
  const [prefillText, setPrefillText] = useState('');
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const [qr, business] = await Promise.all([get<any[]>('/qr'), get<any>('/businesses/current')]);
      setCodes(qr); setPhone(business.phoneE164); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function create() {
    if (label.trim().length < 2) { toast.show('Give it a name.'); return; }
    try {
      await post('/qr', { label, prefillText: prefillText.trim() || `Hi, I want to order (${label})` });
      setCreating(false); setLabel(''); setPrefillText(''); toast.show('QR code created'); void load();
    } catch (e) { toast.show((e as Error).message); }
  }

  async function remove(id: string) {
    try { await del(`/qr/${id}`); toast.show('Deleted'); void load(); }
    catch (e) { toast.show((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="QR codes" sub="Let walk-ins order without your number"
        right={can('qr.write') ? <button className="btn btn-sm" onClick={() => setCreating(true)}>New QR code</button> : null} />

      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} retry={load} />}
        {!codes && !error && <Loading />}
        {codes?.length === 0 && (
          <Empty title="No QR codes yet" hint="Print one at the till so walk-ins can start a WhatsApp order without typing your number."
            action={can('qr.write') ? <button className="btn btn-g" onClick={() => setCreating(true)}>New QR code</button> : undefined} />
        )}

        {!!codes?.length && phone && (
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' }}>
            {codes.map((c) => (
              <QrCard key={c.id} code={c} phone={phone} onDelete={can('qr.write') ? () => remove(c.id) : undefined} />
            ))}
          </div>
        )}
      </main>

      {creating && (
        <Modal title="New QR code" onClose={() => setCreating(false)} onSave={create} saveLabel="Create">
          <Field label="Name (e.g. Table 4, Counter)" value={label} onChange={setLabel} />
          <Field label="Message customers send you" value={prefillText} onChange={setPrefillText}
            placeholder={`Hi, I want to order (${label || '...'})`} />
          <p className="text-[11.5px] text-muted mt-1">This is what fills in when someone scans the code and opens WhatsApp.</p>
        </Modal>
      )}
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}

function QrCard({ code, phone, onDelete }: { code: any; phone: string; onDelete?: () => void }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const link = waLink(phone, code.prefillText);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(link, { margin: 1, width: 240 }).then((url) => { if (!cancelled) setDataUrl(url); });
    return () => { cancelled = true; };
  }, [link]);

  return (
    <div className="card p-3.5 text-center">
      <div className="aspect-square bg-paper rounded-lg flex items-center justify-center overflow-hidden">
        {dataUrl ? <img src={dataUrl} alt={`QR code for ${code.label}`} className="w-full h-full" /> : <span className="text-muted text-xs">Generating…</span>}
      </div>
      <div className="font-semibold text-[13.5px] mt-2.5">{code.label}</div>
      <div className="text-muted text-[11px] mt-0.5 truncate" title={code.prefillText}>{code.prefillText}</div>
      {onDelete && <button className="btn btn-sm btn-ghost w-full mt-3" onClick={onDelete}>Delete</button>}
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="mb-3">
      <label className="eyebrow block mb-1">{label}</label>
      <input className="field" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
