import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { tenantStorage, TenantContext } from '../../common/tenant-context';
import { CustomersService, toE164 } from '../customers/customers.service';
import { OrdersService } from '../orders/orders.service';
import { PaymentsService } from '../payments/payments.service';
import { MessageIngestService } from '../whatsapp/message-ingest.service';
import { ConversationService } from '../whatsapp/conversation.service';
import { InventoryService } from '../inventory/inventory.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { formatGHS } from '../../common/money';

const DEMO_PHONE = '233500000001';
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Plays a scripted customer order through the real backend — real parser,
 * real order/payment/status services, real realtime + inventory listeners —
 * timed out so it visibly happens rather than instantly appearing. No Meta.
 */
@Injectable()
export class DemoService {
  private readonly log = new Logger('Demo');
  private running = new Set<string>();

  constructor(
    private prisma: PrismaService,
    private customers: CustomersService,
    private orders: OrdersService,
    private payments: PaymentsService,
    private messageIngest: MessageIngestService,
    private conversation: ConversationService,
    private inventory: InventoryService,
    private realtime: RealtimeGateway,
  ) {}

  isRunning(businessId: string) {
    return this.running.has(businessId);
  }

  async start(tenant: TenantContext) {
    if (this.running.has(tenant.businessId)) {
      throw new BadRequestException('A demo is already running for this business.');
    }

    const business = await this.prisma.business.findUniqueOrThrow({ where: { id: tenant.businessId } });
    const products = await this.prisma.scoped.product.findMany({
      where: { archivedAt: null, isAvailable: true },
      take: 2,
      orderBy: { createdAt: 'asc' },
    });
    if (!products.length) {
      throw new BadRequestException('Add a product before running a demo order.');
    }

    this.running.add(tenant.businessId);
    void this.play(tenant, business, products).finally(() => this.running.delete(tenant.businessId));
    return { started: true };
  }

  private async play(tenant: TenantContext, business: any, products: any[]) {
    const step = <T>(fn: () => Promise<T>) => tenantStorage.run(tenant, fn);
    const businessId = tenant.businessId;

    try {
      const customer = await step(() => this.customers.upsertByPhone(DEMO_PHONE, 'Demo Customer', businessId));

      const primary = products[0];
      const secondary = products[1];
      const qty1 = primary.trackStock ? Math.max(1, Math.min(2, primary.stockQty)) : 2;
      const qty2 = secondary ? (secondary.trackStock ? Math.max(1, Math.min(1, secondary.stockQty)) : 1) : 0;
      const orderText = secondary
        ? `Hi, ${qty1} ${primary.name} and ${qty2} ${secondary.name} please.`
        : `Hi, ${qty1} ${primary.name} please.`;

      // 0s — greeting
      await step(() => this.inbound(business, 'Hi!'));

      await sleep(2000);
      // 2s — business auto-reply (staged, not the real classifier — see plan notes)
      await step(() => this.outbound(businessId, customer.id, "Hi! What can I get you today?"));

      await sleep(1500);
      // ~3.5s — typing, then the order request
      this.realtime.emitToBusiness(businessId, 'customer.typing', { customerId: customer.id });
      await sleep(1500);

      let order = await step(async () => {
        const msg = await this.inbound(business, orderText);
        const draft = await this.conversation.parse(msg!.id);
        if (draft.kind !== 'ORDER' || !draft.lines.length) {
          throw new Error('Demo order text did not parse — picked products may lack matchable names.');
        }
        return this.orders.create({
          customerPhone: DEMO_PHONE,
          customerName: 'Demo Customer',
          source: 'WHATSAPP',
          sourceTag: 'demo',
          fulfilment: 'PICKUP',
          deliveryMinor: 0,
          discountMinor: 0,
          fromMessageId: msg!.id,
          items: draft.lines.map((l: any) => ({ productId: l.productId, quantity: l.qty })),
        } as any);
      });
      await step(() => this.outbound(businessId, customer.id,
        `Sure! Total is ${formatGHS(order.totalMinor)}. We'll get started once payment comes through.`));

      await sleep(2000);
      // 8s — payment
      this.realtime.emitToBusiness(businessId, 'customer.typing', { customerId: customer.id });
      await sleep(500);
      await step(() => this.inbound(business, 'Sending MoMo now.'));
      await step(async () => {
        const payment = await this.payments.submit({
          orderId: order.id, amountMinor: order.totalMinor, method: 'MOMO', provider: 'MTN',
          externalRef: `DEMO-${randomUUID().slice(0, 8)}`, payerPhone: DEMO_PHONE,
        } as any);
        await this.payments.verify(payment.id);
      });
      await step(() => this.outbound(businessId, customer.id, 'Payment received — we\'re on it! 🍲'));

      await sleep(2000);
      // 10s — kitchen preparing
      await step(() => this.orders.advance(order.id));

      await sleep(2000);
      // 12s — ready
      await step(() => this.orders.advance(order.id));
      await step(() => this.outbound(businessId, customer.id, 'Your order is ready! 🎉'));

      await sleep(2000);
      // 14s — delivered (extends past the ready notification so revenue genuinely updates)
      await step(() => this.orders.advance(order.id));
      await step(() => this.orders.advance(order.id));
    } catch (err) {
      this.log.error(`Demo run failed for business ${businessId}`, err as Error);
    }
  }

  async reset(tenant: TenantContext) {
    return tenantStorage.run(tenant, async () => {
      const demoCustomer = await this.prisma.scoped.customer.findFirst({ where: { phoneE164: toE164(DEMO_PHONE) } });
      if (!demoCustomer) return { ok: true };

      const movements = await this.prisma.scoped.inventoryMovement.findMany({
        where: { order: { customerId: demoCustomer.id } },
      });
      const byProduct = new Map<string, number>();
      for (const m of movements) byProduct.set(m.productId, (byProduct.get(m.productId) ?? 0) + m.changeQty);

      for (const [productId, changeQty] of byProduct) {
        if (changeQty === 0) continue;
        await this.inventory.record({ productId, changeQty: -changeQty, reason: 'CORRECTION', note: 'Demo reset correction' });
      }

      await this.prisma.scoped.customer.delete({ where: { id: demoCustomer.id } });
      this.running.delete(tenant.businessId);
      return { ok: true };
    });
  }

  private syntheticMessage(text: string) {
    return { id: `demo-${randomUUID()}`, from: DEMO_PHONE, type: 'text', text: { body: text }, timestamp: String(Math.floor(Date.now() / 1000)) };
  }

  private syntheticContact() {
    return { profile: { name: 'Demo Customer' } };
  }

  private async inbound(business: any, text: string) {
    return this.messageIngest.ingestMessage({ ...business, autoReplyEnabled: false }, this.syntheticMessage(text), this.syntheticContact());
  }

  private async outbound(businessId: string, customerId: string, text: string) {
    const message = await this.conversation.reply(customerId, text);
    this.realtime.emitToBusiness(businessId, 'message.received', {
      messageId: message.id, customerId, body: text, intent: 'STAGED', confidence: 1,
    });
    return message;
  }
}
