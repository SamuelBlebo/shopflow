import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { QrService } from './qr.service';

const createQrSchema = z.object({
  label: z.string().min(2),
  prefillText: z.string().min(1),
});

@Controller('qr')
export class QrController {
  constructor(private qr: QrService) {}

  @Get()
  @RequirePermission('qr.read')
  list() { return this.qr.list(); }

  @Post()
  @RequirePermission('qr.write')
  create(@Body(new ZodPipe(createQrSchema)) dto: z.infer<typeof createQrSchema>) {
    return this.qr.create(dto);
  }

  @Delete(':id')
  @RequirePermission('qr.write')
  remove(@Param('id') id: string) {
    return this.qr.remove(id);
  }
}
