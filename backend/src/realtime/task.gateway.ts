import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { EventEmitter } from 'node:events';

@Injectable()
@WebSocketGateway({ namespace: '/ws', cors: { origin: process.env.ADMIN_PANEL_URL?.split(',') ?? false, credentials: true } })
export class TaskGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;
  readonly events = new EventEmitter();

  constructor(private jwt: JwtService) {}

  /** Clients must present a valid user JWT; the room is derived from the token, never from client input. */
  async handleConnection(client: Socket) {
    const token = String(client.handshake.auth?.token ?? '').replace(/^Bearer\s+/i, '');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; kind: string }>(token);
      if (payload.kind !== 'user') throw new Error('wrong kind');
      await client.join(`user:${payload.sub}`);
    } catch {
      client.disconnect(true);
    }
  }

  progress(userId: string, lessonId: string, stage: string) {
    this.server?.to(`user:${userId}`).emit('task.progress', { lessonId, stage });
  }
  completed(userId: string, lessonId: string) {
    const event = { lessonId };
    this.server?.to(`user:${userId}`).emit('task.completed', event);
    this.events.emit('lesson.completed', { userId, ...event });
  }
  failed(userId: string, lessonId: string, message: string) {
    const event = { lessonId, message };
    this.server?.to(`user:${userId}`).emit('task.failed', event);
    this.events.emit('lesson.failed', { userId, ...event });
  }
}
