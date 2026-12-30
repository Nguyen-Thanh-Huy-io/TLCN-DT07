import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { CORS_ORIGINS } from '../common/config/cors.config';
import {
  extractBearerToken,
  verifyAccessTokenWithState,
} from '../common/guards/token-verification.util';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';

interface AuthenticatedSocketData {
  userId?: string;
}

@WebSocketGateway({
  cors: {
    origin: CORS_ORIGINS,
    credentials: false,
  },
})
export class NotificationGateway implements OnGatewayConnection {
  private readonly logger = new Logger(NotificationGateway.name);
  private readonly pendingAuth = new WeakMap<
    Socket,
    Promise<string | undefined>
  >();

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly redisService: RedisService,
    private readonly prismaService: PrismaService,
  ) {}

  private extractHandshakeToken(client: Socket): string | undefined {
    const authToken = client.handshake?.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.startsWith('Bearer ')
        ? extractBearerToken(authToken)
        : authToken.trim();
    }
    return extractBearerToken(client.handshake?.headers?.authorization);
  }

  private async authenticateClient(
    client: Socket,
  ): Promise<string | undefined> {
    const token = this.extractHandshakeToken(client);
    if (!token) {
      this.logger.warn(`Disconnecting unauthenticated socket ${client.id}`);
      client.disconnect(true);
      return undefined;
    }

    try {
      const payload = await verifyAccessTokenWithState(
        token,
        this.redisService,
        this.prismaService,
      );
      const data = client.data as AuthenticatedSocketData;
      data.userId = payload.userId;
      return payload.userId;
    } catch (error) {
      this.logger.warn(
        `Disconnecting socket ${client.id} due to invalid auth: ${error instanceof Error ? error.message : String(error)}`,
      );
      client.disconnect(true);
      return undefined;
    }
  }

  async handleConnection(client: Socket): Promise<void> {
    const authPromise = this.authenticateClient(client);
    this.pendingAuth.set(client, authPromise);
    try {
      const userId = await authPromise;
      if (userId) {
        await client.join(`user:${userId}`);
      }
    } finally {
      this.pendingAuth.delete(client);
    }
  }

  @SubscribeMessage('join-user-room')
  async handleJoinUserRoom(@ConnectedSocket() client: Socket) {
    let userId = (client.data as AuthenticatedSocketData)?.userId;
    if (!userId) {
      const pending = this.pendingAuth.get(client);
      if (pending) {
        userId = await pending;
      }
    }
    if (!userId) {
      client.disconnect(true);
      return;
    }
    await client.join(`user:${userId}`);
  }

  @SubscribeMessage('leave-user-room')
  async handleLeaveUserRoom(@ConnectedSocket() client: Socket) {
    const userId = (client.data as AuthenticatedSocketData)?.userId;
    if (!userId) {
      return;
    }
    await client.leave(`user:${userId}`);
  }

  emitNewNotification(userId: string, notification: any) {
    if (this.server) {
      this.server.to(`user:${userId}`).emit('notification:new', notification);
    }
  }
}
