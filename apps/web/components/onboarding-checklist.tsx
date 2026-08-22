'use client';
import Link from 'next/link';
import { useSession } from './session-provider';

/** Shown in place of a bare empty-state once a business has zero products — the first real thing a new merchant sees. */
export function OnboardingChecklist({ onAddProduct }: { onAddProduct: () => void }) {
  const { active, can } = useSession();

  return (
    <div className="card p-6 max-w-lg mx-auto text-center">
      <div className="font-semibold text-[15px]">Welcome to {active?.name ?? 'ShopFlow'} 👋</div>
      <div className="text-muted text-[13px] mt-1.5">A few things to do before your first order comes in.</div>

      <div className="text-left mt-5 divide-y divide-line-soft">
        <ChecklistItem label="Add your first product" hint="What you sell — customers pick from this on WhatsApp.">
          {can('catalog.write') && <button className="btn btn-g btn-sm" onClick={onAddProduct}>Add item</button>}
        </ChecklistItem>
        <ChecklistItem label="Invite your staff" hint="Give kitchen, cashier, or manager accounts their own logins.">
          {can('staff.write') && <Link href="/staff" className="btn btn-ghost btn-sm">Invite</Link>}
        </ChecklistItem>
        <ChecklistItem label="Generate a QR code" hint="Print it at the till so walk-ins can order without your number.">
          {can('qr.write') && <Link href="/qr" className="btn btn-ghost btn-sm">Create</Link>}
        </ChecklistItem>
      </div>
    </div>
  );
}

function ChecklistItem({ label, hint, children }: { label: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0">
        <div className="font-medium text-[13.5px]">{label}</div>
        <div className="text-muted text-[12px] mt-0.5">{hint}</div>
      </div>
      <div className="ml-auto shrink-0">{children}</div>
    </div>
  );
}
