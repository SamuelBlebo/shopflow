import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { RealtimeGateway } from './realtime.gateway';
import { ORDER_EVENTS, OrderCreatedEvent, OrderStatusChangedEvent } from '../orders/order.events';
import { LOW_STOCK_EVENT } from '../inventory/inventory.service';

@Injectable()
export class RealtimeListener {
  constructor(private gateway: RealtimeGateway) {}

  @OnEvent(ORDER_EVENTS.created)
  onCreated(e: OrderCreatedEvent) {
    this.gateway.emitToBusiness(e.order.businessId, 'order.created', e.order);
  }

  @OnEvent(ORDER_EVENTS.statusChanged)
  onChanged(e: OrderStatusChangedEvent) {
    this.gateway.emitToBusiness(e.order.businessId, 'order.updated', { order: e.order, from: e.from });
  }

  @OnEvent(LOW_STOCK_EVENT)
  onLowStock(e: { businessId: string; productId: string; name: string; stockQty: number }) {
    this.gateway.emitToBusiness(e.businessId, 'inventory.low', e);
  }
}
