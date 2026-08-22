import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { currentTenant } from "../../common/tenant-context";
import { OrdersService } from "../orders/orders.service";
import { formatGHS } from "../../common/money";

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private orders: OrdersService,
  ) {}

  queue() {
    return this.prisma.scoped.payment.findMany({
      where: { status: "SUBMITTED" },
      include: {
        order: {
          select: {
            reference: true,
            totalMinor: true,
            customer: { select: { name: true, phoneE164: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async submit(dto: {
    orderId: string;
    amountMinor: number;
    method: any;
    provider?: any;
    externalRef?: string;
    payerPhone?: string;
  }) {
    const { businessId } = currentTenant();
    const order = await this.orders.findOne(dto.orderId);

    if (dto.externalRef) {
      const duplicate = await this.prisma.scoped.payment.findFirst({
        where: { externalRef: dto.externalRef },
      });

      if (duplicate) {
        throw new BadRequestException(
          "That reference has already been used on another order.",
        );
      }
    }

    return this.prisma.scoped.payment.create({
      data: {
        businessId,
        orderId: order.id,
        amountMinor: dto.amountMinor,
        method: dto.method,
        provider: dto.provider,
        externalRef: dto.externalRef,
        payerPhone: dto.payerPhone,
        status: "SUBMITTED",
      },
    });
  }

  async verify(paymentId: string) {
    const { userId } = currentTenant();

    const payment = await this.prisma.scoped.payment.findFirst({
      where: { id: paymentId },
      include: { order: true },
    });

    if (!payment) throw new NotFoundException("Payment not found.");

    const verified = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "VERIFIED",
          verifiedAt: new Date(),
          verifiedByUserId: userId,
        },
      });

      const paidMinor = await tx.payment.aggregate({
        where: { orderId: payment.orderId, status: "VERIFIED" },
        _sum: { amountMinor: true },
      });

      const settled =
        (paidMinor._sum.amountMinor ?? 0) >= payment.order.totalMinor;

      await tx.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: settled ? "VERIFIED" : "SUBMITTED" },
      });

      return p;
    });

    if (payment.order.status === "PENDING") {
      await this.orders.changeStatus(
        payment.orderId,
        "CONFIRMED",
        "Payment verified",
      );
    }

    return verified;
  }

  async reject(paymentId: string, reason: string) {
    const payment = await this.prisma.scoped.payment.findFirst({
      where: { id: paymentId },
    });

    if (!payment) throw new NotFoundException("Payment not found.");

    return this.prisma.scoped.payment.update({
      where: { id: paymentId },
      data: {
        status: "REJECTED",
        rejectedReason: reason,
      },
    });
  }

  mismatch(expectedMinor: number, receivedMinor: number) {
    if (expectedMinor === receivedMinor) return null;
    return `Expected ${formatGHS(expectedMinor)}, received ${formatGHS(receivedMinor)}.`;
  }
}
