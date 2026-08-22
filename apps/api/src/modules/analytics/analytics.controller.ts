import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermission } from '../../common/decorators';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private analytics: AnalyticsService) {}

  @Get('summary')
  @RequirePermission('analytics.read')
  summary() { return this.analytics.summary(); }

  @Get('revenue')
  @RequirePermission('analytics.read')
  revenue(@Query('days') days?: string) { return this.analytics.revenueByDay(Number(days) || 7); }

  @Get('top-products')
  @RequirePermission('analytics.read')
  top() { return this.analytics.topProducts(); }
}
