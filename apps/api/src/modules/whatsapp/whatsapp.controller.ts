import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { ConversationService } from './conversation.service';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';

@Controller('whatsapp')
export class WhatsAppController {
  constructor(private conversations: ConversationService, private prisma: PrismaService) {}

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
      connectedAt: b.waConnectedAt,
      lastEventAt: last?.receivedAt ?? null,
      autoReplyEnabled: b.autoReplyEnabled,
    };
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
