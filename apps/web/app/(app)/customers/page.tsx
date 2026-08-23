'use client';
import { useEffect, useState } from 'react';
import { get } from '@/lib/api';
import { formatGHS } from '@/lib/money';
import { PageHeader } from '@/components/page-header';
import { Avatar, Loading, ErrorNote, Empty } from '@/components/ui';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    get<any[]>('/customers?sort=spend').then(setCustomers).catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <PageHeader title="Customers" sub="Built from phone numbers, automatically" />
      <main className="p-5 flex-1">
        {error && <ErrorNote error={error} />}
        {!customers && !error && <Loading />}
        {customers?.length === 0 && (
          <Empty title="No customers yet" hint="A customer record is created the first time a number messages you." />
        )}
        {!!customers?.length && (
          <div className="card">
            <table className="w-full border-collapse">
              <thead><tr>
                <th className="th">Name</th><th className="th">Phone</th><th className="th">Orders</th>
                <th className="th">Total spend</th><th className="th">Last order</th>
              </tr></thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <Avatar name={c.name ?? c.waProfileName} size={6} />
                        <strong>{c.name ?? c.waProfileName ?? 'Unnamed'}</strong>
                        {c.totalSpendMinor > 60000 && <span className="badge badge-a ml-2">REGULAR</span>}
                      </div>
                    </td>
                    <td className="td phone">{c.phoneE164}</td>
                    <td className="td data">{c.orderCount}</td>
                    <td className="td money font-bold">{formatGHS(c.totalSpendMinor)}</td>
                    <td className="td text-muted">
                      {c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('en-GH', { day: '2-digit', month: 'short' }) : 'Never'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
