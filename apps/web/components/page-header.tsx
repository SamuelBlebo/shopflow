'use client';
import { useSession } from './session-provider';

export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  const { active } = useSession();
  return (
    <header className="flex items-center gap-3.5 px-5 py-3.5 bg-white border-b border-line sticky top-0 z-20">
      <div>
        <h1 className="text-[17px] font-bold -tracking-[0.3px] m-0">{title}</h1>
        {sub && <div className="text-[12.5px] text-muted">{sub}</div>}
      </div>
      <div className="ml-auto flex items-center gap-2.5">
        <span className={`inline-flex items-center gap-2 font-mono text-[11px] px-2.5 py-1 rounded-full ${
          active?.whatsappConnected ? 'bg-service-soft text-service-deep' : 'bg-gold-soft text-gold-deep'
        }`}>
          <i className={`w-[7px] h-[7px] rounded-full block ${active?.whatsappConnected ? 'bg-service' : 'bg-gold'}`} />
          {active?.whatsappConnected ? 'WHATSAPP CONNECTED' : 'WHATSAPP NOT CONNECTED'}
        </span>
        {right}
      </div>
    </header>
  );
}
