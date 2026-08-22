import { Body, ConflictException, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenant } from '../../common/tenant-context';
import { ROLE_PERMISSIONS } from '../../common/permissions';
import { toE164 } from '../customers/customers.service';

const createBusinessSchema = z.object({
  name: z.string().min(2),
  phoneE164: z.string().min(9),
  addressText: z.string().optional(),
  businessType: z.string().optional(),
});

const bootstrapUserSchema = z.object({
  fullName: z.string().min(1),
  phoneE164: z.string().min(9),
});

const inviteSchema = z.object({
  phoneE164: z.string().min(9),
  fullName: z.string().min(2),
  role: z.enum(['OWNER', 'MANAGER', 'KITCHEN', 'CASHIER']),
});

@Controller()
export class BusinessesController {
  constructor(private prisma: PrismaService) {}

  /** Everything the dashboard needs to boot: who you are, which shops, what you can do. */
  @Get('me')
  async me(@Req() req: any) {
    const user = await this.prisma.user.findUnique({
      where: { clerkId: req.auth.clerkId },
      include: { memberships: { where: { revokedAt: null }, include: { business: true } } },
    });
    if (!user) return { user: null, businesses: [] };

    return {
      user: { id: user.id, fullName: user.fullName, phoneE164: user.phoneE164 },
      businesses: user.memberships.map((m) => ({
        id: m.business.id,
        name: m.business.name,
        slug: m.business.slug,
        role: m.role,
        permissions: ROLE_PERMISSIONS[m.role],
        whatsappConnected: !!m.business.waPhoneNumberId,
      })),
    };
  }

  /** Signup bootstrap: create (or update) the ShopFlow User row for the current Clerk identity. */
  @Post('me')
  async bootstrap(@Req() req: any, @Body(new ZodPipe(bootstrapUserSchema)) dto: z.infer<typeof bootstrapUserSchema>) {
    const phoneE164 = toE164(dto.phoneE164);
    try {
      return await this.prisma.user.upsert({
        where: { clerkId: req.auth.clerkId },
        create: { clerkId: req.auth.clerkId, fullName: dto.fullName, phoneE164 },
        update: { fullName: dto.fullName, phoneE164 },
      });
    } catch (err: any) {
      if (err.code === 'P2002') throw new ConflictException('An account with this phone number already exists.');
      throw err;
    }
  }

  @Post('businesses')
  async create(@Req() req: any, @Body(new ZodPipe(createBusinessSchema)) dto: z.infer<typeof createBusinessSchema>) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { clerkId: req.auth.clerkId } });
    const slug = dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);

    return this.prisma.business.create({
      data: {
        ...dto,
        phoneE164: toE164(dto.phoneE164),
        slug,
        memberships: { create: { userId: user.id, role: 'OWNER', acceptedAt: new Date() } },
      },
    });
  }

  @Get('businesses/current')
  @RequirePermission('settings.read')
  current() {
    return this.prisma.business.findUniqueOrThrow({
      where: { id: currentTenant().businessId },
      select: {
        id: true, name: true, phoneE164: true, currency: true, timezone: true, addressText: true,
        momoMtnNumber: true, momoTelecelNumber: true, momoAirtelNumber: true,
        autoReplyEnabled: true, autoVerifyPayments: true, deductStockOn: true, plan: true,
        waPhoneNumberId: true, waConnectedAt: true,
      },
    });
  }

  @Patch('businesses/current')
  @RequirePermission('settings.write')
  update(@Body(new ZodPipe(z.object({
    name: z.string().optional(),
    addressText: z.string().optional(),
    momoMtnNumber: z.string().optional(),
    momoTelecelNumber: z.string().optional(),
    momoAirtelNumber: z.string().optional(),
    autoReplyEnabled: z.boolean().optional(),
    deductStockOn: z.enum(['CONFIRMED', 'DELIVERED']).optional(),
  }))) dto: any) {
    return this.prisma.business.update({ where: { id: currentTenant().businessId }, data: dto });
  }

  @Get('staff')
  @RequirePermission('staff.read')
  async staff() {
    const members = await this.prisma.membership.findMany({
      where: { businessId: currentTenant().businessId, revokedAt: null },
      include: { user: { select: { id: true, fullName: true, phoneE164: true } } },
    });
    return {
      members: members.map((m) => ({ ...m.user, role: m.role, membershipId: m.id })),
      matrix: ROLE_PERMISSIONS,
    };
  }

  /** Staff join by phone number. No email — most of them do not use one. */
  @Post('staff')
  @RequirePermission('staff.write')
  async invite(@Body(new ZodPipe(inviteSchema)) dto: z.infer<typeof inviteSchema>) {
    const { businessId, userId } = currentTenant();
    const phoneE164 = toE164(dto.phoneE164);

    const user = await this.prisma.user.upsert({
      where: { phoneE164 },
      create: { phoneE164, fullName: dto.fullName, clerkId: `pending:${phoneE164}` },
      update: {},
    });

    return this.prisma.membership.upsert({
      where: { businessId_userId: { businessId, userId: user.id } },
      create: { businessId, userId: user.id, role: dto.role, invitedBy: userId },
      update: { role: dto.role, revokedAt: null },
    });
  }

  @Patch('staff/:membershipId/revoke')
  @RequirePermission('staff.write')
  revoke(@Param('membershipId') membershipId: string) {
    return this.prisma.membership.update({ where: { id: membershipId }, data: { revokedAt: new Date() } });
  }
}
