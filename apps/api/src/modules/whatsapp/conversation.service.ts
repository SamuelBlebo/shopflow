import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';
import { NluEngine } from '../nlu/nlu.interface';
import { WhatsAppClient } from './whatsapp-client.service';
import { CatalogService } from '../catalog/catalog.service';

const WINDOW_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ConversationService {
  constructor(
    private prisma: PrismaService,
    private nlu: NluEngine,
    private client: WhatsAppClient,
    private catalog: CatalogService,
  ) {}

  /** Thread list for the Inbox: one row per customer, newest first. */
  async threads(params: { needsHuman?: boolean }) {
    const { businessId } = currentTenant();
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (m."customerId")
        m."customerId", m.body, m.direction, m."receivedAt", m."needsHuman",
        c.name, c."waProfileName", c."phoneE164", c."orderCount", c."totalSpendMinor"
      FROM "WhatsAppMessage" m
      JOIN "Customer" c ON c.id = m."customerId"
      WHERE m."businessId" = ${businessId}
      ORDER BY m."customerId", m."receivedAt" DESC`;

    const unread = await this.prisma.whatsAppMessage.groupBy({
      by: ['customerId'],
      where: { businessId, needsHuman: true, direction: 'INBOUND' },
      _count: { _all: true },
    });
    const unreadBy = new Map(unread.map((u) => [u.customerId, u._count._all]));

    return rows
      .map((r) => ({ ...r, unread: unreadBy.get(r.customerId) ?? 0 }))
      .filter((r) => (params.needsHuman ? r.unread > 0 : true))
      .sort((a, b) => +new Date(b.receivedAt) - +new Date(a.receivedAt));
  }

  async thread(customerId: string) {
    const messages = await this.prisma.scoped.whatsAppMessage.findMany({
      where: { customerId },
      orderBy: { receivedAt: 'asc' },
      take: 100,
    });
    const customer = await this.prisma.scoped.customer.findFirst({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('Conversation not found.');

    const lastInbound = [...messages].reverse().find((m) => m.direction === 'INBOUND');
    const windowOpen = !!lastInbound && Date.now() - +lastInbound.receivedAt < WINDOW_MS;

    return { customer, messages, windowOpen };
  }

  /**
   * Parse a stored message into a draft ticket. Writes NOTHING — the draft
   * only becomes an order when a human posts it to /orders.
   */
  async parse(messageId: string) {
    const message = await this.prisma.scoped.whatsAppMessage.findFirst({ where: { id: messageId } });
    if (!message?.body) throw new NotFoundException('No text to read on that message.');

    const catalog = await this.catalog.catalogSnapshot();
    const intent = await this.nlu.parse({ text: message.body, catalog });
    if (intent.kind !== 'ORDER') return { kind: intent.kind, confidence: intent.confidence, lines: [] };

    const lines = intent.lines.map((l) => {
      const p = catalog.find((c) => c.id === l.productId)!;
      return {
        productId: p.id, productName: p.name, qty: l.qty,
        unitPriceMinor: p.priceMinor, lineTotalMinor: p.priceMinor * l.qty,
      };
    });

    return {
      kind: 'ORDER' as const,
      customerId: message.customerId,
      messageId: message.id,
      lines,
      totalMinor: lines.reduce((s, l) => s + l.lineTotalMinor, 0),
      confidence: intent.confidence,
      unmatched: intent.unmatched,
      matchedPhrases: intent.matchedPhrases,
    };
  }

  /** Staff reply. Blocked outside the 24h window — templates only there. */
  async reply(customerId: string, body: string) {
    const { businessId, userId } = currentTenant();
    const { customer, windowOpen } = await this.thread(customerId);
    const business = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId } });

    if (!windowOpen) {
      throw new NotFoundException(
        'This chat is older than 24 hours, so WhatsApp only allows an approved template here.',
      );
    }

    const waId = await this.client.sendText(business, customer.phoneE164, body);
    await this.prisma.whatsAppMessage.updateMany({
      where: { businessId, customerId, needsHuman: true },
      data: { needsHuman: false, handledByUserId: userId },
    });

    return this.prisma.whatsAppMessage.create({
      data: {
        businessId, customerId,
        waMessageId: waId ?? `local-${Date.now()}`,
        direction: 'OUTBOUND', body,
        status: waId ? 'SENT' : 'QUEUED',
        sentAt: new Date(), handledByUserId: userId,
      },
    });
  }
}
