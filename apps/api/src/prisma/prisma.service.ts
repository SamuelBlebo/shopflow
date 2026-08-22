import { INestApplication, Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { tenantExtension } from './tenant.extension';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }

  /**
   * Tenant-scoped client. Use this everywhere inside a request.
   * `this` (the raw client) is only for the auth module, the webhook
   * tenant lookup, and cron jobs that legitimately cross businesses.
   */
  get scoped() {
    return this.$extends(tenantExtension) as unknown as PrismaClient;
  }

  async enableShutdownHooks(app: INestApplication) {
    process.on('beforeExit', async () => { await app.close(); });
  }
}
