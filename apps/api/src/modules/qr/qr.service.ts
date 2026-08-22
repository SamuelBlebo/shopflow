import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { currentTenant } from "../../common/tenant-context";

function slugify(label: string): string {
  return (
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `qr-${Date.now().toString(36)}`
  );
}

@Injectable()
export class QrService {
  constructor(private prisma: PrismaService) {}

  list() {
    return this.prisma.scoped.qrCode.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  async create(input: { label: string; prefillText: string }) {
    const { businessId } = currentTenant();

    try {
      return await this.prisma.scoped.qrCode.create({
        data: {
          businessId,
          label: input.label,
          prefillText: input.prefillText,
          sourceTag: slugify(input.label),
        },
      });
    } catch (err: any) {
      if (err.code === "P2002") {
        throw new ConflictException(
          "You already have a QR code with that name.",
        );
      }
      throw err;
    }
  }

  async remove(id: string) {
    const existing = await this.prisma.scoped.qrCode.findFirst({
      where: { id },
    });
    if (!existing) throw new NotFoundException("QR code not found.");
    await this.prisma.scoped.qrCode.delete({ where: { id } });
    return { ok: true };
  }
}
