import { Order } from '@prisma/client';

/**
 * Domain events. Inventory, notifications and realtime subscribe to these,
 * which is why "stock drops on delivery" lives in one listener instead of
 * being scattered through the order service.
 */
export class OrderCreatedEvent { constructor(public readonly order: Order) {} }
export class OrderConfirmedEvent { constructor(public readonly order: Order) {} }
export class OrderStatusChangedEvent {
  constructor(public readonly order: Order, public readonly from: string, public readonly byUserId?: string | null) {}
}
export class OrderDeliveredEvent { constructor(public readonly order: Order) {} }
export class OrderCancelledEvent { constructor(public readonly order: Order, public readonly reason: string) {} }

export const ORDER_EVENTS = {
  created: 'order.created',
  confirmed: 'order.confirmed',
  statusChanged: 'order.statusChanged',
  delivered: 'order.delivered',
  cancelled: 'order.cancelled',
} as const;
