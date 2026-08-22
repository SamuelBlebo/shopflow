import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { PaymentsService } from './payments.service';

const submitSchema = z.object({
  orderId: z.string(),
  amountMinor: z.number().int().positive(),
  method: z.enum(['MOMO', 'CASH', 'BANK', 'CARD']).default('MOMO'),
  provider: z.enum(['MTN', 'TELECEL', 'AIRTELTIGO']).optional(),
  externalRef: z.string().optional(),
  payerPhone: z.string().optional(),
});

@Controller('payments')
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  @Get()
  @RequirePermission('payments.read')
  queue() { return this.payments.queue(); }

  @Post()
  @RequirePermission('payments.verify')
  submit(@Body(new ZodPipe(submitSchema)) dto: z.infer<typeof submitSchema>) { return this.payments.submit(dto); }

  @Post(':id/verify')
  @RequirePermission('payments.verify')
  verify(@Param('id') id: string) { return this.payments.verify(id); }

  @Post(':id/reject')
  @RequirePermission('payments.verify')
  reject(@Param('id') id: string, @Body(new ZodPipe(z.object({ reason: z.string().min(3) }))) dto: { reason: string }) {
    return this.payments.reject(id, dto.reason);
  }
}
