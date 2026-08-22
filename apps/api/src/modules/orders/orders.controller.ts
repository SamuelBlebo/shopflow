import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { OrdersService } from './orders.service';
import { cancelOrderSchema, changeStatusSchema, createOrderSchema, CreateOrderDto, ChangeStatusDto } from './orders.dto';

@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Get('board')
  @RequirePermission('orders.read')
  board() { return this.orders.board(); }

  @Get()
  @RequirePermission('orders.read')
  list(@Query('status') status?: OrderStatus, @Query('customerId') customerId?: string, @Query('cursor') cursor?: string) {
    return this.orders.list({ status, customerId, cursor });
  }

  @Get(':id')
  @RequirePermission('orders.read')
  findOne(@Param('id') id: string) { return this.orders.findOne(id); }

  @Post()
  @RequirePermission('orders.write')
  create(@Body(new ZodPipe(createOrderSchema)) dto: CreateOrderDto) { return this.orders.create(dto); }

  @Post(':id/status')
  @RequirePermission('orders.write')
  changeStatus(@Param('id') id: string, @Body(new ZodPipe(changeStatusSchema)) dto: ChangeStatusDto) {
    return this.orders.changeStatus(id, dto.toStatus as OrderStatus, dto.reason);
  }

  @Post(':id/advance')
  @RequirePermission('orders.write')
  advance(@Param('id') id: string) { return this.orders.advance(id); }

  @Post(':id/cancel')
  @RequirePermission('orders.cancel')
  cancel(@Param('id') id: string, @Body(new ZodPipe(cancelOrderSchema)) dto: { reason: string }) {
    return this.orders.changeStatus(id, 'CANCELLED', dto.reason);
  }
}
