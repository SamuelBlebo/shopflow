import { Controller, Get, HttpCode, Post, Query, Req, Res, UnauthorizedException } from '@nestjs/common';
import { Request, Response } from 'express';
import * as crypto from 'node:crypto';
import { Public } from '../../common/decorators';
import { safeEqual } from '../../common/crypto';
import { IngestQueue } from './ingest.queue';
import { MessageIngestService } from './message-ingest.service';

/**
 * The only unauthenticated write endpoint in the product. Two rules:
 *   1. Verify the signature against the RAW body before trusting anything.
 *   2. ACK in under 200ms — queue the work, never process it inline.
 */
@Controller('wa')
export class WebhookController {
  constructor(private queue: IngestQueue<any>, ingest: MessageIngestService) {
    this.queue.register((payload) => ingest.handle(payload));
  }

  @Public()
  @Get('webhook')
  verify(@Query('hub.mode') mode: string, @Query('hub.verify_token') token: string, @Query('hub.challenge') challenge: string, @Res() res: Response) {
    if (mode === 'subscribe' && token === process.env.META_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Verification failed.');
  }

  @Public()
  @Post('webhook')
  @HttpCode(200)
  receive(@Req() req: Request & { rawBody?: Buffer }) {
    this.assertSignature(req);
    this.queue.add(req.body);
    return { received: true };   // ACK first. Work happens off the request path.
  }

  private assertSignature(req: Request & { rawBody?: Buffer }) {
    const secret = process.env.META_APP_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV === 'production') throw new UnauthorizedException();
      return; // local development against a simulator
    }
    const header = req.headers['x-hub-signature-256'];
    if (!header || !req.rawBody) throw new UnauthorizedException();

    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
    if (!safeEqual(expected, String(header))) throw new UnauthorizedException();
  }
}
