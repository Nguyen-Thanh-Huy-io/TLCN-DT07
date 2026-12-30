import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import axios from "axios";
import { SubEraSection } from "@/components/timeline/TimelineSections";
import {
  useTimelineRealmLoader,
  useTimelineServerSearch,
  toTimeNodes,
} from "@/components/timeline/useTimelineRealmLoader";
import {
  getPublicTimelineNodes,
  searchPublicTimelineNodes,
  type PublicTimelineNodeDto,
} from "@/services/public/public-timeline-query.service";
import type { Era, SubEra } from "@/components/timeline/sk-adapter";

vi.mock("axios", () => ({
  default: { get: vi.fn() },
}));

vi.mock("framer-motion", async () => {
  const React = await import("react");
  const createMotion = (tag: string) =>
    React.forwardRef<HTMLElement, Record<string, unknown>>((props, ref) => {
      const {
        onViewportEnter: _ve,
        viewport: _vp,
        initial: _i,
        animate: _a,
        exit: _e,
        transition: _t,
        ...rest
      } = props;
      return React.createElement(tag, { ...rest, ref });
    });
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    motion: new Proxy(
      {},
      { get: (_target, prop: string) => createMotion(prop) },
    ),
    useInView: () => true,
  };
});

function makeNode(index: number, subEraId: string) {
  return {
    id: `node-${index}`,
    subEraId,
    dateLabel: `${1000 + index}`,
    sortYear: 1000 + index,
    events: [
      {
        id: `ev-${index}`,
        dateLabel: `${1000 + index}`,
        year: 1000 + index,
        era: "Thời kỳ 1",
        subEra: "Giai đoạn 1",
        category: "Sự kiện",
        categoryCode: "su-kien",
        title: `Mốc ${index}`,
        summary: `Tóm tắt mốc ${index}`,
        tags: [],
        tagItems: [],
        relatedArticles: [],
      },
    ],
  };
}

function makeSubEra(loadedCount: number, totalCount: number): SubEra {
  return {
    id: "sub-1",
    slug: "giai-doan-1",
    eraId: "era-1",
    title: "Giai đoạn 1",
    periodLabel: "1000–1200",
    summary: "Mô tả ngắn",
    themeColor: "green",
    totalItemCount: totalCount,
    timeNodes: Array.from({ length: loadedCount }, (_, i) => makeNode(i + 1, "sub-1")),
  };
}

function makeEra(sub: SubEra): Era {
  return {
    id: "era-1",
    slug: "thoi-ky-1",
    title: "Thời kỳ 1",
    periodLabel: "1000–1200",
    overview: "Tổng quan",
    subEras: [sub],
  };
}

describe("timeline on-demand loading", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("không tự gọi background hydration khi mount với initialRealmPartial=true", async () => {
    const initialEra = makeEra(makeSubEra(5, 25));
    renderHook(() =>
      useTimelineRealmLoader({
        initialEras: [initialEra],
        initialFocusTocId: null,
        initialScopeSlug: null,
        initialRealmPartial: true,
        onApplyFocusFromEra: vi.fn(),
      }),
    );

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    expect(axios.get).not.toHaveBeenCalled();
  });

  it("bấm '+ Xem thêm mốc' gọi getPublicTimelineNodes theo offset/limit và nối thêm mốc", async () => {
    const serverNode: PublicTimelineNodeDto = {
      id: "n-6",
      title: "Mốc server 6",
      description: "Mô tả 6",
      imageUrl: null,
      dateText: "1006",
      year: 1006,
      month: null,
      day: null,
      endYear: null,
      displayOrder: 6,
      dateLabel: "1006",
      article: null,
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        timelineId: "sub-1",
        slug: "giai-doan-1",
        offset: 5,
        limit: 10,
        total: 12,
        hasMore: true,
        items: [serverNode],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const sub = makeSubEra(5, 12);
    const onLoadMoreNodes = vi.fn(async (target: SubEra) => {
      const res = await getPublicTimelineNodes(target.slug, {
        offset: target.timeNodes.length,
        limit: 10,
      });
      return toTimeNodes(res.items, target, "Thời kỳ 1");
    });

    render(
      <SubEraSection
        subEra={sub}
        compact={false}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
        onActive={vi.fn()}
        onLoadMoreNodes={onLoadMoreNodes}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Xem thêm/i }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(onLoadMoreNodes).toHaveBeenCalledWith(sub);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api-proxy/public/timelines/giai-doan-1/nodes?offset=5&limit=10",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("nhập từ khóa tìm kiếm gọi searchPublicTimelineNodes trên server sau debounce", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        total: 1,
        offset: 0,
        limit: 24,
        hasMore: false,
        items: [
          {
            id: "s-1",
            title: "Trận Bạch Đằng",
            description: "Năm 938",
            imageUrl: null,
            year: 938,
            endYear: null,
            dateText: "938",
            dateLabel: "938",
            timelineId: "sub-1",
            timelineSlug: "giai-doan-1",
            timelineTitle: "Giai đoạn 1",
            topicId: "era-1",
            topicName: "Thời kỳ 1",
            primaryArticleSlug: "bach-dang-938",
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() =>
      useTimelineServerSearch({
        isActive: true,
        query: "Bạch Đằng",
        rootTopicId: "era-1",
        categoryIds: [],
        tagIds: [],
      }),
    );

    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(350);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain(
      "/api-proxy/public/timelines/nodes/search?",
    );
    expect(result.current.searchResults).toHaveLength(1);
    expect(result.current.searchResults[0].title).toBe("Trận Bạch Đằng");
    expect(typeof searchPublicTimelineNodes).toBe("function");
  });
});
