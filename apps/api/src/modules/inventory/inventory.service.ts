import { BadRequestException, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MovementReason, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';

export const LOW_STOCK_EVENT = 'inventory.low';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService, private events: EventEmitter2) {}

  levels() {
    return this.prisma.scoped.product.findMany({
      where: { archivedAt: null },
      orderBy: [{ stockQty: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, stockQty: true, lowStockAt: true, trackStock: true, categoryId: true },
    });
  }

  alerts() {
    return this.prisma.scoped.$queryRaw`
      SELECT id, name, "stockQty", "lowStockAt"
      FROM "Product"
      WHERE "businessId" = ${currentTenant().businessId}
        AND "archivedAt" IS NULL
        AND "trackStock" = true
        AND "stockQty" <= "lowStockAt"
      ORDER BY "stockQty" ASC`;
  }

  movements(params: { productId?: string; limit?: number }) {
    return this.prisma.scoped.inventoryMovement.findMany({
      where: params.productId ? { productId: params.productId } : {},
      include: { product: { select: { name: true } } },
      orderBy: { at: 'desc' },
      take: Math.min(params.limit ?? 50, 200),
    });
  }

  /**
   * The ONLY writer of stock. Product.stockQty is a cached balance;
   * InventoryMovement is the truth. Both move inside one transaction, so they
   * cannot drift — and the nightly reconcile job proves it.
   */
  async record(input: {
    productId: string;
    changeQty: number;
    reason: MovementReason;
    note?: string;
    orderId?: string;
    tx?: Prisma.TransactionClient;
    businessId?: string;
    userId?: string | null;
  }) {
    const businessId = input.businessId ?? currentTenant().businessId;
    const userId = input.userId !== undefined ? input.userId : currentTenant().userId;
    if (input.changeQty === 0) throw new BadRequestException('A movement of zero changes nothing.');

    const run = async (tx: Prisma.TransactionClient) => {
      const product = await tx.product.findFirst({ where: { id: input.productId, businessId } });
      if (!product) throw new BadRequestException('Item not found.');
      if (!product.trackStock) return null;

      const balanceAfter = product.stockQty + input.changeQty;
      if (balanceAfter < 0) {
        // We allow it, but we never hide it — going negative means the shop
        // sold something it had not logged, and the owner needs to see that.
        // eslint-disable-next-line no-console
        console.warn(`[inventory] ${product.name} went negative (${balanceAfter}) in ${businessId}`);
      }

      await tx.product.update({ where: { id: product.id }, data: { stockQty: balanceAfter } });
      const movement = await tx.inventoryMovement.create({
        data: {
          businessId,
          productId: product.id,
          orderId: input.orderId,
          changeQty: input.changeQty,
          balanceAfter,
          reason: input.reason,
          note: input.note,
          byUserId: userId,
        },
      });

      const crossedThreshold =
        product.stockQty > product.lowStockAt && balanceAfter <= product.lowStockAt;
      if (crossedThreshold) {
        this.events.emit(LOW_STOCK_EVENT, { businessId, productId: product.id, name: product.name, stockQty: balanceAfter });
      }
      return movement;
    };

    return input.tx ? run(input.tx) : this.prisma.$transaction(run);
  }
}
