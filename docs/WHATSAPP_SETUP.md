# Connecting a real WhatsApp number

ShopFlow's inbound message pipeline (webhook verification, signature checking, parsing, customer matching, storage, NLU, realtime updates) already works end to end — it's the same code path the demo simulation (`/dashboard` → "Run demo order") exercises. What's missing until you do this is a real number for it to run against.

## 1. Create a Meta App

1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps) → **Create App** → choose **Business** as the app type.
2. Add the **WhatsApp** product to the app from the app dashboard.
3. Under WhatsApp → **API Setup**, Meta gives you a free test number to start with (no business verification required yet) — good enough for development and for the Test Webhook button below.

## 2. Configure the webhook

Still under WhatsApp → **Configuration**:

- **Callback URL**: `https://<your-api-domain>/v1/wa/webhook` (locally, this needs a public tunnel — e.g. `ngrok http 4000`, then use the ngrok URL).
- **Verify token**: any string you choose — it must match `META_VERIFY_TOKEN` in `apps/api/.env` exactly. ShopFlow's `GET /v1/wa/webhook` already checks `hub.mode`/`hub.verify_token`/`hub.challenge` against this and returns the challenge on success — nothing to build, just match the values.
- Subscribe to the **messages** webhook field.

## 3. App secret

Under App Settings → Basic, copy the **App Secret** into `META_APP_SECRET` in `apps/api/.env`. Every inbound `POST /v1/wa/webhook` is HMAC-SHA256-verified against this secret (`X-Hub-Signature-256`) before anything else runs — invalid signatures are rejected outright. Without this set, signature checking is skipped in development only (`NODE_ENV !== 'production'`); it's mandatory once `NODE_ENV=production`.

## 4. Phone Number ID and access token

Under WhatsApp → API Setup, you'll see:
- **Phone number ID** — a numeric ID (not the phone number itself).
- **Temporary access token** — valid ~24h, fine for testing. For anything longer-lived, generate a permanent token via a System User in Meta Business Settings.
- **WhatsApp Business Account ID** — shown on the same page, optional for ShopFlow today (displayed but not yet used to send).

In ShopFlow, go to **Settings → WhatsApp connection → Manage connection** (`/settings/whatsapp`) and paste these into the connect form. This is the one piece that didn't exist before this milestone — until a business connects here, `Business.waPhoneNumberId` stays `null` and the (already-working) inbound pipeline has nothing to route real messages to. The access token is encrypted at rest (`TOKEN_ENC_KEY` — make sure this is a real 32-byte hex key in production, not the all-zeros placeholder in `.env.example`).

## 5. Send a test message

Two ways, both real:

- **From Meta's own dashboard**: WhatsApp → API Setup has a built-in "Send message" tester that messages a number you add to the allowed list (test numbers require this until the app is live).
- **From ShopFlow**: once connected, `/settings/whatsapp` has a **Test Webhook** button — enter any phone number and it sends a real message through `WhatsAppClient.sendText`, the same method every other outbound message in the app already uses.

To test *inbound*: message the connected number from your own phone. It should appear in ShopFlow's `/inbox` within a couple of seconds — same as a demo message, because it's the same pipeline underneath.

## Known limits at this stage

- Outbound messages outside the 24-hour customer-service window require a Meta-approved template (`WhatsAppClient.sendTemplate` already exists for this) — template creation/approval isn't covered here.
- Meta's test numbers only message allow-listed recipients. Going live with a real business number requires Meta's business verification process, which can take days — start it early if this is heading to production.
