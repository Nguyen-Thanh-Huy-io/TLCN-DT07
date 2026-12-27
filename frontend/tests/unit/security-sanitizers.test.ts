import { describe, expect, it } from 'vitest';
import { getSafeExternalHref, sanitizeRichHtml } from '@/utils/common';
import { sanitizeInternalReturnUrl } from '@/utils/navigation-state.util';
import { sanitizeInternalHref } from '@/services/navigation/ecosystem-bridge.facade';
import { resolveSafeAuthRedirect } from '@/services/auth/public-auth.service';
import { APP_ROUTES } from '@/constants/routes';

describe('Security Sanitizers & Redirect Guards', () => {
  describe('sanitizeRichHtml (DOMPurify allowlist)', () => {
    it('preserves safe Vietnamese historical HTML, links, images, and HISGO anchors', () => {
      const safe = [
        '<h2 id="bach-dang-938">Chiến thắng <strong>Bạch Đằng</strong> năm 938</h2>',
        '<p><em>Ngô Quyền</em> bày trận cọc ngầm<sup data-footnote="1">[1]</sup>.</p>',
        '<blockquote class="quote"><mark>Đại Việt sử ký toàn thư</mark></blockquote>',
        '<ul data-list-style="square"><li>Bối cảnh</li><li>Diễn biến</li></ul>',
        '<p><a href="https://hisgo.vn/bai-viet/bach-dang" target="_blank" rel="noopener noreferrer">Đọc thêm</a></p>',
        '<p><a href="/bai-viet/ngo-quyen">Ngô Quyền</a> · <a href="mailto:info@hisgo.vn">Liên hệ</a></p>',
        '<figure><img src="https://cdn.hisgo.vn/bach-dang.jpg" alt="Sông Bạch Đằng" loading="lazy" /><figcaption>Minh họa</figcaption></figure>',
        '<table><thead><tr><th colspan="2">Tóm tắt</th></tr></thead><tbody><tr><td>938</td><td>Độc lập</td></tr></tbody></table>',
        '<div data-interactive-map="map-1"></div>',
        '<div data-lesson-quiz="quiz-1"></div>',
        '<div class="hisgo-row-section" data-columns="2" data-column-widths="35,65" data-gap="MD" data-layout-mode="WRAP_LEFT" data-preset="MAGAZINE_4_8"><div class="hisgo-column hisgo-column--float-left" data-float-width="35"></div></div>',
      ].join('');

      const result = sanitizeRichHtml(safe);

      expect(result).toContain('<h2 id="bach-dang-938">');
      expect(result).toContain('<strong>Bạch Đằng</strong>');
      expect(result).toContain('<em>Ngô Quyền</em>');
      expect(result).toContain('data-footnote="1"');
      expect(result).toContain('data-list-style="square"');
      expect(result).toContain('href="https://hisgo.vn/bai-viet/bach-dang"');
      expect(result).toContain('href="/bai-viet/ngo-quyen"');
      expect(result).toContain('href="mailto:info@hisgo.vn"');
      expect(result).toContain('src="https://cdn.hisgo.vn/bach-dang.jpg"');
      expect(result).toContain('<figcaption>Minh họa</figcaption>');
      expect(result).toContain('colspan="2"');
      expect(result).toContain('data-interactive-map="map-1"');
      expect(result).toContain('data-lesson-quiz="quiz-1"');
      expect(result).toContain('data-columns="2"');
      expect(result).toContain('data-column-widths="35,65"');
      expect(result).toContain('data-gap="MD"');
      expect(result).toContain('data-layout-mode="WRAP_LEFT"');
      expect(result).toContain('data-preset="MAGAZINE_4_8"');
      expect(result).toContain('data-float-width="35"');
    });

    it('strips forbidden tags, event handlers, style, srcdoc, arbitrary data-* and unsafe URIs', () => {
      const payloads = [
        '<script>alert("xss")</script>',
        '<style>body{display:none}</style>',
        '<iframe src="https://evil.example" srcdoc="<script>alert(1)</script>"></iframe>',
        '<object data="evil.swf"></object>',
        '<embed src="evil.swf">',
        '<svg onload="alert(1)"><circle /></svg>',
        '<math><mi xlink:href="javascript:alert(1)">x</mi></math>',
        '<form action="https://evil.example"><input name="pw" /><button>Gửi</button><textarea>x</textarea><select><option>a</option></select></form>',
        '<p style="color:red" data-custom-evil="1" onclick="alert(1)">Trần Quốc Tuấn</p>',
        '<img src="javascript:alert(1)" onerror="alert(2)" alt="bad" />',
        '<a href="JaVaScRiPt:alert(3)">js</a>',
        '<a href="data:text/html,<script>alert(4)</script>">data</a>',
        '<a href="vbscript:msgbox(1)">vbs</a>',
        '<a href="//evil.example/phish">proto-rel</a>',
        '<a href="/\\evil.example/phish">backslash</a>',
      ].join('');

      const result = sanitizeRichHtml(payloads);

      expect(result).toContain('Trần Quốc Tuấn');
      expect(result).not.toMatch(/<(script|style|iframe|object|embed|svg|math|form|input|button|textarea|select)\b/i);
      expect(result).not.toMatch(/\son[a-z]+\s*=/i);
      expect(result).not.toMatch(/\ssrcdoc\s*=/i);
      expect(result).not.toMatch(/\sstyle\s*=/i);
      expect(result).not.toContain('data-custom-evil');
      expect(result).not.toMatch(/javascript:/i);
      expect(result).not.toMatch(/vbscript:/i);
      expect(result).not.toMatch(/data:text\/html/i);
      expect(result).not.toContain('//evil.example');
      expect(result).not.toContain('/\\evil.example');
    });

    it('handles null, undefined, and empty strings safely', () => {
      expect(sanitizeRichHtml(null)).toBe('');
      expect(sanitizeRichHtml(undefined)).toBe('');
      expect(sanitizeRichHtml('')).toBe('');
    });
  });

  describe('getSafeExternalHref', () => {
    it('accepts http, https, mailto, and safe relative paths', () => {
      expect(getSafeExternalHref('https://vi.wikipedia.org/wiki/Tr%E1%BA%A7n_H%C6%B0ng_%C4%90%E1%BA%A1o')).toBe(
        'https://vi.wikipedia.org/wiki/Tr%E1%BA%A7n_H%C6%B0ng_%C4%90%E1%BA%A1o',
      );
      expect(getSafeExternalHref('http://localhost:5000/uploads/tailieu.pdf')).toBe(
        'http://localhost:5000/uploads/tailieu.pdf',
      );
      expect(getSafeExternalHref('mailto:contact@hisgo.vn')).toBe('mailto:contact@hisgo.vn');
      expect(getSafeExternalHref('/bai-viet/chien-thang-bach-dang')).toBe(
        '/bai-viet/chien-thang-bach-dang',
      );
      expect(getSafeExternalHref('  https://hisgo.vn  ')).toBe('https://hisgo.vn');
    });

    it('rejects javascript:, data:, vbscript:, protocol-relative, backslash, and control chars', () => {
      const invalidInputs = [
        null,
        undefined,
        '',
        '   ',
        'javascript:alert(1)',
        'JAVASCRIPT:alert(1)',
        'java\tscript:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'vbscript:msgbox(1)',
        'ftp://example.com/file',
        '//evil.example/phish',
        '/\\evil.example/phish',
        '\\evil.example',
        'https://hisgo.vn/\r\nSet-Cookie: evil=1',
        '/bai-viet/\nmalicious',
        'example.com/no-scheme',
      ];
      for (const value of invalidInputs) {
        expect(getSafeExternalHref(value)).toBeNull();
      }
    });
  });

  describe('Open Redirect Guards (M3)', () => {
    it('allows legitimate internal paths with Vietnamese slugs, query, and hash', () => {
      expect(sanitizeInternalReturnUrl('/bai-viet/chien-thang-dien-bien-phu?tab=1#tom-tat')).toBe(
        '/bai-viet/chien-thang-dien-bien-phu?tab=1#tom-tat',
      );
      expect(sanitizeInternalHref('/chuong-trinh-hoc?topic=trieu-tran')).toBe(
        '/chuong-trinh-hoc?topic=trieu-tran',
      );
      expect(resolveSafeAuthRedirect('/bai-hoc/nha-ly?page=2')).toBe('/bai-hoc/nha-ly?page=2');
    });

    it('rejects //, /\\, embedded backslashes, control chars, and external schemes', () => {
      const malicious = [
        '//evil.example',
        ' //evil.example/phish ',
        '/\\evil.example',
        '/path\\to\\evil',
        'https://evil.example',
        'javascript:alert(1)',
        '/ok\r\nLocation: https://evil.example',
        '/ok\tbad',
        '/ok\nbad',
        '/ok\0bad',
        '',
      ];
      for (const value of malicious) {
        expect(sanitizeInternalReturnUrl(value)).toBeNull();
        expect(sanitizeInternalHref(value)).toBeNull();
        expect(resolveSafeAuthRedirect(value)).toBe(APP_ROUTES.DASHBOARD);
      }

      expect(resolveSafeAuthRedirect(APP_ROUTES.LOGIN)).toBe(APP_ROUTES.DASHBOARD);
      expect(resolveSafeAuthRedirect(APP_ROUTES.REGISTER)).toBe(APP_ROUTES.DASHBOARD);
    });
  });
});
