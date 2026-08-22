import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { CustomersService } from './customers.service';
import { PrismaService } from '../../prisma/prisma.service';

const patchSchema = z.object({
  name: z.string().optional(),
  notes: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

@Controller('customers')
export class CustomersController {
  constructor(private customers: CustomersService, private prisma: PrismaService) {}

  @Get()
  @RequirePermission('customers.read')
  list(@Query('q') q?: string, @Query('sort') sort?: 'spend' | 'recent') {
    return this.customers.list({ q, sort });
  }

  @Get(':id')
  @RequirePermission('customers.read')
  detail(@Param('id') id: string) { return this.customers.detail(id); }

  @Patch(':id')
  @RequirePermission('customers.write')
  async update(@Param('id') id: string, @Body(new ZodPipe(patchSchema)) dto: z.infer<typeof patchSchema>) {
    await this.customers.byId(id);
    return this.prisma.scoped.customer.update({ where: { id }, data: dto });
  }
}
