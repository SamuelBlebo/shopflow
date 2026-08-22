import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tenantStorage } from './tenant-context';

/**
 * Interceptors run after guards, so req.tenant is already resolved and
 * verified. Wrapping next.handle() keeps the ALS scope open for the whole
 * handler, including everything it awaits.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    if (!req.tenant) return next.handle();
    return tenantStorage.run(req.tenant, () => next.handle());
  }
}
