import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';
import { CustomersService } from '../customers/customers.service';
import { CreateOrderDto } from './orders.dto';
import { assertTransition, STATUS_TIMESTAMP, label, nextStatus } from './order-state.machine';
import {
  ORDER_EVENTS, OrderCancelledEvent, OrderCreatedEvent,
  OrderDeliveredEvent, OrderStatusChangedEvent,
} from './order.events';

const ORDER_INCLUDE = {
  items: true,
  customer: { select: { id: true, name: true, phoneE164: true } },
  payments: { select: { id: true, status: true, amountMinor: true, externalRef: true } },
} satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private customers: CustomersService,
    private events: EventEmitter2,
  ) {}

  /** The board is one query, grouped in memory. Never seven round trips. */
  async board() {
    const orders = await this.prisma.scoped.order.findMany({
      where: { OR: [
        { status: { notIn: ['DELIVERED', 'CANCELLED'] } },
        { placedAt: { gte: startOfToday() } },
      ] },
      include: ORDER_INCLUDE,
      orderBy: { placedAt: 'desc' },
    });

    const columns: Record<OrderStatus, typeof orders> = {
      PENDING: [], CONFIRMED: [], PREPARING: [], READY: [],
      OUT_FOR_DELIVERY: [], DELIVERED: [], CANCELLED: [],
    };
    for (const o of orders) columns[o.status].push(o);
    return columns;
  }

  list(params: { status?: OrderStatus; customerId?: string; cursor?: string; limit?: number }) {
    const limit = Math.min(params.limit ?? 30, 100);
    return this.prisma.scoped.order.findMany({
      where: {
        ...(params.status ? { status: params.status } : {}),
        ...(params.customerId ? { customerId: params.customerId } : {}),
      },
      include: ORDER_INCLUDE,
      orderBy: { placedAt: 'desc' },
      take: limit,
      ...(params.cursor ? { skip: 1, cursor: { id: params.cursor } } : {}),
    });
  }

  async findOne(id: string) {
    const order = await this.prisma.scoped.order.findFirst({
      where: { id },
      include: { ...ORDER_INCLUDE, history: { orderBy: { at: 'asc' } } },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  /**
   * One transaction: customer + order + items + first history row + number.
   * If any part fails, no half-order exists.
   */
  async create(dto: CreateOrderDto) {
    const { businessId, userId } = currentTenant();

    const customer = dto.customerId
      ? await this.customers.byId(dto.customerId)
      : await this.customers.upsertByPhone(dto.customerPhone!, dto.customerName);

    const products = await this.prisma.scoped.product.findMany({
      where: { id: { in: dto.items.map((i) => i.productId) }, archivedAt: null },
    });
    if (products.length !== new Set(dto.items.map((i) => i.productId)).size) {
      throw new BadRequestException('One of those items is not on your menu any more.');
    }

    const lines = dto.items.map((item) => {
      const p = products.find((x) => x.id === item.productId)!;
      return {
        businessId,
        productId: p.id,
        productName: p.name,          // snapshot: changing the menu never rewrites history
        unitPriceMinor: p.priceMinor, // snapshot
        quantity: item.quantity,
        lineTotalMinor: p.priceMinor * item.quantity,
        note: item.note,
      };
    });

    const subtotalMinor = lines.reduce((sum, l) => sum + l.lineTotalMinor, 0);
    const totalMinor = subtotalMinor + dto.deliveryMinor - dto.discountMinor;
    if (totalMinor < 0) throw new BadRequestException('Discount is bigger than the order.');

    const order = await this.prisma.$transaction(async (tx) => {
      const last = await tx.order.findFirst({
        where: { businessId },
        orderBy: { orderNumber: 'desc' },
        select: { orderNumber: true },
      });
      const orderNumber = (last?.orderNumber ?? 2400) + 1;

      const created = await tx.order.create({
        data: {
          businessId,
          customerId: customer.id,
          orderNumber,
          reference: `ORD-${orderNumber}`,
          source: dto.source,
          sourceTag: dto.sourceTag,
          fulfilment: dto.fulfilment,
          deliveryAddress: dto.deliveryAddress,
          customerNote: dto.customerNote,
          subtotalMinor,
          deliveryMinor: dto.deliveryMinor,
          discountMinor: dto.discountMinor,
          totalMinor,
          createdByUserId: userId,
          items: { create: lines },
          history: { create: { businessId, toStatus: 'PENDING', byUserId: userId } },
        },
        include: ORDER_INCLUDE,
      });

      if (dto.fromMessageId) {
        await tx.whatsAppMessage.updateMany({
          where: { id: dto.fromMessageId, businessId },
          data: { orderId: created.id, needsHuman: false, handledByUserId: userId },
        });
      }
      return created;
    });

    this.events.emit(ORDER_EVENTS.created, new OrderCreatedEvent(order as any));
    return order;
  }

  /** Every status change goes through here. No exceptions. */
  async changeStatus(id: string, toStatus: OrderStatus, reason?: string) {
    const { businessId, userId } = currentTenant();
    const existing = await this.findOne(id);
    assertTransition(existing.status, toStatus);

    const stamp = STATUS_TIMESTAMP[toStatus];

    const order = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: existing.id },
        data: {
          status: toStatus,
          ...(stamp ? { [stamp]: new Date() } : {}),
          ...(toStatus === 'CANCELLED' ? { cancelReason: reason } : {}),
        },
        include: ORDER_INCLUDE,
      });
      await tx.orderStatusHistory.create({
        data: { businessId, orderId: existing.id, fromStatus: existing.status, toStatus, byUserId: userId, reason },
      });
      return updated;
    });

    this.events.emit(ORDER_EVENTS.statusChanged, new OrderStatusChangedEvent(order as any, existing.status, userId));
    if (toStatus === 'DELIVERED') this.events.emit(ORDER_EVENTS.delivered, new OrderDeliveredEvent(order as any));
    if (toStatus === 'CANCELLED') this.events.emit(ORDER_EVENTS.cancelled, new OrderCancelledEvent(order as any, reason ?? ''));

    return order;
  }

  /** Convenience for the board's one-tap advance. */
  async advance(id: string) {
    const order = await this.findOne(id);
    const next = nextStatus(order.status);
    if (!next) throw new BadRequestException(`This order is already ${label(order.status)}.`);
    return this.changeStatus(id, next);
  }
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
