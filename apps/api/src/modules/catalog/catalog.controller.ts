import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../../common/decorators';
import { ZodPipe } from '../../common/zod.pipe';
import { CatalogService } from './catalog.service';
import { MenuImportService } from './menu-import.service';
import { menuImportSchema, productPatchSchema, productSchema, ProductDto } from './catalog.dto';

@Controller()
export class CatalogController {
  constructor(private catalog: CatalogService, private menuImport: MenuImportService) {}

  @Get('products')
  @RequirePermission('catalog.read')
  list(@Query('q') q?: string, @Query('categoryId') categoryId?: string, @Query('available') available?: string) {
    return this.catalog.products({ q, categoryId, availableOnly: available === 'true' });
  }

  @Get('products/:id')
  @RequirePermission('catalog.read')
  one(@Param('id') id: string) { return this.catalog.product(id); }

  @Post('products')
  @RequirePermission('catalog.write')
  create(@Body(new ZodPipe(productSchema)) dto: ProductDto) { return this.catalog.create(dto); }

  @Patch('products/:id')
  @RequirePermission('catalog.write')
  update(@Param('id') id: string, @Body(new ZodPipe(productPatchSchema)) dto: Partial<ProductDto>) {
    return this.catalog.update(id, dto);
  }

  @Delete('products/:id')
  @RequirePermission('catalog.write')
  archive(@Param('id') id: string) { return this.catalog.archive(id); }

  /** Returns drafts only. Nothing is saved until the owner confirms. */
  @Post('products/bulk-import')
  @RequirePermission('catalog.write')
  parseMenu(@Body(new ZodPipe(menuImportSchema)) dto: { text: string }) {
    return { items: this.menuImport.parse(dto.text) };
  }

  @Get('categories')
  @RequirePermission('catalog.read')
  categories() { return this.catalog.categories(); }

  @Post('categories')
  @RequirePermission('catalog.write')
  createCategory(@Body(new ZodPipe(z.object({ name: z.string().min(1) }))) dto: { name: string }) {
    return this.catalog.createCategory(dto.name);
  }
}
