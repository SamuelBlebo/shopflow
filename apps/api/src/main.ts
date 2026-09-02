import "reflect-metadata";
import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import * as express from "express";
import helmet from "helmet";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AppModule } from "./app.module";
import { requestLogger } from "./common/request-logger";

let version = "unknown";

try {
  version = JSON.parse(
    readFileSync(join(process.cwd(), "package.json"), "utf-8"),
  ).version;
} catch {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  app.use(requestLogger);
  app.use(helmet());

  /**
   * The WhatsApp signature is computed over the RAW body, so we keep a copy of
   * the buffer before JSON.parse touches it. Losing this breaks the webhook in
   * a way that is very hard to debug later.
   */
  app.use(
    express.json({
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
      limit: "1mb",
    }),
  );
  app.use(express.urlencoded({ extended: true }));

  app.setGlobalPrefix("v1");
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Business-Id",
      "X-Dev-User",
      "Idempotency-Key",
    ],
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  // Route map only — controllers here validate with Zod (ZodPipe), not class-DTOs,
  // so request/response body schemas won't be richly typed without per-route
  // @ApiProperty()-style annotation, which is out of scope (no controller rewrites).
  // Not mounted in production: this is an internal route map, not a public API product yet.
  if (process.env.NODE_ENV !== "production") {
    const config = new DocumentBuilder()
      .setTitle("ShopFlow API")
      .setDescription("WhatsApp-first business OS for African SMEs.")
      .setVersion(version)
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("v1/docs", app, document);
  }

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  new Logger("Bootstrap").log(`ShopFlow API on http://localhost:${port}/v1`);
}

void bootstrap();
