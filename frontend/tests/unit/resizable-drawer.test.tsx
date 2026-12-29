import React, { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  DrawerResizeEdge,
  DrawerResizeHandle,
  useResizableDrawer,
} from '@/components/common/ResizableDrawerHandle';

function ResizableHarness({
  edge,
  storageKey,
  initialWidth = 440,
  minWidth = 320,
  maxWidth = 900,
}: {
  edge: DrawerResizeEdge;
  storageKey: string;
  initialWidth?: number;
  minWidth?: number;
  maxWidth?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const resize = useResizableDrawer({
    containerRef: ref,
    edge,
    storageKey,
    minWidth,
    maxWidth,
    maxViewportRatio: 1,
  });

  return (
    <aside
      ref={ref}
      style={resize.widthStyle}
      data-testid="drawer"
      data-width={resize.customWidth ?? initialWidth}
      data-css-var={resize.widthStyle?.['--drawer-w'] ?? ''}
    >
      <DrawerResizeHandle
        edge={edge}
        isResizing={resize.isResizing}
        onPointerDown={resize.startResize}
        onDoubleClick={resize.resetWidth}
        onNudge={resize.nudgeWidth}
      />
    </aside>
  );
}

function mockDrawerWidth(element: HTMLElement, width: number): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      width,
      height: 600,
      top: 0,
      left: 0,
      right: width,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }),
  });
}

function dispatchPointer(
  target: Element | Window,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  clientX: number,
): void {
  fireEvent(
    target,
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX,
    }),
  );
}

describe('ResizableDrawerHandle & useResizableDrawer', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1440,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('kéo mép RIGHT sang phải tăng độ rộng, kẹp giới hạn và lưu localStorage', () => {
    render(
      <ResizableHarness
        edge={DrawerResizeEdge.RIGHT}
        storageKey="test:drawer:right"
        minWidth={320}
        maxWidth={700}
      />,
    );

    const drawer = screen.getByTestId('drawer');
    const handle = screen.getByRole('separator', {
      name: /Kéo để thay đổi độ rộng ngăn đọc/i,
    });
    mockDrawerWidth(drawer, 440);

    dispatchPointer(handle, 'pointerdown', 440);
    dispatchPointer(window, 'pointermove', 600);
    expect(drawer).toHaveAttribute('data-css-var', '600px');

    dispatchPointer(window, 'pointermove', 1200);
    expect(drawer).toHaveAttribute('data-css-var', '700px');

    dispatchPointer(window, 'pointerup', 1200);
    expect(window.localStorage.getItem('test:drawer:right')).toBe('700');

    mockDrawerWidth(drawer, 700);
    dispatchPointer(handle, 'pointerdown', 700);
    dispatchPointer(window, 'pointermove', 100);
    dispatchPointer(window, 'pointerup', 100);
    expect(drawer).toHaveAttribute('data-css-var', '320px');
    expect(window.localStorage.getItem('test:drawer:right')).toBe('320');
  });

  it('kéo mép LEFT sang trái tăng độ rộng đúng hướng ngược lại', () => {
    render(
      <ResizableHarness
        edge={DrawerResizeEdge.LEFT}
        storageKey="test:drawer:left"
        minWidth={340}
        maxWidth={900}
      />,
    );

    const drawer = screen.getByTestId('drawer');
    const handle = screen.getByRole('separator', {
      name: /Kéo để thay đổi độ rộng ngăn đọc/i,
    });
    mockDrawerWidth(drawer, 400);

    dispatchPointer(handle, 'pointerdown', 1040);
    dispatchPointer(window, 'pointermove', 880);
    dispatchPointer(window, 'pointerup', 880);

    expect(drawer).toHaveAttribute('data-css-var', '560px');
    expect(window.localStorage.getItem('test:drawer:left')).toBe('560');
  });

  it('nhấp đúp đặt lại về mặc định và xóa localStorage', async () => {
    window.localStorage.setItem('test:drawer:reset', '620');
    render(
      <ResizableHarness
        edge={DrawerResizeEdge.RIGHT}
        storageKey="test:drawer:reset"
      />,
    );

    const drawer = screen.getByTestId('drawer');
    const handle = screen.getByRole('separator', {
      name: /Kéo để thay đổi độ rộng ngăn đọc/i,
    });

    await waitFor(() => {
      expect(drawer).toHaveAttribute('data-css-var', '620px');
    });

    fireEvent.doubleClick(handle);
    expect(drawer).toHaveAttribute('data-css-var', '');
    expect(window.localStorage.getItem('test:drawer:reset')).toBeNull();
  });

  it('hỗ trợ phím mũi tên ArrowRight / ArrowLeft để chỉnh độ rộng', () => {
    render(
      <ResizableHarness
        edge={DrawerResizeEdge.RIGHT}
        storageKey="test:drawer:keys"
      />,
    );

    const drawer = screen.getByTestId('drawer');
    const handle = screen.getByRole('separator', {
      name: /Kéo để thay đổi độ rộng ngăn đọc/i,
    });
    mockDrawerWidth(drawer, 440);

    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(drawer).toHaveAttribute('data-css-var', '464px');

    mockDrawerWidth(drawer, 464);
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(drawer).toHaveAttribute('data-css-var', '440px');
    expect(window.localStorage.getItem('test:drawer:keys')).toBe('440');
  });
});
