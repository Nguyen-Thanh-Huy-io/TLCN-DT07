import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapTilePreset } from '@/features/lessons/types/block-builder.types';

vi.mock('@/features/lessons/hooks/useAntiqueLeafletCanvas', () => ({
  useAntiqueLeafletCanvas: () => ({
    hostRef: { current: null },
    offscreenIndicators: [],
    handleOffscreenClick: vi.fn(),
  }),
}));

import AntiqueLeafletCanvas from '@/features/lessons/components/islands/AntiqueLeafletCanvas';

describe('AntiqueLeafletCanvas stacking context', () => {
  it('wraps leaflet host with isolate and z-0 so map panes stay behind modals', () => {
    render(
      <AntiqueLeafletCanvas
        centerLat={21.0285}
        centerLng={105.8542}
        zoom={6}
        tilePreset={MapTilePreset.ANTIQUE_TERRAIN}
        pins={[]}
        activePinId={null}
        showRoute={false}
      />,
    );

    const canvasWrapper = screen.getByTestId('antique-leaflet-canvas');
    expect(canvasWrapper.className).toContain('isolate');
    expect(canvasWrapper.className).toContain('z-0');
    expect(canvasWrapper.className).toContain('relative');
  });
});
