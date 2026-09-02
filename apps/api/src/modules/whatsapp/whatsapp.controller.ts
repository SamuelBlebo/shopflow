import { Body, ConflictException, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { ConversationService } from './conversation.service';
import { WhatsAppClient } from './whatsapp-client.service';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';
import { encryptSecret } from '../../common/crypto';
import { toE164 } from '../customers/customers.service';

const connectSchema = z.object({
  phoneNumberId: z.string().min(1),
  accessToken: z.string().min(1),
  businessAccountId: z.string().optional(),
});

const testSchema = z.object({ toPhoneE164: z.string().min(9) });

@Controller('whatsapp')
export class WhatsAppController {
  constructor(
    private conversations: ConversationService,
    private prisma: PrismaService,
    private client: WhatsAppClient,
  ) {}

  @Get('status')
  @RequirePermission('settings.read')
  async status() {
    const b = await this.prisma.business.findUniqueOrThrow({ where: { id: currentTenant().businessId } });
    const last = await this.prisma.whatsAppMessage.findFirst({
      where: { businessId: b.id }, orderBy: { receivedAt: 'desc' }, select: { receivedAt: true },
    });
    return {
      connected: !!b.waPhoneNumberId,
      phoneNumberId: b.waPhoneNumberId,
      businessAccountId: b.waBusinessAccountId,
      connectedAt: b.waConnectedAt,
      lastEventAt: last?.receivedAt ?? null,
      autoReplyEnabled: b.autoReplyEnabled,
    };
  }

  /** Saves real Meta Cloud API credentials so the already-working inbound pipeline can activate. */
  @Post('connect')
  @RequirePermission('settings.write')
  async connect(@Body(new ZodPipe(connectSchema)) dto: z.infer<typeof connectSchema>) {
    try {
      const b = await this.prisma.business.update({
        where: { id: currentTenant().businessId },
        data: {
          waPhoneNumberId: dto.phoneNumberId,
          waAccessToken: encryptSecret(dto.accessToken),
          waBusinessAccountId: dto.businessAccountId,
          waConnectedAt: new Date(),
        },
        select: { id: true, waPhoneNumberId: true, waBusinessAccountId: true, waConnectedAt: true },
      });
      return b;
    } catch (err: any) {
      if (err.code === 'P2002') {
        throw new ConflictException('This WhatsApp number is already connected to another business.');
      }
      throw err;
    }
  }

  @Post('disconnect')
  @RequirePermission('settings.write')
  disconnect() {
    return this.prisma.business.update({
      where: { id: currentTenant().businessId },
      data: { waPhoneNumberId: null, waAccessToken: null, waBusinessAccountId: null, waConnectedAt: null },
      select: { id: true },
    });
  }

  /** Sends a real message through the connected number — the honest way to confirm it's actually live. */
  @Post('test')
  @RequirePermission('settings.write')
  async test(@Body(new ZodPipe(testSchema)) dto: z.infer<typeof testSchema>) {
    const business = await this.prisma.business.findUniqueOrThrow({ where: { id: currentTenant().businessId } });
    if (!business.waPhoneNumberId || !business.waAccessToken) {
      return { sent: false, reason: 'Not connected — add a Phone Number ID and access token first.' };
    }
    const waMessageId = await this.client.sendText(
      business,
      toE164(dto.toPhoneE164),
      'This is a test message from ShopFlow — your WhatsApp connection is working! 🎉',
    );
    return waMessageId
      ? { sent: true, waMessageId }
      : { sent: false, reason: 'Meta rejected the message — check the API server logs for details.' };
  }

  @Get('threads')
  @RequirePermission('inbox.read')
  threads(@Query('needsHuman') needsHuman?: string) {
    return this.conversations.threads({ needsHuman: needsHuman === 'true' });
  }

  @Get('threads/:customerId')
  @RequirePermission('inbox.read')
  thread(@Param('customerId') customerId: string) { return this.conversations.thread(customerId); }

  @Post('threads/:customerId/reply')
  @RequirePermission('inbox.reply')
  reply(@Param('customerId') customerId: string, @Body(new ZodPipe(z.object({ body: z.string().min(1) }))) dto: { body: string }) {
    return this.conversations.reply(customerId, dto.body);
  }

  /** Read a chat into a draft ticket. Writes nothing. */
  @Post('parse')
  @RequirePermission('orders.write')
  parse(@Body(new ZodPipe(z.object({ messageId: z.string() }))) dto: { messageId: string }) {
    return this.conversations.parse(dto.messageId);
  }
}
