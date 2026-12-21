import type { Server, Socket } from 'socket.io';
import { BlogGateway } from './blog.gateway';

describe('BlogGateway', () => {
  let gateway: BlogGateway;
  let roomEmit: jest.Mock;
  let globalEmit: jest.Mock;
  let toMock: jest.Mock;
  let mockSocket: { join: jest.Mock; leave: jest.Mock };

  beforeEach(() => {
    gateway = new BlogGateway();
    roomEmit = jest.fn();
    globalEmit = jest.fn();
    toMock = jest.fn(() => ({ emit: roomEmit }));
    gateway.server = {
      to: toMock,
      emit: globalEmit,
    } as unknown as Server;

    mockSocket = {
      join: jest.fn(),
      leave: jest.fn(),
    };
  });

  it('tham gia và rời phòng post với cả payload dạng chuỗi lẫn object, bỏ qua khi rỗng', () => {
    gateway.joinPostRoom(mockSocket as unknown as Socket, 'post-1');
    gateway.joinPostRoom(mockSocket as unknown as Socket, { postId: 'post-2' });
    gateway.joinPostRoom(mockSocket as unknown as Socket, {});
    expect(mockSocket.join).toHaveBeenCalledWith('post:post-1');
    expect(mockSocket.join).toHaveBeenCalledWith('post:post-2');
    expect(mockSocket.join).toHaveBeenCalledTimes(2);

    gateway.leavePostRoom(mockSocket as unknown as Socket, 'post-1');
    gateway.leavePostRoom(mockSocket as unknown as Socket, {});
    expect(mockSocket.leave).toHaveBeenCalledWith('post:post-1');
    expect(mockSocket.leave).toHaveBeenCalledTimes(1);
  });

  it('phát sự kiện bình luận, lượt thích (chặn âm về 0) và kiểm duyệt tới đúng phòng', () => {
    gateway.emitCommentAdded('p1', { id: 'c1' });
    expect(toMock).toHaveBeenCalledWith('post:p1');
    expect(roomEmit).toHaveBeenCalledWith('post:comment-added', {
      comment: { id: 'c1' },
    });

    gateway.emitCommentUpdated('p1', { id: 'c1', deleted: true });
    expect(roomEmit).toHaveBeenCalledWith('post:comment-updated', {
      id: 'c1',
      deleted: true,
    });

    gateway.emitLikeUpdated('p1', -5);
    expect(roomEmit).toHaveBeenCalledWith('post:like-updated', {
      postId: 'p1',
      likeCount: 0,
    });

    gateway.emitPostModerated('p1', { status: 'HIDDEN', reason: 'Spam' });
    expect(roomEmit).toHaveBeenCalledWith('post:moderated', {
      postId: 'p1',
      status: 'HIDDEN',
      reason: 'Spam',
    });
  });

  it('broadcast toàn cục khi ẩn/khôi phục bài, cập nhật kiểm duyệt và theo dõi', () => {
    gateway.emitPostHidden('p1');
    gateway.emitPostRestored('p1');
    gateway.emitModerationEvent({ type: 'report-created', reportId: 'r1' });
    gateway.emitFollowUpdated('u1', -2);

    expect(globalEmit).toHaveBeenCalledWith('post:hidden', { postId: 'p1' });
    expect(globalEmit).toHaveBeenCalledWith('post:restored', { postId: 'p1' });
    expect(globalEmit).toHaveBeenCalledWith('moderation:updated', {
      type: 'report-created',
      reportId: 'r1',
    });
    expect(globalEmit).toHaveBeenCalledWith('user:follow-updated', {
      targetUserId: 'u1',
      followerCount: 0,
    });
  });
});
