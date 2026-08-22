import { z } from 'zod';

export const createOrderSchema = z.object({
  customerId: z.string().optional(),
  customerPhone: z.string().min(9).optional(),
  customerName: z.string().optional(),
  source: z.enum(['WHATSAPP', 'QR', 'MANUAL', 'API']).default('MANUAL'),
  sourceTag: z.string().optional(),
  fulfilment: z.enum(['PICKUP', 'DELIVERY', 'DINE_IN']).default('PICKUP'),
  deliveryAddress: z.string().optional(),
  deliveryMinor: z.number().int().min(0).default(0),
  discountMinor: z.number().int().min(0).default(0),
  customerNote: z.string().optional(),
  fromMessageId: z.string().optional(),
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().int().positive(),
    note: z.string().optional(),
  })).min(1, 'An order needs at least one item.'),
}).refine((d) => d.customerId || d.customerPhone, {
  message: 'Give a customerId or a customerPhone.',
});

export const changeStatusSchema = z.object({
  toStatus: z.enum(['PENDING','CONFIRMED','PREPARING','READY','OUT_FOR_DELIVERY','DELIVERED','CANCELLED']),
  reason: z.string().optional(),
});

export const cancelOrderSchema = z.object({ reason: z.string().min(3, 'Say why — it goes in the audit log.') });

export type CreateOrderDto = z.infer<typeof createOrderSchema>;
export type ChangeStatusDto = z.infer<typeof changeStatusSchema>;
