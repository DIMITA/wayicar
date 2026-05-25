import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

@WebSocketGateway({ namespace: '/ws', cors: { origin: '*' } })
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly log = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(@ConnectedSocket() socket: Socket) {
    const token = socket.handshake.auth?.token;
    if (!token || typeof token !== 'string') {
      socket.disconnect(true);
      return;
    }
    try {
      const payload = this.jwt.verify(token);
      const userId: string | undefined = payload?.sub;
      if (!userId) {
        socket.disconnect(true);
        return;
      }
      socket.data.userId = userId;
      await socket.join(`user:${userId}`);
      this.log.debug(`ws connect user=${userId} sid=${socket.id}`);
    } catch (e: any) {
      this.log.warn(`ws auth fail: ${e.message}`);
      socket.disconnect(true);
    }
  }

  handleDisconnect(@ConnectedSocket() socket: Socket) {
    this.log.debug(`ws disconnect sid=${socket.id} user=${socket.data?.userId ?? 'anon'}`);
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(`user:${userId}`).emit(event, payload);
  }
}
