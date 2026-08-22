import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { InventoryService } from "../inventory/inventory.service";
import { ProductDto } from "./catalog.dto";
import { currentTenant } from "../../common/tenant-context";

@Injectable()
export class CatalogService {
  constructor(
    private prisma: PrismaService,
    private inventory: InventoryService,
  ) {}

  products(params: {
    q?: string;
    categoryId?: string;
    availableOnly?: boolean;
  }) {
    return this.prisma.scoped.product.findMany({
      where: {
        archivedAt: null,
        ...(params.q
          ? { name: { contains: params.q, mode: "insensitive" } }
          : {}),
        ...(params.categoryId ? { categoryId: params.categoryId } : {}),
        ...(params.availableOnly ? { isAvailable: true } : {}),
      },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { name: "asc" },
    });
  }

  async product(id: string) {
    const p = await this.prisma.scoped.product.findFirst({
      where: { id, archivedAt: null },
    });
    if (!p) throw new NotFoundException("Item not found.");
    return p;
  }

  async create(dto: ProductDto) {
    const { businessId } = currentTenant();
    const { stockQty, categoryId, ...rest } = dto;

    const product = await this.prisma.scoped.product.create({
      data: {
        businessId,
        ...rest,
        stockQty: 0,
        ...(categoryId ? { categoryId } : {}),
      },
    });

    if (stockQty > 0) {
      await this.inventory.record({
        productId: product.id,
        changeQty: stockQty,
        reason: "CORRECTION",
        note: "Opening stock",
      });
    }

    return this.product(product.id);
  }

  async update(id: string, dto: Partial<ProductDto>) {
    await this.product(id);
    // Stock is never set directly — it moves through the ledger.
    const { stockQty, ...rest } = dto;
    if (stockQty !== undefined) {
      const current = await this.product(id);
      const delta = stockQty - current.stockQty;
      if (delta !== 0) {
        await this.inventory.record({
          productId: id,
          changeQty: delta,
          reason: "CORRECTION",
          note: "Stock count correction",
        });
      }
    }
    return this.prisma.scoped.product.update({ where: { id }, data: rest });
  }

  async archive(id: string) {
    await this.product(id);
    // Soft delete: orders must never point at a hard-deleted row.
    return this.prisma.scoped.product.update({
      where: { id },
      data: { archivedAt: new Date(), isAvailable: false },
    });
  }

  categories() {
    return this.prisma.scoped.category.findMany({
      where: { archivedAt: null },
      orderBy: { sortOrder: "asc" },
    });
  }

  createCategory(name: string) {
    const { businessId } = currentTenant();

    return this.prisma.scoped.category.create({
      data: {
        businessId,
        name,
      },
    });
  }

  /** What the WhatsApp parser and the auto-reply both read. */
  catalogSnapshot() {
    return this.prisma.scoped.product.findMany({
      where: { archivedAt: null, isAvailable: true },
      select: {
        id: true,
        name: true,
        aliases: true,
        priceMinor: true,
        stockQty: true,
        trackStock: true,
      },
    });
  }
}
