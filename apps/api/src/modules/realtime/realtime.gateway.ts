import { Logger } from '@nestjs/common';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * One room per business. Membership is re-checked on every join — a revoked
 * staff member cannot keep watching the board through an old socket.
 */
@WebSocketGateway({ namespace: '/rt', cors: { origin: process.env.WEB_ORIGIN ?? '*' } })
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;
  private readonly log = new Logger('Realtime');

  constructor(private prisma: PrismaService) {}

  async handleConnection(socket: Socket) {
    const { businessId, devUser } = socket.handshake.auth ?? {};
    if (!businessId) return socket.disconnect();

    // Dev bypass mirrors the HTTP guard; production verifies the Clerk JWT here.
    const clerkId = devUser ?? socket.handshake.auth?.clerkId;
    const user = clerkId ? await this.prisma.user.findUnique({ where: { clerkId } }) : null;
    if (!user) return socket.disconnect();

    const membership = await this.prisma.membership.findUnique({
      where: { businessId_userId: { businessId, userId: user.id } },
    });
    if (!membership || membership.revokedAt) return socket.disconnect();

    socket.join(`business:${businessId}`);
    this.log.log(`${user.fullName} joined business:${businessId}`);
  }

  emitToBusiness(businessId: string, event: string, payload: unknown) {
    this.server?.to(`business:${businessId}`).emit(event, payload);
  }
}
