import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Public } from "./common/decorators";
import { PrismaService } from "./prisma/prisma.service";

let version = "unknown";

try {
  version = JSON.parse(
    readFileSync(join(process.cwd(), "package.json"), "utf-8"),
  ).version;
} catch {}

@Controller()
export class HealthController {
  private readonly log = new Logger("Health");

  constructor(private prisma: PrismaService) {}

  /** Liveness + a look at what's actually up. Never blocks on anything but Postgres. */
  @Public()
  @Get("health")
  async health() {
    const postgres = await this.checkPostgres();
    return {
      status: postgres.status === "up" ? "ok" : "degraded",
      uptime: process.uptime(),
      version,
      checks: {
        postgres,
        // Provisioned in docker-compose.yml, not yet connected to by the app — see
        // modules/whatsapp/ingest.queue.ts. Reporting this honestly rather than
        // faking a check against a client that doesn't exist yet.
        redis: {
          status: "not_connected",
          note: "provisioned but not used by the app yet",
        },
      },
    };
  }

  /** Readiness for a deployment orchestrator: can this instance take traffic right now? */
  @Public()
  @Get("ready")
  async ready() {
    const postgres = await this.checkPostgres();
    if (postgres.status !== "up") {
      throw new ServiceUnavailableException(
        "Not ready — database unreachable.",
      );
    }
    return { ready: true };
  }

  private async checkPostgres(): Promise<{ status: "up" | "down" }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: "up" };
    } catch (err) {
      this.log.error("Postgres health check failed", (err as Error)?.stack);
      return { status: "down" };
    }
  }
}
