import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/** RFC-7807 problem+json for every error. Never leak a stack to the client. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly log = new Logger('Http');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const req = host.switchToHttp().getRequest();
    const traceId = randomUUID();

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = exception instanceof HttpException ? exception.getResponse() : null;
    const detail = typeof body === 'string' ? body : (body as any)?.message ?? 'Something went wrong.';

    if (status >= 500) {
      this.log.error(`${traceId} ${req.method} ${req.url}`, (exception as Error)?.stack);
    }

    res.status(status).json({
      type: `https://docs.shopflow.africa/errors/${status}`,
      title: HttpStatus[status] ?? 'Error',
      status,
      detail,
      traceId,
    });
  }
}
