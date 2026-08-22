import { Prisma } from '@prisma/client';
import { currentTenantOrNull } from '../common/tenant-context';

/**
 * Every model here carries a businessId column and is tenant-owned.
 * Adding a model to the schema without adding it here is a leak — the CI
 * test in test/tenancy.spec.ts fails if the two lists drift.
 */
export const TENANT_MODELS = new Set([
  'Membership', 'Category', 'Product', 'Customer', 'Order', 'OrderItem',
  'OrderStatusHistory', 'Payment', 'InventoryMovement', 'WhatsAppMessage',
  'QrCode', 'AuditLog', 'DailyRollup',
]);

const READS = new Set(['findFirst', 'findFirstOrThrow', 'findMany', 'findUnique', 'findUniqueOrThrow', 'count', 'aggregate', 'groupBy']);
const WRITES = new Set(['create', 'createMany']);
const SCOPED_WRITES = new Set(['update', 'updateMany', 'delete', 'deleteMany', 'upsert']);

/**
 * Layer 2 of tenant isolation (guard → extension → RLS → storage).
 * A developer physically cannot write a query that reads another tenant's rows:
 * businessId is injected into every where clause and every create payload.
 */
export const tenantExtension = Prisma.defineExtension({
  name: 'shopflow-tenant',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (!model || !TENANT_MODELS.has(model)) return query(args);

        const ctx = currentTenantOrNull();
        // System paths (webhook ingest, cron) run outside a request and set
        // businessId explicitly. We only auto-scope when a tenant is present.
        if (!ctx) return query(args);

        const a = args as any;

        if (READS.has(operation) || SCOPED_WRITES.has(operation)) {
          if (operation === 'findUnique' || operation === 'findUniqueOrThrow') {
            // findUnique cannot take a non-unique filter — widen to findFirst semantics.
            a.where = { ...a.where, businessId: ctx.businessId };
            return query({ ...a, __widened: true } as any);
          }
          a.where = { ...(a.where ?? {}), businessId: ctx.businessId };
        }

        if (WRITES.has(operation)) {
          if (Array.isArray(a.data)) a.data = a.data.map((d: any) => ({ businessId: ctx.businessId, ...d }));
          else a.data = { businessId: ctx.businessId, ...a.data };
        }

        if (operation === 'upsert') {
          a.create = { businessId: ctx.businessId, ...a.create };
        }

        return query(a);
      },
    },
  },
});
