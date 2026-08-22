'use client';
import { useCallback, useEffect, useState } from 'react';
import { get, post } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { Loading, ErrorNote, Modal, Toast, useToast } from '@/components/ui';

const CAPS: [string, string][] = [
  ['See customer chats', 'inbox.read'],
  ['Move orders on the board', 'orders.write'],
  ['See order prices', 'orders.seePrices'],
  ['Verify mobile money', 'payments.verify'],
  ['Edit menu and prices', 'catalog.write'],
  ['Adjust stock', 'inventory.write'],
  ['See customer list', 'customers.read'],
  ['See revenue reports', 'analytics.read'],
  ['Invite staff', 'staff.write'],
  ['Change business settings', 'settings.write'],
];
const ROLES = ['OWNER', 'MANAGER', 'KITCHEN', 'CASHIER'] as const;

export default function StaffPage() {
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [form, setForm] = useState({ fullName: '', phoneE164: '', role: 'CASHIER' });
  const toast = useToast();

  const load = useCallback(async () => {
    try { setData(await get('/staff')); setError(null); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function invite() {
    try { await post('/staff', form); setInviting(false); toast.show('Invite sent'); void load(); }
    catch (e) { toast.show((e as Error).message); }
  }

  return (
    <>
      <PageHeader title="Staff & roles" sub="Who can see and do what"
        right={<button className="btn btn-sm" onClick={() => setInviting(true)}>Invite staff</button>} />
      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} retry={load} />}
        {!data && !error && <Loading />}

        {data && (
          <>
            <div className="card mb-5">
              <table className="w-full border-collapse">
                <thead><tr><th className="th">Name</th><th className="th">Phone</th><th className="th">Role</th></tr></thead>
                <tbody>
                  {data.members.map((m: any) => (
                    <tr key={m.membershipId}>
                      <td className="td font-semibold">{m.fullName}</td>
                      <td className="td phone">{m.phoneE164}</td>
                      <td className="td"><span className={`badge ${m.role === 'OWNER' ? 'badge-g' : ''}`}>{m.role}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-baseline gap-2.5 mb-3">
              <h2 className="text-sm font-bold m-0">Permissions</h2>
              <span className="text-xs text-muted">Switch role in the sidebar to see the app change for real.</span>
            </div>
            <div className="card">
              <table className="w-full border-collapse">
                <thead><tr><th className="th">Can…</th>{ROLES.map((r) => <th key={r} className="th text-center">{r}</th>)}</tr></thead>
                <tbody>
                  {CAPS.map(([label, perm]) => (
                    <tr key={perm}>
                      <td className="td">{label}</td>
                      {ROLES.map((r) => (
                        <td key={r} className={`td text-center font-mono ${data.matrix[r].includes(perm) ? 'text-service font-bold' : 'text-[#B9C2BB]'}`}>
                          {data.matrix[r].includes(perm) ? '●' : '○'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>

      {inviting && (
        <Modal title="Invite staff" onClose={() => setInviting(false)} onSave={invite} saveLabel="Send invite">
          <div className="mb-3"><label className="eyebrow block mb-1">Full name</label>
            <input className="field" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="mb-3"><label className="eyebrow block mb-1">Phone number</label>
            <input className="field" placeholder="0244 000 111" value={form.phoneE164} onChange={(e) => setForm({ ...form, phoneE164: e.target.value })} /></div>
          <div><label className="eyebrow block mb-1">Role</label>
            <select className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select></div>
        </Modal>
      )}
      <Toast message={toast.message} onDone={toast.clear} />
    </>
  );
}
