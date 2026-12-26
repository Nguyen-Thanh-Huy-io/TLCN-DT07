import { ThrottlerException } from '@nestjs/throttler';
import {
  CustomThrottlerGuard,
  resolveClientIp,
} from './custom-throttler.guard';
import { THROTTLER_MESSAGES } from '../config/throttler.config';

describe('CustomThrottlerGuard & resolveClientIp', () => {
  it('tin cậy req.ip (theo trust proxy: 1) và bỏ qua header X-Forwarded-For / X-Real-IP giả mạo từ client', () => {
    expect(
      resolveClientIp({
        ip: '10.0.0.12',
        headers: {
          'x-forwarded-for': '203.113.152.9, 34.111.20.1, 10.0.0.12',
          'x-real-ip': '118.69.10.20',
        },
      }),
    ).toBe('10.0.0.12');
  });

  it('fallback về socket.remoteAddress rồi unknown khi không có req.ip', () => {
    expect(
      resolveClientIp({
        socket: { remoteAddress: '127.0.0.1' },
        headers: { 'x-real-ip': '118.69.10.20' },
      }),
    ).toBe('127.0.0.1');

    expect(resolveClientIp({ headers: {} })).toBe('unknown');
  });

  it('tạo tracker kết hợp req.ip + email chuẩn hóa chữ thường để không khóa chéo người cùng Wi-Fi', async () => {
    const guard = Object.create(
      CustomThrottlerGuard.prototype,
    ) as CustomThrottlerGuard;
    const getTracker = (
      guard as unknown as {
        getTracker(req: Record<string, unknown>): Promise<string>;
      }
    ).getTracker.bind(guard);

    const trackerA = await getTracker({
      ip: '14.161.22.33',
      headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.5' },
      body: { email: '  Editor@hisgo.edu.vn ' },
    });
    const trackerB = await getTracker({
      ip: '14.161.22.33',
      headers: { 'x-forwarded-for': '5.6.7.8, 10.0.0.5' },
      body: { email: 'reviewer@hisgo.edu.vn' },
    });

    expect(trackerA).toBe('14.161.22.33:editor@hisgo.edu.vn');
    expect(trackerB).toBe('14.161.22.33:reviewer@hisgo.edu.vn');
    expect(trackerA).not.toBe(trackerB);
  });

  it('ném ThrottlerException kèm thông báo tiếng Việt thân thiện', () => {
    const guard = Object.create(
      CustomThrottlerGuard.prototype,
    ) as CustomThrottlerGuard;
    const throwFn = (
      guard as unknown as { throwThrottlingException(): Promise<void> }
    ).throwThrottlingException.bind(guard);

    expect(() => throwFn()).toThrow(ThrottlerException);
    expect(() => throwFn()).toThrow(THROTTLER_MESSAGES.DEFAULT);
  });
});
