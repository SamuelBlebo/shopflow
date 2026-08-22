import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { MenuImportService } from './menu-import.service';
import { InventoryModule } from '../inventory/inventory.module';

@Module({
  imports: [InventoryModule],
  controllers: [CatalogController],
  providers: [CatalogService, MenuImportService],
  exports: [CatalogService],
})
export class CatalogModule {}
