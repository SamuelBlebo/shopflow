import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { verifyToken } from '@clerk/backend';
import { PUBLIC_KEY } from '../decorators';

/**
 * Verifies the Clerk session JWT. Never trusts a role or businessId sent by
 * the client — those are resolved server-side in TenantGuard.
 *
 * AUTH_DEV_BYPASS=true lets you build the whole app before Clerk is wired:
 * send `X-Dev-User: <clerkId>`. It refuses to run when NODE_ENV=production.
 */
@Injectable()
export class ClerkAuthGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();

    if (process.env.AUTH_DEV_BYPASS === 'true' && process.env.NODE_ENV !== 'production') {
      const devUser = req.headers['x-dev-user'];
      if (!devUser) throw new UnauthorizedException('Dev bypass is on: send an X-Dev-User header.');
      req.auth = { clerkId: String(devUser) };
      return true;
    }

    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Missing bearer token.');

    try {
      const payload = await verifyToken(header.slice(7), { secretKey: process.env.CLERK_SECRET_KEY! });
      req.auth = { clerkId: payload.sub };
      return true;
    } catch {
      throw new UnauthorizedException('Session is not valid. Sign in again.');
    }
  }
}
