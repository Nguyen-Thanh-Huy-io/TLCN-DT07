import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapPinKind } from '@/features/lessons/types/block-builder.types';
import type { CampaignNodeStop, ResolvedAtlasPin } from '@/features/historical-map/utils/historical-map.strategy';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { DrawerFooter } from '@/features/historical-map/components/HistoricalMapDrawerChromeParts';
import { PinDetailBody } from '@/features/historical-map/components/HistoricalMapDetailSections';
import { HistoricalMapCampaignBottomBar } from '@/features/historical-map/components/HistoricalMapBottomBar';

function makePin(index: number): ResolvedAtlasPin {
  return {
    id: `pin-${index}`,
    slug: `pin-${index}`,
    title: `Địa điểm ${index}`,
    summary: `Tóm tắt địa điểm ${index}`,
    lat: 21 + index * 0.01,
    lng: 105 + index * 0.01,
    dateText: `${1285 + index}`,
    pinKind: MapPinKind.BATTLE,
    regionLabel: 'Bắc Bộ',
    timelineSlug: 'kháng-chiến-nguyen-mong',
    timelineTitle: 'Kháng chiến chống Nguyên Mông',
    timelineNodeId: 'stop-1',
    timelineNodeTitle: 'Mốc 1',
    timelineHref: '/dong-thoi-gian/kháng-chiến-nguyen-mong',
    searchHref: '/tim-kiem?q=dia-diem',
    linkedArticles: [],
    previewArticles: [],
    articleHref: null,
    articleSlug: null,
    metadata: null,
  } as unknown as ResolvedAtlasPin;
}

const sampleStops: CampaignNodeStop[] = [
  { id: 'stop-1', title: 'Trận Bạch Đằng', dateLabel: '1288', summary: '', pinCount: 3, territoryCount: 0, hasMapData: true, articles: [] },
  { id: 'stop-2', title: 'Hội nghị Diên Hồng', dateLabel: '1285', summary: '', pinCount: 1, territoryCount: 0, hasMapData: true, articles: [] },
];

describe('historical-map UI cleanup', () => {
  it('DrawerFooter dùng 2 nút icon Điểm trước / Điểm sau và bộ đếm gọn "7 / 23" không kèm "Mốc"', () => {
    const onStep = vi.fn();
    render(
      <DrawerFooter
        pins={[makePin(1)]}
        activePin={makePin(1)}
        stepPinCount={23}
        stepPinIndex={6}
        canStepAcrossCampaign
        revealCount={null}
        onStep={onStep}
      />,
    );

    const prevBtn = screen.getByRole('button', { name: 'Điểm trước' });
    const nextBtn = screen.getByRole('button', { name: 'Điểm sau' });
    expect(prevBtn.textContent?.trim()).toBe('');
    expect(nextBtn.textContent?.trim()).toBe('');
    expect(screen.getByText('7 / 23')).toBeInTheDocument();
    expect(screen.queryByText(/Mốc/i)).not.toBeInTheDocument();

    fireEvent.click(prevBtn);
    fireEvent.click(nextBtn);
    expect(onStep).toHaveBeenNthCalledWith(1, -1);
    expect(onStep).toHaveBeenNthCalledWith(2, 1);
  });

  it('PinDetailBody không còn nút Chia sẻ', () => {
    render(
      <PinDetailBody
        pin={makePin(1)}
        activeTerritories={[]}
        contextTerritories={[]}
        previousTerritory={null}
      />,
    );

    expect(screen.getByRole('link', { name: /Dòng thời gian/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Tư liệu/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chia sẻ/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đã chép/i })).not.toBeInTheDocument();
  });

  it('HistoricalMapCampaignBottomBar hiển thị gọn trạng thái không lặp "Mốc X/Y" và nút dropdown "Các mốc"', () => {
    const { rerender } = render(
      <HistoricalMapCampaignBottomBar
        campaignTitle="Kháng chiến"
        stops={sampleStops}
        selectedNodeId="stop-1"
        isPlaying={false}
        playbackSpeed={1}
        onSelectNode={vi.fn()}
        onTogglePlay={vi.fn()}
        onChangeSpeed={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Danh sách mốc (2)' })).toHaveTextContent('Các mốc');
    expect(screen.getAllByText('1288').length).toBeGreaterThan(0);
    expect(screen.getByText('Trận Bạch Đằng')).toBeInTheDocument();
    expect(screen.queryByText(/Mốc 1\/2/)).not.toBeInTheDocument();

    rerender(
      <HistoricalMapCampaignBottomBar
        campaignTitle="Kháng chiến"
        stops={sampleStops}
        selectedNodeId={null}
        isPlaying={false}
        playbackSpeed={1}
        onSelectNode={vi.fn()}
        onTogglePlay={vi.fn()}
        onChangeSpeed={vi.fn()}
      />,
    );

    expect(screen.getByText('Toàn cảnh')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Danh sách mốc (2)' })).toHaveTextContent('Các mốc');
  });
});
