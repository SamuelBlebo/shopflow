import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as express from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  /**
   * The WhatsApp signature is computed over the RAW body, so we keep a copy of
   * the buffer before JSON.parse touches it. Losing this breaks the webhook in
   * a way that is very hard to debug later.
   */
  app.use(express.json({
    verify: (req: any, _res, buf) => { req.rawBody = buf; },
    limit: '1mb',
  }));
  app.use(express.urlencoded({ extended: true }));

  app.setGlobalPrefix('v1');
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Business-Id', 'X-Dev-User', 'Idempotency-Key'],
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  new Logger('Bootstrap').log(`ShopFlow API on http://localhost:${port}/v1`);
}

void bootstrap();
