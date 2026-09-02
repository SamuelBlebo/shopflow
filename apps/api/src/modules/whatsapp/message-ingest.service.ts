import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CustomersService } from '../customers/customers.service';
import { NluEngine, HUMAN_THRESHOLD } from '../nlu/nlu.interface';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { WhatsAppClient } from './whatsapp-client.service';
import { formatGHS } from '../../common/money';

/**
 * Runs off the request path. Everything here is idempotent — Meta will send
 * the same message again if anything goes wrong on our side.
 */
@Injectable()
export class MessageIngestService {
  private readonly log = new Logger('Ingest');

  constructor(
    private prisma: PrismaService,
    private customers: CustomersService,
    private nlu: NluEngine,
    private client: WhatsAppClient,
    private realtime: RealtimeGateway,
  ) {}

  async handle(body: any) {
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const phoneNumberId = value?.metadata?.phone_number_id;

        this.log.debug(
          JSON.stringify({
            phoneNumberId,
            entryId: entry.id,
            field: change.field,
            hasMetadata: !!value?.metadata,
            messagingProduct: value?.messaging_product,
          }),
        );

        if (!phoneNumberId) continue;

        // Tenant resolution for a shared webhook endpoint. Unknown id -> drop,
        // never guess which business a message belongs to.
        const business = await this.prisma.business.findUnique({ where: { waPhoneNumberId: phoneNumberId } });
        if (!business) {
          this.log.warn(`Unknown phone_number_id ${phoneNumberId}`);
          const knownBusinesses = await this.prisma.business.findMany({
            where: { waPhoneNumberId: { not: null } },
            select: { id: true, name: true, waPhoneNumberId: true },
          });
          this.log.debug(JSON.stringify({ knownBusinesses }));
          continue;
        }

        for (const status of value.statuses ?? []) await this.applyStatus(business.id, status);
        for (const message of value.messages ?? []) {
          await this.ingestMessage(business, message, value.contacts?.[0]);
        }
      }
    }
  }

  private async applyStatus(businessId: string, status: any) {
    const map: Record<string, string> = { sent: 'SENT', delivered: 'DELIVERED', read: 'READ', failed: 'FAILED' };
    const next = map[status.status];
    if (!next) return;
    await this.prisma.whatsAppMessage.updateMany({
      where: { businessId, waMessageId: status.id },
      data: { status: next as any },
    });
  }

  /** Public so a caller outside a real Meta webhook (e.g. demo simulation) can drive the exact same pipeline. */
  async ingestMessage(business: any, message: any, contact: any) {
    // Idempotency: Meta retries. The unique index is the guard.
    const already = await this.prisma.whatsAppMessage.findUnique({
      where: { businessId_waMessageId: { businessId: business.id, waMessageId: message.id } },
    });
    if (already) return already;

    const customer = await this.customers.upsertByPhone(message.from, contact?.profile?.name, business.id);
    const body = message.text?.body ?? message.button?.text ?? null;

    const catalog = await this.prisma.product.findMany({
      where: { businessId: business.id, archivedAt: null, isAvailable: true },
      select: { id: true, name: true, aliases: true, priceMinor: true, stockQty: true, trackStock: true },
    });

    const intent = body ? await this.nlu.parse({ text: body, catalog }) : { kind: 'UNKNOWN' as const, confidence: 0 };
    const needsHuman = intent.confidence < HUMAN_THRESHOLD || intent.kind === 'ORDER' || intent.kind === 'UNKNOWN';

    const saved = await this.prisma.whatsAppMessage.create({
      data: {
        businessId: business.id,
        customerId: customer.id,
        waMessageId: message.id,
        direction: 'INBOUND',
        type: (message.type ?? 'text').toUpperCase(),
        body,
        intent: intent.kind,
        entities: intent as any,
        confidence: intent.confidence,
        needsHuman,
        rawPayload: message,
        receivedAt: new Date(Number(message.timestamp ?? Date.now() / 1000) * 1000),
      },
    });

    this.realtime.emitToBusiness(business.id, 'message.received', {
      messageId: saved.id, customerId: customer.id, body, intent: intent.kind, confidence: intent.confidence,
    });

    if (business.autoReplyEnabled) await this.autoReply(business, customer, intent, catalog);
    return saved;
  }

  /**
   * v1 never auto-creates an order and never quotes a price that is not in the
   * catalog. Anything it is unsure about goes to a human, silently.
   */
  private async autoReply(business: any, customer: any, intent: any, catalog: any[]) {
    let reply: string | null = null;

    if (intent.kind === 'MENU') {
      const lines = catalog
        .filter((c) => !c.trackStock || c.stockQty > 0)
        .map((c) => `• ${c.name} — ${formatGHS(c.priceMinor)}`)
        .join('\n');
      reply = lines ? `Here's what we have today:\n\n${lines}\n\nJust tell me what you'd like.` : null;
    }

    if (intent.kind === 'AVAILABILITY') {
      const items = catalog.filter((c) => intent.productIds.includes(c.id));
      reply = items
        .map((c) => (!c.trackStock || c.stockQty > 0
          ? `Yes — ${c.name} is available at ${formatGHS(c.priceMinor)}.`
          : `Sorry, ${c.name} is finished for today.`))
        .join('\n');
    }

    if (intent.kind === 'ORDER_STATUS') {
      const order = await this.prisma.order.findFirst({
        where: { businessId: business.id, customerId: customer.id, status: { notIn: ['DELIVERED', 'CANCELLED'] } },
        orderBy: { placedAt: 'desc' },
      });
      reply = order
        ? `${order.reference} is ${order.status.toLowerCase().replace(/_/g, ' ')}.`
        : null; // no open order -> let a human answer rather than guess
    }

    if (!reply) return;

    const waId = await this.client.sendText(business, customer.phoneE164, reply);
    await this.prisma.whatsAppMessage.create({
      data: {
        businessId: business.id,
        customerId: customer.id,
        waMessageId: waId ?? `local-${Date.now()}`,
        direction: 'OUTBOUND',
        body: reply,
        status: waId ? 'SENT' : 'QUEUED',
        sentAt: new Date(),
        intent: `auto:${intent.kind}`,
      },
    });
  }
}
