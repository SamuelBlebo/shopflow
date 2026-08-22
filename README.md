# ShopFlow

WhatsApp-first business operating system for African SMEs. This repo is Stage 1–3
of the build plan: foundation, tenancy, catalog, orders, inventory, payments,
analytics, and the WhatsApp ingest + chat-to-order flow.

```
apps/
  api/   NestJS + Prisma + Postgres   → the whole business brain
  web/   Next.js 15 + Tailwind        → the dashboard staff actually touch
```

Two apps, one workspace. They deploy independently (api → Railway, web → Vercel)
and share nothing but the HTTP contract, so either can be replaced without the
other noticing.

---

## Run it in five minutes

```bash
# 1. database + redis
docker compose up -d

# 2. api
cd apps/api
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run seed
npm run dev            # http://localhost:4000/v1

# 3. web (new terminal)
cd apps/web
cp .env.example .env.local
npm install
npm run dev            # http://localhost:3000
```

Open http://localhost:3000. You are signed in as Ama (Owner) of Auntie Muni's
Kitchen. Use the two dropdowns in the sidebar to switch **business** and
**role** — both are real, not a demo toggle.

### What to click first

1. **Inbox** → tap *Read order* on Akosua's message. The rules engine parses it
   into a draft ticket with a confidence score. Nothing is written yet.
2. **Create order** → a real order appears on the board, and the message is
   linked to it.
3. **Orders** → tap a ticket to advance it. Push one to Delivered.
4. **Inventory** → the stock dropped, and there is a movement row saying why.
5. **Signed in as → Yaw (Kitchen)** → the nav collapses and prices disappear.
   That is the API refusing, not CSS hiding.

---

## Sign-in during development

Clerk is wired but switched off so you can build before you configure it.
`AUTH_DEV_BYPASS=true` accepts an `X-Dev-User` header naming a seeded user:

| Header value | Person | Role |
|---|---|---|
| `dev_ama` | Ama Boateng | OWNER |
| `dev_kojo` | Kojo Antwi | MANAGER |
| `dev_yaw` | Yaw Dartey | KITCHEN |
| `dev_efua` | Efua Sam | CASHIER |

The bypass refuses to run when `NODE_ENV=production`. When you turn Clerk on,
set `AUTH_DEV_BYPASS=false` and `CLERK_SECRET_KEY=…` — nothing else changes.

---

## Tenant isolation

Four independent layers. Any one of them alone would be enough; together a leak
takes four simultaneous mistakes.

| Layer | File | What it does |
|---|---|---|
| Guard | `common/guards/tenant.guard.ts` | Proves a live Membership for `X-Business-Id`. Returns **404**, not 403 — never confirm another tenant's row exists. |
| ORM | `prisma/tenant.extension.ts` | Injects `businessId` into every where clause and create payload. Forgetting it is impossible, not discouraged. |
| Database | migration `enable_rls` (see below) | Postgres RLS on `current_setting('app.business_id')`. Catches raw SQL. |
| Storage | Cloudinary folder `shopflow/{businessId}/` | Signed uploads scoped to the folder. |

Run the leak suite before every merge:

```bash
npm run seed && npx jest tenancy
```

It authenticates as a user in business A, asks for business B's order, and
asserts 404. It also fails if you add a model with a `businessId` column and
forget to register it in `TENANT_MODELS`.

### Adding RLS (do this before your first real customer)

```sql
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Order"
  USING ("businessId" = current_setting('app.business_id', true));
-- repeat for every table in TENANT_MODELS
```

---

## The parts that carry the product

**`modules/orders/order-state.machine.ts`** — a transition table. Nothing else
in the codebase assigns `Order.status`. Transitions emit domain events, which is
why "stock drops on delivery" is one listener instead of scattered `if`s.

**`modules/inventory/inventory.service.ts`** — the only writer of stock.
`Product.stockQty` is a cached balance; `InventoryMovement` is the truth, and
both move inside one transaction.

**`modules/whatsapp/webhook.controller.ts`** — verifies the HMAC against the
**raw** body, resolves the tenant by `phone_number_id`, queues, and ACKs in
under 200ms. Meta retries anything slower, and retries mean duplicate orders.

**`modules/nlu/`** — `NluEngine` is an abstract class with one method. v1 is
`RulesEngine` (fuzzy matching, number words, Ghanaian spelling aliases). When
the LLM phase lands you change one line in `nlu.module.ts` and nothing else.

**`modules/nlu/rules.engine.ts`** never creates an order. It produces a draft; a
human taps confirm. Wrong food cooked is worse than slow.

---

## Connecting WhatsApp for real

1. Meta Business Verification — **start this on day 0**, it takes weeks and
   gates everything else.
2. Create a Meta app → WhatsApp product → get a test number.
3. Set `META_APP_SECRET` and `META_VERIFY_TOKEN` in `apps/api/.env`.
4. Expose your local API: `ngrok http 4000`.
5. In Meta's dashboard set the callback URL to
   `https://<ngrok>/v1/wa/webhook` and the verify token to match.
6. Store the business's `waPhoneNumberId` and an encrypted access token on the
   `Business` row (`TOKEN_ENC_KEY` must be 32 bytes of hex).
7. Submit your 4 message templates the same day — approval is not instant.

Without a token the client logs a dry-run instead of sending, so the whole flow
is testable offline.

---

## Known gaps, on purpose

- **`IngestQueue` is in-process.** No Redis to run on day one. It loses queued
  jobs on restart, which is survivable only because ingest is idempotent on
  `waMessageId` and Meta retries. Swap the body for BullMQ before shop #2.
- **No Cloudinary upload route yet** — the field exists, the signing endpoint is
  stage 6.
- **No QR generation yet** — stage 6. The model and prefill text are there.
- **Analytics reads live tables.** Add `DailyRollup` + the cron before you pass
  ~50k orders.
- **Wastage is entered as a positive number in the UI** — send it negative from
  the API until that form is fixed.

---

## Next commits, in order

1. RLS migration + wire `app.business_id` per transaction.
2. Cloudinary signed upload + product images.
3. Order detail screen (timeline, edit while PENDING, cancel with reason).
4. Outbound templates: order confirmed / ready / out for delivery.
5. QR codes + printable table tent.
6. Onboarding wizard, then time yourself. If it takes over 10 minutes, cut a step.
7. BullMQ.
8. Onboard a real shop and sit through one lunch service.
