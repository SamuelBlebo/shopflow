import Link from 'next/link';

export const metadata = {
  title: 'ShopFlow — Run your shop from WhatsApp',
  description: 'Take orders, track stock, and get paid — all from the WhatsApp chat your customers already use.',
};

const FEATURES = [
  { icon: '💬', title: 'Chat becomes order', body: 'Customers order in plain language on WhatsApp. ShopFlow reads it, drafts the ticket, a human confirms.' },
  { icon: '◫', title: 'Stock that stays honest', body: 'Every sale, restock, and wastage is a movement row. The number on screen always has a reason behind it.' },
  { icon: '₵', title: 'Mobile money, verified', body: 'MTN, Telecel, AirtelTigo — customers pay how they already pay, staff verify in one tap.' },
  { icon: '◉', title: 'Staff see only their job', body: 'Kitchen sees the board. Cashier sees payments. Owner sees everything. The API enforces it, not just the screen.' },
];

const STEPS = [
  { n: '01', title: 'Customer messages your number', body: 'No app to download. They text you the way they already do.' },
  { n: '02', title: 'ShopFlow drafts the order', body: 'Item names, quantities, and prices get matched automatically — nothing is placed without a human tap.' },
  { n: '03', title: 'Your team runs it from one board', body: 'Confirm, prepare, hand off. Stock and payments update themselves as the order moves.' },
];

const PLANS = [
  { name: 'Free', price: 'GHS 0', body: 'One business, up to 4 staff. Everything you need to start.' },
  { name: 'Starter', price: 'GHS 120/mo', body: 'For a shop with steady WhatsApp order volume.' },
  { name: 'Growth', price: 'GHS 320/mo', body: 'Multiple staff shifts, reports, priority support.' },
];

export default function MarketingHome() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="flex items-center justify-between px-6 py-4 max-w-5xl mx-auto">
        <div className="font-extrabold text-[19px] -tracking-[0.5px]">Shop<span className="text-gold">Flow</span></div>
        <nav className="flex items-center gap-4 text-[13.5px] font-medium">
          <Link href="/demo" className="text-muted hover:text-ink">See a demo</Link>
          <Link href="/login" className="text-muted hover:text-ink">Log in</Link>
          <Link href="/signup" className="btn btn-g btn-sm">Start free</Link>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-3xl mx-auto text-center px-6 pt-16 pb-20">
          <div className="eyebrow mb-4">WhatsApp business OS</div>
          <h1 className="text-[38px] leading-[1.1] font-extrabold -tracking-[0.5px]">
            Run your shop from the WhatsApp chat you already use.
          </h1>
          <p className="text-muted text-[16px] mt-4 max-w-xl mx-auto">
            No new app for your customers. No spreadsheet for your stock. ShopFlow turns the messages
            you're already getting into orders, and keeps inventory and payments straight while you cook.
          </p>
          <div className="flex items-center justify-center gap-3 mt-7">
            <Link href="/signup" className="btn btn-g px-5 py-2.5 text-[14px]">Start free</Link>
            <Link href="/demo" className="btn btn-ghost px-5 py-2.5 text-[14px]">See a live demo</Link>
          </div>
        </section>

        {/* Features */}
        <section className="max-w-5xl mx-auto px-6 pb-20">
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="card p-5">
                <div className="text-[22px]">{f.icon}</div>
                <div className="font-semibold text-[15px] mt-2">{f.title}</div>
                <div className="text-muted text-[13.5px] mt-1.5 leading-snug">{f.body}</div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="bg-white border-y border-line">
          <div className="max-w-5xl mx-auto px-6 py-16">
            <div className="eyebrow text-center mb-2">How WhatsApp ordering works</div>
            <h2 className="text-[26px] font-bold text-center -tracking-[0.3px]">From a chat message to a finished order</h2>
            <div className="grid gap-6 sm:grid-cols-3 mt-10">
              {STEPS.map((s) => (
                <div key={s.n}>
                  <div className="font-mono text-gold text-[13px] font-bold">{s.n}</div>
                  <div className="font-semibold text-[15px] mt-1.5">{s.title}</div>
                  <div className="text-muted text-[13.5px] mt-1.5 leading-snug">{s.body}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="max-w-5xl mx-auto px-6 py-20">
          <div className="eyebrow text-center mb-2">Pricing</div>
          <h2 className="text-[26px] font-bold text-center -tracking-[0.3px]">Start free. Grow when you're ready.</h2>
          <div className="grid gap-4 sm:grid-cols-3 mt-10">
            {PLANS.map((p) => (
              <div key={p.name} className="card p-5">
                <div className="font-semibold text-[15px]">{p.name}</div>
                <div className="font-mono text-[22px] font-bold mt-1">{p.price}</div>
                <div className="text-muted text-[13.5px] mt-2 leading-snug">{p.body}</div>
              </div>
            ))}
          </div>
          <p className="text-muted text-[12px] text-center mt-4">Placeholder pricing — billing isn't wired up yet.</p>
        </section>

        {/* Start free CTA */}
        <section className="bg-ink text-white">
          <div className="max-w-3xl mx-auto text-center px-6 py-16">
            <h2 className="text-[26px] font-bold -tracking-[0.3px]">Your shop, running on WhatsApp, today.</h2>
            <p className="text-[#B9C7BE] text-[14px] mt-3">Set up takes about two minutes. No card required.</p>
            <Link href="/signup" className="btn btn-g px-5 py-2.5 text-[14px] inline-block mt-6">Start free</Link>
          </div>
        </section>
      </main>

      <footer className="max-w-5xl mx-auto px-6 py-8 text-muted text-[12px] flex items-center justify-between">
        <span>© {new Date().getFullYear()} ShopFlow</span>
        <Link href="/demo" className="hover:text-ink">Just want to look around? See the demo →</Link>
      </footer>
    </div>
  );
}
