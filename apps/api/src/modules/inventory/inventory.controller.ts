import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { InventoryService } from './inventory.service';

const movementSchema = z.object({
  productId: z.string(),
  changeQty: z.number().int(),
  reason: z.enum(['RESTOCK', 'WASTAGE', 'CORRECTION', 'RETURN']),
  note: z.string().optional(),
});

@Controller('inventory')
export class InventoryController {
  constructor(private inventory: InventoryService) {}

  @Get()
  @RequirePermission('inventory.read')
  levels() { return this.inventory.levels(); }

  @Get('alerts')
  @RequirePermission('inventory.read')
  alerts() { return this.inventory.alerts(); }

  @Get('movements')
  @RequirePermission('inventory.read')
  movements(@Query('productId') productId?: string) { return this.inventory.movements({ productId }); }

  @Post('movements')
  @RequirePermission('inventory.write')
  record(@Body(new ZodPipe(movementSchema)) dto: z.infer<typeof movementSchema>) {
    return this.inventory.record(dto);
  }
}
