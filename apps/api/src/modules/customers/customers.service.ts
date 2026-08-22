import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';

/** Ghana numbers arrive as 0244…, +233 24…, 233244… — store one shape. */
export function toE164(raw: string, country = 'GH'): string {
  const digits = raw.replace(/\D/g, '');
  if (country === 'GH') {
    if (digits.startsWith('233')) return `+${digits}`;
    if (digits.startsWith('0')) return `+233${digits.slice(1)}`;
    if (digits.length === 9) return `+233${digits}`;
  }
  return `+${digits}`;
}

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  list(params: { q?: string; sort?: 'spend' | 'recent'; limit?: number }) {
    return this.prisma.scoped.customer.findMany({
      where: params.q
        ? { OR: [{ name: { contains: params.q, mode: 'insensitive' } }, { phoneE164: { contains: params.q } }] }
        : {},
      orderBy: params.sort === 'spend' ? { totalSpendMinor: 'desc' } : { lastOrderAt: 'desc' },
      take: Math.min(params.limit ?? 50, 200),
    });
  }

  async byId(id: string) {
    const customer = await this.prisma.scoped.customer.findFirst({ where: { id } });
    if (!customer) throw new NotFoundException('Customer not found.');
    return customer;
  }

  async detail(id: string) {
    const customer = await this.byId(id);
    const orders = await this.prisma.scoped.order.findMany({
      where: { customerId: id }, orderBy: { placedAt: 'desc' }, take: 20, include: { items: true },
    });
    return { ...customer, orders };
  }

  /** Called on every inbound WhatsApp message. Idempotent by (business, phone). */
  async upsertByPhone(phone: string, name?: string, businessId?: string) {
    const bid = businessId ?? currentTenant().businessId;
    const phoneE164 = toE164(phone);
    // Only waProfileName is refreshed from WhatsApp — a name staff edited by
    // hand is theirs and must never be overwritten by a profile change.
    return this.prisma.customer.upsert({
      where: { businessId_phoneE164: { businessId: bid, phoneE164 } },
      create: { businessId: bid, phoneE164, name, waProfileName: name },
      update: name ? { waProfileName: name } : {},
    });
  }
}
