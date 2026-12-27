import * as fs from 'fs';
import { EmailService, escapeHtml } from './email.service';
import type { CustomLoggerService } from './custom-logger.service';

jest.mock('fs', () => {
  const actual = jest.requireActual<typeof import('fs')>('fs');
  return {
    ...actual,
    readFileSync: jest.fn(),
  };
});

const mockedReadFileSync = fs.readFileSync as jest.MockedFunction<
  typeof fs.readFileSync
>;

describe('EmailService HTML escaping', () => {
  const actualFs = jest.requireActual<typeof import('fs')>('fs');

  const createService = () => {
    const mockLogger = {
      log: jest.fn(),
      error: jest.fn(),
    } as unknown as CustomLoggerService;
    const service = new EmailService(mockLogger);
    const sendEmailSpy = jest
      .spyOn(service, 'sendEmail')
      .mockResolvedValue(undefined);
    return { service, sendEmailSpy };
  };

  beforeEach(() => {
    mockedReadFileSync.mockImplementation(actualFs.readFileSync);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    mockedReadFileSync.mockReset();
  });

  it('escapeHtml escapes &, <, >, ", and single quote characters', () => {
    expect(escapeHtml(`<script>alert("xss" & '1')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;',
    );
  });

  it('getEmailTemplate escapes user-controlled placeholders and prevents double interpolation', () => {
    mockedReadFileSync.mockReturnValueOnce(
      '<p>Hi {{username}}, code: {{verificationCode}}, year: {{year}}, keep: {{unknown}}</p>',
    );

    const { service } = createService();
    const result = service.getEmailTemplate('verification.html', {
      username: `<img src=x onerror="alert('x')">&{{verificationCode}}`,
      verificationCode: '123456',
      year: '2026',
    });

    expect(result).toBe(
      '<p>Hi &lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;{{verificationCode}}, code: 123456, year: 2026, keep: {{unknown}}</p>',
    );
  });

  it('getEmailTemplate does not expand regex replacement tokens like $&', () => {
    mockedReadFileSync.mockReturnValueOnce('<p>Hello {{username}}</p>');

    const { service } = createService();
    const result = service.getEmailTemplate('welcome.html', {
      username: '$& <b onclick="x">hi</b>',
    });

    expect(result).toBe(
      '<p>Hello $&amp; &lt;b onclick=&quot;x&quot;&gt;hi&lt;/b&gt;</p>',
    );
  });

  it('sendVerificationEmail sends escaped HTML using the real template', async () => {
    const { service, sendEmailSpy } = createService();
    await service.sendVerificationEmail(
      'user@example.com',
      '<b>Admin</b>',
      '654321',
    );

    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
    const callArg = sendEmailSpy.mock.calls[0][0];
    expect(callArg.html).toContain('Hi &lt;b&gt;Admin&lt;/b&gt;,');
    expect(callArg.html).not.toContain('<b>Admin</b>');
    expect(callArg.html).toContain('654321');
  });

  it('sendPasswordResetEmail sends escaped username using the real template', async () => {
    const { service, sendEmailSpy } = createService();
    await service.sendPasswordResetEmail(
      'user@example.com',
      `<script>'bad'</script>`,
      '111222',
    );

    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
    const callArg = sendEmailSpy.mock.calls[0][0];
    expect(callArg.html).toContain(
      '&lt;script&gt;&#39;bad&#39;&lt;/script&gt;',
    );
    expect(callArg.html).not.toContain(`<script>'bad'</script>`);
    expect(callArg.html).toContain('111222');
  });

  it('sendWelcomeEmail sends escaped username using the real template', async () => {
    const { service, sendEmailSpy } = createService();
    await service.sendWelcomeEmail('user@example.com', `A & B "C"`);

    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
    const callArg = sendEmailSpy.mock.calls[0][0];
    expect(callArg.html).toContain('Hi A &amp; B &quot;C&quot;,');
    expect(callArg.html).not.toContain('A & B "C"');
  });
});
