import { UserStatus } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import type { Server, Socket } from 'socket.io';
import config from '../common/config/app.config';
import type { PrismaService } from '../common/services/prisma.service';
import type { RedisService } from '../common/services/redis.service';
import { NotificationGateway } from './notification.gateway';

describe('NotificationGateway (H5)', () => {
  let gateway: NotificationGateway;
  let roomEmit: jest.Mock;
  let toMock: jest.Mock;
  let mockRedis: { get: jest.Mock; set: jest.Mock };
  let mockPrisma: { authUser: { findUnique: jest.Mock } };
  const savedSecret = config.jwt_access_secret;

  const createSocket = (overrides: Record<string, unknown> = {}) => ({
    id: 'sock-1',
    data: {},
    handshake: { auth: {}, headers: {} },
    join: jest.fn().mockResolvedValue(undefined),
    leave: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
    ...overrides,
  });

  const signToken = (payload: object) =>
    jwt.sign(payload, config.jwt_access_secret, { expiresIn: '15m' });

  beforeAll(() => {
    config.jwt_access_secret = 'test-ws-secret';
  });

  afterAll(() => {
    config.jwt_access_secret = savedSecret;
  });

  beforeEach(() => {
    mockRedis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };
    mockPrisma = {
      authUser: {
        findUnique: jest.fn().mockResolvedValue({
          tokenVersion: 1,
          status: UserStatus.ACTIVE,
        }),
      },
    };
    gateway = new NotificationGateway(
      mockRedis as unknown as RedisService,
      mockPrisma as unknown as PrismaService,
    );
    roomEmit = jest.fn();
    toMock = jest.fn(() => ({ emit: roomEmit }));
    gateway.server = { to: toMock } as unknown as Server;
  });

  it('xác thực handshake token hợp lệ từ handshake.auth và gán client.data.userId', async () => {
    const token = signToken({ userId: 'u1', role: 'USER', tokenVersion: 1 });
    const socket = createSocket({
      handshake: { auth: { token }, headers: {} },
    });

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(socket.data).toEqual({ userId: 'u1' });
    expect(socket.join).toHaveBeenCalledWith('user:u1');
  });

  it('xác thực handshake token từ Authorization Bearer header', async () => {
    const token = signToken({ userId: 'u2', role: 'USER', tokenVersion: 1 });
    const socket = createSocket({
      handshake: {
        auth: {},
        headers: { authorization: `Bearer ${token}` },
      },
    });

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(socket.data).toEqual({ userId: 'u2' });
  });

  it('ngắt kết nối khi thiếu token, token giả, sai tokenVersion hoặc tài khoản bị khoá', async () => {
    const missingTokenSocket = createSocket();
    await gateway.handleConnection(missingTokenSocket as unknown as Socket);
    expect(missingTokenSocket.disconnect).toHaveBeenCalledWith(true);

    const invalidTokenSocket = createSocket({
      handshake: { auth: { token: 'invalid.jwt.token' }, headers: {} },
    });
    await gateway.handleConnection(invalidTokenSocket as unknown as Socket);
    expect(invalidTokenSocket.disconnect).toHaveBeenCalledWith(true);

    const revokedToken = signToken({
      userId: 'u1',
      role: 'USER',
      tokenVersion: 0,
    });
    const revokedSocket = createSocket({
      handshake: { auth: { token: revokedToken }, headers: {} },
    });
    mockRedis.get.mockResolvedValueOnce(2);
    await gateway.handleConnection(revokedSocket as unknown as Socket);
    expect(revokedSocket.disconnect).toHaveBeenCalledWith(true);

    const validToken = signToken({
      userId: 'u3',
      role: 'USER',
      tokenVersion: 1,
    });
    const blockedSocket = createSocket({
      handshake: { auth: { token: validToken }, headers: {} },
    });
    mockRedis.get.mockResolvedValueOnce(null);
    mockPrisma.authUser.findUnique.mockResolvedValueOnce({
      tokenVersion: 1,
      status: UserStatus.BLOCKED,
    });
    await gateway.handleConnection(blockedSocket as unknown as Socket);
    expect(blockedSocket.disconnect).toHaveBeenCalledWith(true);
  });

  it('join/leave chỉ dùng client.data.userId, bỏ qua userId giả mạo từ client', async () => {
    const socket = createSocket({ data: { userId: 'u1' } });
    await (gateway.handleJoinUserRoom as (...args: unknown[]) => Promise<void>)(
      socket as unknown as Socket,
      { userId: 'victim-u2' },
    );
    expect(socket.join).toHaveBeenCalledTimes(1);
    expect(socket.join).toHaveBeenCalledWith('user:u1');

    await gateway.handleLeaveUserRoom(socket as unknown as Socket);
    expect(socket.leave).toHaveBeenCalledTimes(1);
    expect(socket.leave).toHaveBeenCalledWith('user:u1');

    const unauthSocket = createSocket({ data: {} });
    await gateway.handleJoinUserRoom(unauthSocket as unknown as Socket);
    expect(unauthSocket.join).not.toHaveBeenCalled();
    expect(unauthSocket.disconnect).toHaveBeenCalledWith(true);
  });

  it('không đá văng socket khi client bắn join-user-room lúc handleConnection đang chờ xác thực JWT', async () => {
    const token = signToken({ userId: 'u1', role: 'USER', tokenVersion: 1 });
    let resolveRedis!: (value: null) => void;
    mockRedis.get.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRedis = resolve;
        }),
    );

    const socket = createSocket({
      handshake: { auth: { token }, headers: {} },
    });

    const connectPromise = gateway.handleConnection(
      socket as unknown as Socket,
    );
    const joinPromise = gateway.handleJoinUserRoom(socket as unknown as Socket);

    resolveRedis(null);
    await Promise.all([connectPromise, joinPromise]);

    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(socket.data).toEqual({ userId: 'u1' });
    expect(socket.join).toHaveBeenCalledWith('user:u1');
  });

  it('phát notification:new tới đúng phòng người nhận và an toàn khi server chưa khởi tạo', () => {
    gateway.emitNewNotification('u1', { id: 'n1', title: 'Bình luận mới' });
    expect(toMock).toHaveBeenCalledWith('user:u1');
    expect(roomEmit).toHaveBeenCalledWith('notification:new', {
      id: 'n1',
      title: 'Bình luận mới',
    });

    gateway.server = undefined as unknown as Server;
    expect(() => gateway.emitNewNotification('u1', { id: 'n2' })).not.toThrow();
  });
});
