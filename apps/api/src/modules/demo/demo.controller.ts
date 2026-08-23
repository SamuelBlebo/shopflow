import { Controller, Get, Post } from '@nestjs/common';
import { RequirePermission } from '../../common/decorators';
import { currentTenant } from '../../common/tenant-context';
import { DemoSimulationService } from './demo.service';

@Controller('demo')
export class DemoController {
  constructor(private demo: DemoSimulationService) {}

  @Post('run')
  @RequirePermission('orders.write')
  run() {
    return this.demo.start(currentTenant());
  }

  @Post('reset')
  @RequirePermission('orders.write')
  reset() {
    return this.demo.reset(currentTenant());
  }

  @Get('status')
  @RequirePermission('orders.read')
  status() {
    return { running: this.demo.isRunning(currentTenant().businessId) };
  }
}
