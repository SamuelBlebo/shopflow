import { z } from 'zod';

export const productSchema = z.object({
  name: z.string().min(1, 'Give the item a name.'),
  description: z.string().optional(),
  priceMinor: z.number().int().min(0, 'Price cannot be negative.'),
  categoryId: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  stockQty: z.number().int().default(0),
  lowStockAt: z.number().int().min(0).default(5),
  trackStock: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  aliases: z.array(z.string()).default([]),
});

export const productPatchSchema = productSchema.partial();

export const menuImportSchema = z.object({
  text: z.string().min(3, 'Paste your menu first.'),
});

export type ProductDto = z.infer<typeof productSchema>;
