import type { Server, Socket } from 'socket.io';
import { NotificationGateway } from './notification.gateway';

describe('NotificationGateway', () => {
  let gateway: NotificationGateway;
  let roomEmit: jest.Mock;
  let toMock: jest.Mock;
  let mockSocket: { join: jest.Mock; leave: jest.Mock };

  beforeEach(() => {
    gateway = new NotificationGateway();
    roomEmit = jest.fn();
    toMock = jest.fn(() => ({ emit: roomEmit }));
    gateway.server = { to: toMock } as unknown as Server;
    mockSocket = {
      join: jest.fn().mockResolvedValue(undefined),
      leave: jest.fn().mockResolvedValue(undefined),
    };
  });

  it('cho phép client vào/rời phòng user:<id> và bỏ qua khi thiếu userId', async () => {
    await gateway.handleJoinUserRoom(mockSocket as unknown as Socket, {
      userId: 'u1',
    });
    await gateway.handleJoinUserRoom(mockSocket as unknown as Socket, {});
    expect(mockSocket.join).toHaveBeenCalledTimes(1);
    expect(mockSocket.join).toHaveBeenCalledWith('user:u1');

    await gateway.handleLeaveUserRoom(mockSocket as unknown as Socket, {
      userId: 'u1',
    });
    await gateway.handleLeaveUserRoom(mockSocket as unknown as Socket, {});
    expect(mockSocket.leave).toHaveBeenCalledTimes(1);
    expect(mockSocket.leave).toHaveBeenCalledWith('user:u1');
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
