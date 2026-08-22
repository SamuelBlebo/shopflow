import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Permission } from '../permissions';

export const PERMISSION_KEY = 'shopflow:permission';
export const PUBLIC_KEY = 'shopflow:public';

/** Route needs no auth (webhooks, health). Use sparingly. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/** Route requires this permission for the caller's role in the active business. */
export const RequirePermission = (p: Permission) => SetMetadata(PERMISSION_KEY, p);

export const CurrentUser = createParamDecorator((_d, ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest().auth);

export const BusinessId = createParamDecorator((_d, ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest().businessId as string);
