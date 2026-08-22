import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { InventoryService } from './inventory.service';
import { ORDER_EVENTS, OrderCancelledEvent, OrderDeliveredEvent } from '../orders/order.events';

/**
 * "Stock reduces when orders complete" lives here and nowhere else.
 * Change the business rule, change this file.
 */
@Injectable()
export class InventoryListener {
  private readonly log = new Logger('Inventory');

  constructor(private prisma: PrismaService, private inventory: InventoryService) {}

  @OnEvent(ORDER_EVENTS.delivered)
  async onDelivered(event: OrderDeliveredEvent) {
    const order = event.order as any;
    if (order.stockDeducted) return;

    await this.prisma.$transaction(async (tx) => {
      const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
      for (const item of items) {
        if (!item.productId) continue;
        await this.inventory.record({
          productId: item.productId,
          changeQty: -item.quantity,
          reason: 'SALE',
          orderId: order.id,
          businessId: order.businessId,
          userId: null,
          tx,
        });
      }
      await tx.order.update({ where: { id: order.id }, data: { stockDeducted: true } });

      // Denormalised customer totals — cheap here, expensive on every read.
      await tx.customer.update({
        where: { id: order.customerId },
        data: {
          totalSpendMinor: { increment: order.totalMinor },
          orderCount: { increment: 1 },
          lastOrderAt: new Date(),
        },
      });
    });

    this.log.log(`${order.reference} delivered — stock reduced`);
  }

  @OnEvent(ORDER_EVENTS.cancelled)
  async onCancelled(event: OrderCancelledEvent) {
    const order = event.order as any;
    if (!order.stockDeducted) return; // nothing was taken out, nothing to give back

    await this.prisma.$transaction(async (tx) => {
      const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
      for (const item of items) {
        if (!item.productId) continue;
        await this.inventory.record({
          productId: item.productId,
          changeQty: item.quantity,
          reason: 'CANCELLATION',
          orderId: order.id,
          businessId: order.businessId,
          userId: null,
          tx,
        });
      }
      await tx.order.update({ where: { id: order.id }, data: { stockDeducted: false } });
    });

    this.log.log(`${order.reference} cancelled — stock restored`);
  }
}
