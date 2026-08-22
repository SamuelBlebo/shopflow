/**
 * The test that must never be deleted.
 *
 * For every tenant-owned endpoint: authenticate as a user in business A,
 * ask for a resource in business B, assert 404 (not 403 — never confirm that
 * another tenant's row exists).
 *
 * Run it against a seeded database:  npm run seed && npx jest tenancy
 */
import { TENANT_MODELS } from '../src/prisma/tenant.extension';
import { PrismaClient } from '@prisma/client';

const API = process.env.API_URL ?? 'http://localhost:4000/v1';
const prisma = new PrismaClient();

async function get(path: string, businessId: string, devUser: string) {
  return fetch(`${API}${path}`, { headers: { 'X-Business-Id': businessId, 'X-Dev-User': devUser } });
}

describe('tenant isolation', () => {
  let muniId: string;
  let bakeryId: string;
  let muniOrderId: string;

  beforeAll(async () => {
    muniId = (await prisma.business.findFirstOrThrow({ where: { slug: { startsWith: 'auntie' } } })).id;
    bakeryId = (await prisma.business.findFirstOrThrow({ where: { slug: { startsWith: 'kwames' } } })).id;
    muniOrderId = (await prisma.order.findFirstOrThrow({ where: { businessId: muniId } })).id;
  });

  afterAll(() => prisma.$disconnect());

  it("cannot read another business's order through the wrong X-Business-Id", async () => {
    const res = await get(`/orders/${muniOrderId}`, bakeryId, 'dev_ama');
    expect(res.status).toBe(404);
  });

  it('rejects a business the user has no membership in', async () => {
    const res = await get('/orders/board', muniId, 'dev_kwame_nobody');
    expect([403, 404]).toContain(res.status);
  });

  it("kitchen staff cannot reach the payments queue", async () => {
    const res = await get('/payments', muniId, 'dev_yaw');
    expect(res.status).toBe(403);
  });

  it('every tenant-owned model is registered in the Prisma extension', async () => {
    // If you add a model with a businessId column and forget TENANT_MODELS,
    // the extension stops scoping it and the leak is silent. This catches it.
    const modelsWithBusinessId = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.columns
      WHERE column_name = 'businessId' AND table_schema = 'public'`;
    for (const row of modelsWithBusinessId) {
      expect(TENANT_MODELS.has(row.table_name)).toBe(true);
    }
  });
});
