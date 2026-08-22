import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async summary() {
    const { businessId } = currentTenant();
    const today = startOfDay(new Date());
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const [todayAgg, monthAgg, channelRows, unanswered] = await Promise.all([
      this.prisma.order.aggregate({
        where: { businessId, status: 'DELIVERED', deliveredAt: { gte: today } },
        _sum: { totalMinor: true }, _count: { _all: true },
      }),
      this.prisma.order.aggregate({
        where: { businessId, status: 'DELIVERED', deliveredAt: { gte: monthStart } },
        _sum: { totalMinor: true }, _count: { _all: true },
      }),
      this.prisma.order.groupBy({
        by: ['source'],
        where: { businessId, placedAt: { gte: monthStart } },
        _count: { _all: true },
      }),
      this.prisma.whatsAppMessage.count({ where: { businessId, needsHuman: true, direction: 'INBOUND' } }),
    ]);

    const todayRevenue = todayAgg._sum.totalMinor ?? 0;
    const todayOrders = todayAgg._count._all;
    const channelTotal = channelRows.reduce((s, r) => s + r._count._all, 0) || 1;

    return {
      revenueTodayMinor: todayRevenue,
      revenueMonthMinor: monthAgg._sum.totalMinor ?? 0,
      ordersToday: todayOrders,
      averageTicketMinor: todayOrders ? Math.round(todayRevenue / todayOrders) : 0,
      channelSplit: Object.fromEntries(
        channelRows.map((r) => [r.source, Math.round((r._count._all / channelTotal) * 100)]),
      ),
      unansweredMessages: unanswered,
    };
  }

  async revenueByDay(days = 7) {
    const { businessId } = currentTenant();
    const from = startOfDay(new Date());
    from.setDate(from.getDate() - (days - 1));

    const rows = await this.prisma.$queryRaw<{ day: Date; revenue: bigint; orders: bigint }[]>`
      SELECT date_trunc('day', "deliveredAt") AS day,
             SUM("totalMinor")::bigint AS revenue,
             COUNT(*)::bigint AS orders
      FROM "Order"
      WHERE "businessId" = ${businessId}
        AND "status" = 'DELIVERED'
        AND "deliveredAt" >= ${from}
      GROUP BY 1 ORDER BY 1 ASC`;

    // Fill the gaps so the chart never has holes.
    const byDay = new Map(rows.map((r) => [startOfDay(new Date(r.day)).toISOString(), r]));
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(from); d.setDate(from.getDate() + i);
      const hit = byDay.get(startOfDay(d).toISOString());
      return { day: d.toISOString().slice(0, 10), revenueMinor: Number(hit?.revenue ?? 0), orders: Number(hit?.orders ?? 0) };
    });
  }

  async topProducts(limit = 5) {
    const { businessId } = currentTenant();
    return this.prisma.$queryRaw`
      SELECT oi."productName" AS name,
             SUM(oi.quantity)::int AS "qtySold",
             SUM(oi."lineTotalMinor")::int AS "revenueMinor"
      FROM "OrderItem" oi
      JOIN "Order" o ON o.id = oi."orderId"
      WHERE oi."businessId" = ${businessId} AND o.status = 'DELIVERED'
      GROUP BY oi."productName"
      ORDER BY "revenueMinor" DESC
      LIMIT ${limit}`;
  }
}

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
