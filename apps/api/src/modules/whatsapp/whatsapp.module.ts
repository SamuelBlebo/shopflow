import { Module } from '@nestjs/common';
import { WebhookController } from './webhook.controller';
import { WhatsAppController } from './whatsapp.controller';
import { WhatsAppClient } from './whatsapp-client.service';
import { MessageIngestService } from './message-ingest.service';
import { ConversationService } from './conversation.service';
import { IngestQueue } from './ingest.queue';
import { NluModule } from '../nlu/nlu.module';
import { CustomersModule } from '../customers/customers.module';
import { CatalogModule } from '../catalog/catalog.module';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [NluModule, CustomersModule, CatalogModule, RealtimeModule],
  controllers: [WebhookController, WhatsAppController],
  providers: [WhatsAppClient, MessageIngestService, ConversationService, IngestQueue],
  exports: [WhatsAppClient, MessageIngestService, ConversationService],
})
export class WhatsAppModule {}
