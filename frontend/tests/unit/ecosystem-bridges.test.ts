import { describe, expect, it, vi } from 'vitest';
import {
  EcosystemBridgeFacade,
  EcosystemCustomEvent,
  sanitizeInternalHref,
  withAuthRedirect,
} from '@/services/navigation/ecosystem-bridge.facade';
import { extractFlashcardsFromMindmap } from '@/features/mindmap/utils/mindmap-to-flashcards.strategy';
import { buildMindmapTree } from '@/features/mindmap/utils/mindmap-tree.util';
import type { MindmapGraph } from '@/features/mindmap/services/mindmap.service';
import {
  computeConcurrentPeriods,
  resolvePeriodYearBounds,
} from '@/services/entities/landing-graph';
import type { PublicPeriodDto } from '@/services/entities/landing.dto';
import { extractReferences } from '@/features/community/community-content.util';

describe('EcosystemBridgeFacade & Security Helpers', () => {
  it('blocks external and protocol-relative URLs in sanitizeInternalHref', () => {
    expect(sanitizeInternalHref('/bai-viet/chien-thang-bach-dang')).toBe(
      '/bai-viet/chien-thang-bach-dang',
    );
    expect(sanitizeInternalHref(' //evil.example.com/phish ')).toBeNull();
    expect(sanitizeInternalHref('https://evil.example.com')).toBeNull();
    expect(sanitizeInternalHref('javascript:alert(1)')).toBeNull();
    expect(sanitizeInternalHref('')).toBeNull();
  });

  it('wraps personalized tool URLs with /login?redirect= when user is guest', () => {
    const guestMindmap = EcosystemBridgeFacade.mindmapAiCreate('Khởi nghĩa Lam Sơn', false);
    const parsedLoginUrl = new URL(guestMindmap, 'http://localhost');
    expect(parsedLoginUrl.pathname).toBe('/login');
    const redirectTarget = parsedLoginUrl.searchParams.get('redirect') ?? '';
    expect(redirectTarget.startsWith('/luyen-tap?')).toBe(true);
    const parsedTarget = new URL(redirectTarget, 'http://localhost');
    expect(parsedTarget.searchParams.get('tab')).toBe('so-do-tu-duy');
    expect(parsedTarget.searchParams.get('aiPrompt')).toBe('Khởi nghĩa Lam Sơn');

    const authMindmap = EcosystemBridgeFacade.mindmapAiCreate('Khởi nghĩa Lam Sơn', true);
    expect(authMindmap.startsWith('/luyen-tap?tab=so-do-tu-duy&')).toBe(true);
    expect(withAuthRedirect(false, '//evil.com')).toBe(
      '/login?redirect=%2Ftai-khoan',
    );
  });

  it('builds clean cross-feature deep links for Curriculum, Practice, Flashcard & Community', () => {
    expect(EcosystemBridgeFacade.curriculumByTopic('topic-tran')).toBe(
      '/chuong-trinh-hoc?topic=topic-tran',
    );
    expect(
      EcosystemBridgeFacade.practiceByTopic('topic-tran', '/bai-hoc/nha-tran'),
    ).toBe('/luyen-tap?topic=topic-tran&returnTo=%2Fbai-hoc%2Fnha-tran');

    const fcWrongQuiz = EcosystemBridgeFacade.flashcardAiCreate(
      { topic: 'Chiến dịch Điện Biên Phủ', fromWrongQuiz: true },
      true,
    );
    expect(fcWrongQuiz.startsWith('/luyen-tap?tab=the-ghi-nho&')).toBe(true);
    expect(fcWrongQuiz).toContain('fromWrongQuiz=1');

    const askUrl = EcosystemBridgeFacade.communityAsk(
      {
        askTitle: 'Thảo luận về: Nhà Trần',
        refTitle: 'Nhà Trần',
        refHref: '/bai-viet/nha-tran',
        tag: '#NhàTrần',
      },
      true,
    );
    expect(askUrl).toContain('refHref=%2Fbai-viet%2Fnha-tran');
    expect(askUrl).toContain('tag=Nh%C3%A0Tr%E1%BA%A7n');
  });

  it('dispatches OPEN_AI_CHAT CustomEvent via openAiAssistant', () => {
    const spy = vi.fn();
    window.addEventListener(EcosystemCustomEvent.OPEN_AI_CHAT, spy);
    EcosystemBridgeFacade.openAiAssistant('Giải thích ý nghĩa Hội nghị Diên Hồng');
    window.removeEventListener(EcosystemCustomEvent.OPEN_AI_CHAT, spy);

    expect(spy).toHaveBeenCalledTimes(1);
    const event = spy.mock.calls[0][0] as CustomEvent<{
      prompt: string;
      autoSend?: boolean;
    }>;
    expect(event.detail.prompt).toBe('Giải thích ý nghĩa Hội nghị Diên Hồng');
    expect(event.detail.autoSend).toBe(true);
  });
});

describe('extractFlashcardsFromMindmap Strategy ([MM-02])', () => {
  it('skips root when children exist, formats child bullets on back, and flags sparse leaf nodes', () => {
    const graph: MindmapGraph = {
      nodes: [
        { id: 'root', title: 'Khởi nghĩa Lam Sơn', x: 0, y: 0, color: 'CRIMSON' as never },
        {
          id: 'b1',
          title: 'Nguyên nhân bùng nổ',
          dateLabel: '1418',
          note: 'Ách đô hộ tàn bạo của nhà Minh',
          x: 100,
          y: -50,
          color: 'GOLD' as never,
        },
        { id: 'b1-c1', title: 'Sưu cao thuế nặng (1418)', dateLabel: '1418', x: 240, y: -60, color: 'GOLD' as never },
        { id: 'b2', title: 'Ý nghĩa lịch sử', x: 100, y: 80, color: 'TEAL' as never },
        { id: 'sticky', title: 'Ghi chú nháp', x: 50, y: 50, isStickyNote: true, color: 'STONE' as never },
      ],
      edges: [
        { id: 'e1', fromId: 'root', toId: 'b1' },
        { id: 'e2', fromId: 'b1', toId: 'b1-c1' },
        { id: 'e3', fromId: 'root', toId: 'b2' },
      ],
    };
    const tree = buildMindmapTree(graph);
    const cards = extractFlashcardsFromMindmap('Khởi nghĩa Lam Sơn', graph, tree);

    // Không sinh thẻ cho root (vì đã có nhánh con) và bỏ qua sticky note
    expect(cards.map((c) => c.id)).toEqual(['mm-fc-b1', 'mm-fc-b1-c1', 'mm-fc-b2']);

    const b1Card = cards.find((c) => c.id === 'mm-fc-b1')!;
    expect(b1Card.needsEnrichment).toBe(false);
    expect(b1Card.back).toContain('1418');
    expect(b1Card.back).toContain('Ách đô hộ tàn bạo của nhà Minh');
    expect(b1Card.back).toContain('• Sưu cao thuế nặng (1418)');
    expect(b1Card.back).not.toContain('(1418) (1418)');

    const sparseLeaf = cards.find((c) => c.id === 'mm-fc-b2')!;
    expect(sparseLeaf.needsEnrichment).toBe(true);
  });
});

describe('computeConcurrentPeriods Year-Overlap Strategy ([TL-02])', () => {
  const makePeriod = (
    overrides: Partial<PublicPeriodDto> & Pick<PublicPeriodDto, 'id' | 'slug' | 'name'>,
  ): PublicPeriodDto => ({
    parentId: null,
    timeLabel: '',
    displayOrder: 1,
    startYear: 0,
    endYear: null,
    description: null,
    coverImageUrl: null,
    ...overrides,
  });

  it('parses BCE and CE ranges accurately and matches concurrent cross-root periods by year overlap', () => {
    const vnRoot = makePeriod({ id: 'vn-root', slug: 'lich-su-viet-nam', name: 'Lịch sử Việt Nam' });
    const worldRoot = makePeriod({ id: 'w-root', slug: 'lich-su-the-gioi', name: 'Lịch sử Thế giới' });

    const vnCanVuong = makePeriod({
      id: 'vn-1858',
      parentId: 'vn-root',
      slug: 'khang-chien-chong-phap-1858-1896',
      name: 'Kháng chiến chống Pháp xâm lược (1858 – 1896)',
      timeLabel: 'Tập 9 · 1858 – 1896',
    });
    const vnSibling = makePeriod({
      id: 'vn-1802',
      parentId: 'vn-root',
      slug: 'trieu-nguyen-1802-1884',
      name: 'Triều Nguyễn độc lập (1802 – 1884)',
      timeLabel: '1802 – 1884',
    });
    const worldImperialism = makePeriod({
      id: 'w-1870',
      parentId: 'w-root',
      slug: 'chu-nghia-de-quoc-1870-1914',
      name: 'Chủ nghĩa đế quốc & Thuộc địa (1870 – 1914)',
      timeLabel: '1870 – 1914',
    });
    const worldAncient = makePeriod({
      id: 'w-ancient',
      parentId: 'w-root',
      slug: 'hy-lap-co-dai',
      name: 'Hy Lạp cổ đại (800 TCN – 146 TCN)',
      timeLabel: '800 TCN – 146 TCN',
    });

    expect(resolvePeriodYearBounds(worldAncient)).toEqual([-800, -146]);
    expect(resolvePeriodYearBounds(vnCanVuong)).toEqual([1858, 1896]);

    const all = [vnRoot, worldRoot, vnCanVuong, vnSibling, worldImperialism, worldAncient];
    const concurrent = computeConcurrentPeriods(vnCanVuong, all, new Set());

    // Phải khớp giai đoạn Thế giới giao thoa năm (1870–1914), loại bỏ cùng nhánh VN và cổ đại Hy Lạp
    expect(concurrent.map((p) => p.slug)).toEqual(['chu-nghia-de-quoc-1870-1914']);
  });
});

describe('Community Two-Way Reference Sanitization ([CD-01])', () => {
  it('preserves safe internal href on Sử liệu đối chiếu and strips external URLs', () => {
    const refs = extractReferences({
      references: [
        {
          title: 'Chiến thắng Bạch Đằng 938',
          source: 'Tư liệu HISGO',
          href: '/bai-viet/chien-thang-bach-dang-938',
        },
        {
          title: 'Liên kết ngoài không an toàn',
          source: 'External',
          href: 'https://evil.example.com',
        },
      ],
    });

    expect(refs).toEqual([
      {
        title: 'Chiến thắng Bạch Đằng 938',
        source: 'Tư liệu HISGO',
        href: '/bai-viet/chien-thang-bach-dang-938',
      },
      {
        title: 'Liên kết ngoài không an toàn',
        source: 'External',
        href: null,
      },
    ]);
  });
});
