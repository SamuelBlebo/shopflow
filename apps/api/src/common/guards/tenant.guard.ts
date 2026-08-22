import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { PUBLIC_KEY } from '../decorators';

/**
 * Layer 1 of tenant isolation: resolve X-Business-Id and prove the caller has a
 * live Membership in it. It only authorises — TenantInterceptor opens the
 * AsyncLocalStorage scope that the Prisma extension reads from.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private reflector: Reflector, private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()])) return true;

    const req = ctx.switchToHttp().getRequest();
    const path: string = req.originalUrl ?? req.url;

    // Signup bootstrap: no ShopFlow User row exists yet for this Clerk identity.
    // The handler upserts one from req.auth.clerkId, so skip the existence check here.
    if (req.method === 'POST' && path.startsWith('/v1/me')) return true;

    const user = await this.prisma.user.findUnique({ where: { clerkId: req.auth.clerkId } });
    if (!user) throw new ForbiddenException('No ShopFlow account for this session.');
    req.auth.userId = user.id;

    // Routes that legitimately have no business yet.
    if (path.startsWith('/v1/me') || (req.method === 'POST' && path.startsWith('/v1/businesses'))) return true;

    const businessId = req.headers['x-business-id'];
    if (!businessId) throw new ForbiddenException('Pick a business first (X-Business-Id).');

    const membership = await this.prisma.membership.findUnique({
      where: { businessId_userId: { businessId: String(businessId), userId: user.id } },
    });

    // 404, not 403 — never confirm that another tenant's business exists.
    if (!membership || membership.revokedAt) throw new NotFoundException('Business not found.');

    req.auth.role = membership.role;
    req.businessId = membership.businessId;
    req.tenant = { businessId: membership.businessId, userId: user.id, role: membership.role };
    return true;
  }
}
