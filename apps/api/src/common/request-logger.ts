import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const log = new Logger('Access');

/**
 * Plain Express middleware, not a Nest interceptor — deliberately. Reading the
 * final status code on a *failed* request needs to happen after ProblemFilter
 * has already set it, which only `res.on('finish', ...)` reliably guarantees;
 * an interceptor's RxJS pipeline can race the exception filter.
 *
 * Stamps req.id early so ProblemFilter can reuse the same id in its error
 * response (see http-exception.filter.ts) — one id ties a log line to whatever
 * error response the client saw for that request.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const id = (req.headers['x-request-id'] as string) || randomUUID();
  (req as any).id = id;
  res.setHeader('X-Request-Id', id);

  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const businessId = (req as any).businessId;
    const userId = (req as any).auth?.userId;
    const line = `${id} ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms` +
      (businessId ? ` biz=${businessId}` : '') + (userId ? ` user=${userId}` : '');

    if (res.statusCode >= 500) log.error(line);
    else if (res.statusCode >= 400) log.warn(line);
    else log.log(line);
  });

  next();
}
