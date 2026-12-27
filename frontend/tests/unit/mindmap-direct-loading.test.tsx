import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MindmapTemplateType } from '@/features/mindmap/constants/mindmap.constants';
import type { MindmapDetail } from '@/features/mindmap/services/mindmap.service';

const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
  useSearchParams: () => mockSearchParams,
}));

const mockList = vi.fn();
const mockGet = vi.fn();
const mockCreate = vi.fn();
const mockRemove = vi.fn();

vi.mock('@/features/mindmap/services/mindmap.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/mindmap/services/mindmap.service')>();
  return {
    ...actual,
    MindmapApiService: {
      list: (...args: unknown[]) => mockList(...args),
      get: (...args: unknown[]) => mockGet(...args),
      create: (...args: unknown[]) => mockCreate(...args),
      remove: (...args: unknown[]) => mockRemove(...args),
    },
  };
});

vi.mock('@/features/mindmap/components/MindmapCanvas', () => ({
  MindmapCanvas: ({ initialMindmap }: { initialMindmap: MindmapDetail }) => (
    <div data-testid="mindmap-canvas-loaded">{initialMindmap.title}</div>
  ),
}));

import { MindmapsSection } from '@/features/mindmap/components/MindmapsSection';

function buildSampleMindmap(id: string, title: string): MindmapDetail {
  return {
    id,
    title,
    template: MindmapTemplateType.TREE,
    periodLabel: null,
    summary: null,
    updatedAt: '2026-12-28T00:00:00.000Z',
    nodes: [],
    edges: [],
    nodeCount: 0,
    edgeCount: 0,
  } as unknown as MindmapDetail;
}

describe('MindmapsSection direct mindmapId reload skeleton', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockList.mockReset();
    mockGet.mockReset();
    mockCreate.mockReset();
    mockRemove.mockReset();
    mockList.mockResolvedValue([]);
    mockSearchParams = new URLSearchParams('tab=so-do-tu-duy&mindmapId=mm-123');
  });

  it('hiển thị skeleton Studio ngay khi mở thẳng ?mindmapId=... và không chớp trang Thư viện', async () => {
    let resolveDetail!: (value: MindmapDetail) => void;
    mockGet.mockImplementation(
      () =>
        new Promise<MindmapDetail>((resolve) => {
          resolveDetail = resolve;
        }),
    );

    render(<MindmapsSection />);

    expect(screen.getByRole('status')).toHaveTextContent('Đang mở Sơ đồ tư duy...');
    expect(screen.queryByText(/Thư viện sơ đồ của bạn/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tạo sơ đồ tư duy mới/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith('mm-123');
    });

    resolveDetail(buildSampleMindmap('mm-123', 'Khởi nghĩa Lam Sơn'));

    await waitFor(() => {
      expect(screen.getByTestId('mindmap-canvas-loaded')).toHaveTextContent('Khởi nghĩa Lam Sơn');
    });
  });

  it('thoát skeleton và hiện thông báo lỗi khi tải sơ đồ theo mindmapId thất bại', async () => {
    mockGet.mockRejectedValue(new Error('Không tìm thấy sơ đồ'));

    render(<MindmapsSection />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(screen.queryByText('Đang mở Sơ đồ tư duy...')).not.toBeInTheDocument();
  });
});
