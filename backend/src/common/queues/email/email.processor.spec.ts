import { Job } from 'bullmq';
import { Logger } from 'winston';
import { EmailProcessor, resolveFullFrontendUrl } from './email.processor';
import { EmailJob } from './email.queue';
import { EmailService } from '../../services/email.service';
import { PrismaService } from '../../services/prisma.service';

describe('EmailProcessor — content_review URL & HTML rendering', () => {
  const savedEnv = { ...process.env };
  const mockLogger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as unknown as Logger;
  const mockEmailService = {
    sendEmail: jest.fn(),
    sendVerificationEmail: jest.fn(),
    sendWelcomeEmail: jest.fn(),
    sendPasswordResetEmail: jest.fn(),
  } as unknown as EmailService;
  const mockPrismaService = {
    emailHistory: { updateMany: jest.fn() },
  } as unknown as PrismaService;

  let processor: EmailProcessor;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.FRONTEND_URL;
    delete process.env.APP_URL;
    processor = new EmailProcessor(
      mockLogger,
      mockEmailService,
      mockPrismaService,
    );
  });

  afterAll(() => {
    process.env = savedEnv;
  });

  it('ghép đường dẫn tương đối với FRONTEND_URL, bỏ qua APP_URL local :5000, fallback http://localhost:3000', () => {
    expect(resolveFullFrontendUrl('/articles/abc-123')).toBe(
      'http://localhost:3000/articles/abc-123',
    );
    expect(resolveFullFrontendUrl('articles/abc-123')).toBe(
      'http://localhost:3000/articles/abc-123',
    );
    expect(resolveFullFrontendUrl('http://localhost:3002/lessons/1')).toBe(
      'http://localhost:3002/lessons/1',
    );
    expect(resolveFullFrontendUrl('   ')).toBeNull();

    process.env.APP_URL = 'http://localhost:5000';
    expect(resolveFullFrontendUrl('/articles/local-skip')).toBe(
      'http://localhost:3000/articles/local-skip',
    );

    process.env.APP_URL = 'http://127.0.0.1:3000/';
    expect(resolveFullFrontendUrl('/cms')).toBe('http://127.0.0.1:3000/cms');

    process.env.FRONTEND_URL = 'http://localhost:3001/';
    expect(resolveFullFrontendUrl('/articles/006ae8e5')).toBe(
      'http://localhost:3001/articles/006ae8e5',
    );
  });

  it('gửi email duyệt/từ chối nội dung kèm URL đầy đủ trong cả text và HTML, có escape XSS', async () => {
    process.env.FRONTEND_URL = 'http://localhost:3000';
    const job = {
      id: 'job-1',
      name: 'content_review',
      data: {
        type: 'content_review',
        email: 'author@hisgo.io.vn',
        subject: 'Bài viết <script>alert(1)</script> cần chỉnh sửa',
        message:
          '"Trần Hưng Đạo" đã bị từ chối duyệt. Lý do: <b>Thiếu nguồn</b>',
        linkUrl: '/articles/006ae8e5-4f8a-47d9-b79d-fa8ca3c615f9',
      },
    } as Job<EmailJob>;

    await processor.process(job);

    expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
    const callArg = (mockEmailService.sendEmail as jest.Mock).mock.calls[0][0];
    expect(callArg.text).toContain(
      'Xem chi tiết: http://localhost:3000/articles/006ae8e5-4f8a-47d9-b79d-fa8ca3c615f9',
    );
    expect(callArg.html).toContain(
      'href="http://localhost:3000/articles/006ae8e5-4f8a-47d9-b79d-fa8ca3c615f9"',
    );
    expect(callArg.html).toContain('Xem chi tiết nội dung');
    expect(callArg.html).not.toContain('<script>');
    expect(callArg.html).not.toContain('<b>Thiếu nguồn</b>');
    expect(callArg.html).toContain('&lt;script&gt;');
  });

  it('gửi email thông báo tài khoản (account_notice) kèm CTA tùy biến và escape XSS', async () => {
    process.env.APP_URL = 'http://127.0.0.1:3000';
    const job = {
      id: 'job-2',
      name: 'send-account-notice',
      data: {
        type: 'account_notice',
        email: 'mod@hisgo.io.vn',
        subject: '[HISGO] Vai trò tài khoản <img> đã cập nhật',
        message: 'Vai trò chuyển từ Học viên sang <b>Biên tập viên</b>.',
        linkUrl: '/cms',
        ctaLabel: 'Mở không gian quản trị CMS',
      },
    } as Job<EmailJob>;

    await processor.process(job);

    expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
    const callArg = (mockEmailService.sendEmail as jest.Mock).mock.calls[0][0];
    expect(callArg.text).toContain('Truy cập: http://127.0.0.1:3000/cms');
    expect(callArg.html).toContain('href="http://127.0.0.1:3000/cms"');
    expect(callArg.html).toContain('Mở không gian quản trị CMS');
    expect(callArg.html).not.toContain('<img>');
    expect(callArg.html).not.toContain('<b>Biên tập viên</b>');
    expect(callArg.html).toContain('&lt;img&gt;');
  });
});
