'use client';
import { useEffect, useState } from 'react';

export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 2400);
    return () => clearTimeout(t);
  }, [message, onDone]);

  if (!message) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-ink text-white px-4 py-2.5 rounded-full text-[13px] shadow-lg">
      {message}
    </div>
  );
}

export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  return { message, show: setMessage, clear: () => setMessage(null) };
}

/** Empty screens are an invitation to act, not an apology. */
export function Empty({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="card py-14 px-6 text-center">
      <div className="font-semibold text-[15px]">{title}</div>
      {hint && <div className="text-muted text-[13px] mt-1.5 max-w-md mx-auto">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loading({ what = 'Loading' }: { what?: string }) {
  return <div className="text-muted text-[13px] py-10 text-center">{what}…</div>;
}

/** Errors explain what happened and how to fix it. They never apologise. */
export function ErrorNote({ error, retry }: { error: string; retry?: () => void }) {
  return (
    <div className="card p-4 border-[#EEC7BF] bg-pepper-soft text-pepper-deep text-[13px]">
      {error}
      {retry && <button className="btn btn-sm btn-ghost ml-3" onClick={retry}>Try again</button>}
    </div>
  );
}

export function Modal({ title, children, onClose, onSave, saveLabel = 'Save changes' }: {
  title: string; children: React.ReactNode; onClose: () => void; onSave?: () => void; saveLabel?: string;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 bg-ink/50 z-40 flex items-center justify-center p-5" onClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-4 py-3.5 border-b border-line font-bold">{title}</div>
        <div className="p-4">{children}</div>
        <div className="px-4 py-3 border-t border-line flex gap-2 justify-end">
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
          {onSave && <button className="btn btn-g" onClick={onSave}>{saveLabel}</button>}
        </div>
      </div>
    </div>
  );
}
