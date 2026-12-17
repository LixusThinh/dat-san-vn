import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { verifyToken } from '@clerk/backend';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

type RoomJoinPayload = {
  venueId?: string;
  fieldId?: string;
  userId?: string;
  ownerId?: string;
  token?: string;
};

type RealtimeRoomPayload = {
  venueId?: string;
  fieldId?: string | null;
  userId?: string | null;
  ownerIds?: string[];
};

export type BookingRealtimePayload = RealtimeRoomPayload & {
  bookingId: string;
  status: string;
  totalPrice?: number;
  expiresAt?: Date | string | null;
  updatedAt?: Date | string;
};

export type SlotRealtimePayload = RealtimeRoomPayload & {
  bookingId?: string;
  slotId: string;
  status: string;
  updatedAt?: Date | string;
};

export type PaymentRealtimePayload = RealtimeRoomPayload & {
  bookingId: string;
  paymentId: string;
  attemptId?: string;
  status: string;
  provider: string;
  paidAt?: Date | string | null;
  updatedAt?: Date | string;
};

@WebSocketGateway({
  namespace: '/realtime',
  cors: {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
    credentials: true,
  },
})
export class RealtimeGateway {
  @WebSocketServer()
  private server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(private readonly config: ConfigService, private readonly prisma: PrismaService) {}

  handleConnection(client: Socket) {
    this.logger.log(`Realtime client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Realtime client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinVenue')
  joinVenue(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomJoinPayload,
  ) {
    return this.joinRoom(client, 'venue', payload.venueId);
  }

  @SubscribeMessage('joinField')
  joinField(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomJoinPayload,
  ) {
    return this.joinRoom(client, 'field', payload.fieldId);
  }

  @SubscribeMessage('joinUser')
  async joinUser(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomJoinPayload,
  ) {
    return this.joinPrivateRoom(client, 'user', payload.userId, payload.token);
  }

  @SubscribeMessage('joinOwner')
  async joinOwner(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomJoinPayload,
  ) {
    return this.joinPrivateRoom(client, 'owner', payload.ownerId, payload.token);
  }

  emitBookingCreated(payload: BookingRealtimePayload) {
    this.emitPrivate('booking.created', payload);
  }

  emitSlotLocked(payload: SlotRealtimePayload) {
    this.emitPublicSlot('slot.locked', payload);
  }

  emitPaymentPaid(payload: PaymentRealtimePayload) {
    this.emitPrivate('payment.paid', payload);
  }

  emitBookingConfirmed(payload: BookingRealtimePayload) {
    this.emitPrivate('booking.confirmed', payload);
  }

  emitSlotBooked(payload: SlotRealtimePayload) {
    this.emitPublicSlot('slot.booked', payload);
  }

  emitBookingCancelled(payload: BookingRealtimePayload) {
    this.emitPrivate('booking.cancelled', payload);
  }

  emitSlotReleased(payload: SlotRealtimePayload) {
    this.emitPublicSlot('slot.released', payload);
  }

  private joinRoom(client: Socket, prefix: string, id?: string) {
    if (!this.isNonEmptyString(id)) {
      return { ok: false, error: `Missing ${prefix} id` };
    }

    const room = `${prefix}:${id}`;
    void client.join(room);
    this.logger.log(`join${this.capitalize(prefix)} ${room}`);
    return { ok: true, room };
  }

  private async joinPrivateRoom(client: Socket, prefix: 'user' | 'owner', id?: string, token?: string) {
    if (!this.isNonEmptyString(id) || !this.isNonEmptyString(token)) return { ok: false, error: 'Authentication required' };
    try {
      const jwtKey = this.config.get<string>('clerk.jwtKey');
      const secretKey = this.config.get<string>('clerk.secretKey');
      const verified = await verifyToken(token, jwtKey ? { jwtKey } : { secretKey: secretKey! });
      const user = await this.prisma.user.findUnique({ where: { clerkId: verified.sub }, select: { id: true, isActive: true } });
      if (!user?.isActive || user.id !== id) return { ok: false, error: 'Permission denied' };
      return this.joinRoom(client, prefix, id);
    } catch {
      return { ok: false, error: 'Authentication failed' };
    }
  }

  private emitPrivate(event: string, payload: RealtimeRoomPayload) {
    if (!this.server) return;
    const ids = [payload.userId, ...(payload.ownerIds ?? [])].filter(this.isNonEmptyString);
    if (ids.length === 0) return;
    const rooms = new Set(ids.flatMap((id) => [`user:${id}`, `owner:${id}`]));
    const [first, ...rest] = [...rooms];
    let target = this.server.to(first);
    for (const room of rest) target = target.to(room);
    target.emit(event, payload);
  }

  private emitPublicSlot(event: string, payload: SlotRealtimePayload) {
    if (!this.server) return;
    const publicPayload = { venueId: payload.venueId, fieldId: payload.fieldId, slotId: payload.slotId, status: payload.status, updatedAt: payload.updatedAt };
    if (payload.fieldId) this.server.to(`field:${payload.fieldId}`).emit(event, publicPayload);
    if (payload.venueId) this.server.to(`venue:${payload.venueId}`).emit(event, publicPayload);
  }

  private isNonEmptyString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
  }

  private capitalize(value: string) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
}
