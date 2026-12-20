import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Save } from 'lucide-react';
import {
  LoadingButton,
  LoadingButtonVariant,
} from '@/components/common/LoadingButton';
import {
  getCurrentRelativeUrl,
  readCurrentSearchParams,
  readPositiveIntParam,
  replaceCurrentUrlParams,
} from '@/utils/navigation-state.util';

describe('LoadingButton', () => {
  it('hiển thị icon, children, aria-busy="false" và cho phép click khi bình thường', () => {
    const handleClick = vi.fn();
    render(
      <LoadingButton
        variant={LoadingButtonVariant.PRIMARY}
        icon={<Save data-testid="save-icon" size={14} />}
        onClick={handleClick}
      >
        Lưu bài viết
      </LoadingButton>,
    );

    const btn = screen.getByRole('button', { name: 'Lưu bài viết' });
    expect(btn).toBeEnabled();
    expect(btn).toHaveAttribute('aria-busy', 'false');
    expect(btn).toHaveClass('primary-button');
    expect(screen.getByTestId('save-icon')).toBeInTheDocument();

    fireEvent.click(btn);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('hiện spinner animate-spin, disabled, aria-busy="true", loadingText và chặn click khi loading', () => {
    const handleClick = vi.fn();
    render(
      <LoadingButton
        loading
        loadingText="Đang lưu..."
        icon={<Save data-testid="save-icon" size={14} />}
        onClick={handleClick}
      >
        Lưu bài viết
      </LoadingButton>,
    );

    const btn = screen.getByRole('button', { name: 'Đang lưu...' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByTestId('save-icon')).toBeNull();
    expect(btn.querySelector('.animate-spin')).not.toBeNull();

    fireEvent.click(btn);
    expect(handleClick).not.toHaveBeenCalled();
  });
});

describe('navigation-state.util CMS URL helpers', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/quizzes?tab=questions');
  });

  it('replaceCurrentUrlParams bảo toàn param không liên quan, bỏ qua giá trị mặc định và cập nhật query lọc', () => {
    replaceCurrentUrlParams(
      {
        q: 'Nhà Trần',
        status: 'ACTIVE',
        scope: 'ALL',
        page: 3,
      },
      {
        status: 'ALL',
        scope: 'ALL',
        page: 1,
      },
    );

    const params = readCurrentSearchParams();
    expect(params.get('tab')).toBe('questions');
    expect(params.get('q')).toBe('Nhà Trần');
    expect(params.get('status')).toBe('ACTIVE');
    expect(params.has('scope')).toBe(false);
    expect(readPositiveIntParam(params, 'page', 1)).toBe(3);
    expect(getCurrentRelativeUrl()).toContain('tab=questions');
    expect(getCurrentRelativeUrl()).toContain('page=3');

    // Khi reset về mặc định/rỗng thì xóa param lọc nhưng vẫn giữ ?tab=questions
    replaceCurrentUrlParams(
      { q: '', status: 'ALL', page: 1 },
      { status: 'ALL', page: 1 },
    );
    expect(getCurrentRelativeUrl()).toBe('/quizzes?tab=questions');
  });

  it('readPositiveIntParam trả về fallback với giá trị âm, 0 hoặc không phải số', () => {
    window.history.replaceState(null, '', '/articles?page=-5&other=abc');
    const params = readCurrentSearchParams();
    expect(readPositiveIntParam(params, 'page', 1)).toBe(1);
    expect(readPositiveIntParam(params, 'other', 2)).toBe(2);
    expect(readPositiveIntParam(params, 'missing', 1)).toBe(1);
  });
});
