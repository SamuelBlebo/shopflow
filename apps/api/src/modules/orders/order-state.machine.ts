import { BadRequestException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';

/**
 * The ONLY legal description of how an order moves. orders.service asks this
 * machine; nothing else in the codebase assigns Order.status directly.
 */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING:          ['CONFIRMED', 'CANCELLED'],
  CONFIRMED:        ['PREPARING', 'CANCELLED'],
  PREPARING:        ['READY', 'CANCELLED'],
  READY:            ['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED:        [],
  CANCELLED:        [],
};

/** Timestamp column stamped when an order enters each state. */
export const STATUS_TIMESTAMP: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'confirmedAt',
  READY: 'readyAt',
  DELIVERED: 'deliveredAt',
  CANCELLED: 'cancelledAt',
};

export const isTerminal = (s: OrderStatus) => TRANSITIONS[s].length === 0;

export const nextStatus = (from: OrderStatus): OrderStatus | null =>
  TRANSITIONS[from].find((s) => s !== 'CANCELLED') ?? null;

export const canTransition = (from: OrderStatus, to: OrderStatus) => TRANSITIONS[from].includes(to);

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (from === to) throw new BadRequestException(`This order is already ${label(to)}.`);
  if (!canTransition(from, to)) {
    throw new BadRequestException(`A ${label(from)} order cannot become ${label(to)}.`);
  }
}

export const label = (s: OrderStatus) =>
  ({
    PENDING: 'pending',
    CONFIRMED: 'confirmed',
    PREPARING: 'preparing',
    READY: 'ready',
    OUT_FOR_DELIVERY: 'out for delivery',
    DELIVERED: 'delivered',
    CANCELLED: 'cancelled',
  }[s]);
