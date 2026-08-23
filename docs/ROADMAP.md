# ShopFlow roadmap

## Complete

- **M1 — SaaS onboarding.** Replaced the dev-only entry flow with a real signup/login/onboarding path (`/signup`, `/login`, `/onboarding`, `/demo`), a marketing landing page, and the backend bootstrap endpoint needed to create a brand-new account. Auth stayed on a temporary phone-based dev-bypass — real Clerk is scoped to M4 (below).
- **M2 — Dashboard, QR codes, settings, mobile.** A real `/dashboard` (KPI tiles, a "needs attention" panel pulling from orders/inventory/payments), QR code management built from scratch, editable Settings, and a mobile-responsive sidebar/tables.
- **M3 — Restaurant Simulation Mode.** A "Run demo order" feature that plays a scripted customer order through the real backend (parser, orders, payments, inventory, realtime) instead of faking data, later retimed and refined (`DemoSimulationService`) to match an exact 35-second, confirmation-before-payment timeline with tenant-safe reset.
- **M3.2 — Kitchen Display System + Founder Demo Polish.** A standalone, tablet-optimized Kitchen Mode (`/kitchen`) with large cards, live ticket timers, and keyboard shortcuts, reusing the existing order/status endpoints. Plus: dashboard count-up animations, ambient realtime toasts, inbox polish (typing indicator, avatars, status chips), and mobile UX fixes (sticky modal actions, drawer scroll lock, touch targets).
- **M4.0 — Production readiness.** Documented and grouped every environment variable; expanded health checks (`/v1/health`, `/v1/ready`) with real Postgres connectivity and an honest (not fabricated) Redis status; standardized error responses with a request id shared between logs and error bodies; added structured access logging; mounted Swagger docs (`/v1/docs`, dev-only); added Docker production builds (`docker-compose.prod.yml`, separate from local dev) and a security pass (`helmet`, global rate limiting). No business logic, schema, or auth changes.

## Next

- **M4.1 — Real WhatsApp Cloud API integration.** Replace the simulated/dev-bypass message flow with a real Meta WhatsApp Business Cloud API connection: real webhook verification in production, real outbound sending (today's `WhatsAppClient` already dry-run-safely no-ops without a connected number — this wires up the real path), and Meta app review/template approval. Real Clerk auth (retiring `AUTH_DEV_BYPASS`) is part of this phase too, since a real WhatsApp-facing product needs real identity.
