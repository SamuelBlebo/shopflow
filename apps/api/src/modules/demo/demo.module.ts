import { Module } from '@nestjs/common';
import { DemoController } from './demo.controller';
import { DemoSimulationService } from './demo.service';
import { CustomersModule } from '../customers/customers.module';
import { OrdersModule } from '../orders/orders.module';
import { PaymentsModule } from '../payments/payments.module';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { InventoryModule } from '../inventory/inventory.module';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [CustomersModule, OrdersModule, PaymentsModule, WhatsAppModule, InventoryModule, RealtimeModule],
  controllers: [DemoController],
  providers: [DemoSimulationService],
})
export class DemoModule {}
