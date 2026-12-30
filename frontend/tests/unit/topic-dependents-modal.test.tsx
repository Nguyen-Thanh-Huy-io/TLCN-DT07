import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TopicDependentsModal } from '@/features/topics/components/TopicDependentsModal';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { STATUS_LABEL_MAP } from '@/constants/ui-theme';
import {
  TOPIC_DEPENDENT_ACTION,
  type TopicDependentsResponse,
} from '@/services/entities/topic.service';

const MOCK_DEPENDENTS: TopicDependentsResponse = {
  topicId: 'topic-root',
  topicName: 'Thời kỳ Bắc thuộc',
  publishedOnly: false,
  total: 3,
  children: [{ id: 't-child-1', title: 'Khởi nghĩa Hai Bà Trưng', status: ContentStatus.PUBLISHED }],
  lessons: [{ id: 'l-1', title: 'Bài học mở đầu', status: ContentStatus.DRAFT }],
  timelines: [],
  articles: [{ id: 'a-1', title: 'Nhân vật Trưng Trắc', status: ContentStatus.PENDING_REVIEW }],
};

describe('TopicDependentsModal', () => {
  it('chỉ render nhóm có dữ liệu, đúng link APP_ROUTES mở tab mới và badge trạng thái', () => {
    const onClose = vi.fn();
    const onRetry = vi.fn();

    render(
      <TopicDependentsModal
        isOpen
        action={TOPIC_DEPENDENT_ACTION.DELETE}
        topicName="Thời kỳ Bắc thuộc"
        dependents={MOCK_DEPENDENTS}
        loading={false}
        error={null}
        onClose={onClose}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Không thể xóa chủ đề' })).toBeInTheDocument();
    expect(screen.getByText('Chủ đề con')).toBeInTheDocument();
    expect(screen.getByText('Bài học')).toBeInTheDocument();
    expect(screen.getByText('Bài viết')).toBeInTheDocument();
    expect(screen.queryByText('Dòng thời gian')).not.toBeInTheDocument();

    expect(screen.getByText(STATUS_LABEL_MAP[ContentStatus.PUBLISHED])).toBeInTheDocument();
    expect(screen.getByText(STATUS_LABEL_MAP[ContentStatus.DRAFT])).toBeInTheDocument();
    expect(screen.getByText(STATUS_LABEL_MAP[ContentStatus.PENDING_REVIEW])).toBeInTheDocument();

    const childLink = screen.getByRole('link', { name: 'Mở Khởi nghĩa Hai Bà Trưng ở tab mới' });
    expect(childLink).toHaveAttribute('href', APP_ROUTES.TOPICS.DETAIL('t-child-1'));
    expect(childLink).toHaveAttribute('target', '_blank');
    expect(childLink).toHaveAttribute('rel', 'noopener noreferrer');

    const lessonLink = screen.getByRole('link', { name: 'Mở Bài học mở đầu ở tab mới' });
    expect(lessonLink).toHaveAttribute('href', APP_ROUTES.LESSONS.DETAIL('l-1'));

    const articleLink = screen.getByRole('link', { name: 'Mở Nhân vật Trưng Trắc ở tab mới' });
    expect(articleLink).toHaveAttribute('href', APP_ROUTES.ARTICLES.DETAIL('a-1'));

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hiển thị thông điệp lý do Lưu trữ và trạng thái lỗi / đang tải', () => {
    const { rerender } = render(
      <TopicDependentsModal
        isOpen
        action={TOPIC_DEPENDENT_ACTION.ARCHIVE}
        topicName="Nhà Trần"
        dependents={null}
        loading
        error={null}
        onClose={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Không thể lưu trữ chủ đề' })).toBeInTheDocument();
    expect(screen.getByText('Đang tải danh sách mục phụ thuộc...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeDisabled();

    rerender(
      <TopicDependentsModal
        isOpen
        action={TOPIC_DEPENDENT_ACTION.ARCHIVE}
        topicName="Nhà Trần"
        dependents={null}
        loading={false}
        error="Lỗi kết nối máy chủ."
        onClose={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi kết nối máy chủ.');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeEnabled();
  });

  it('không render gì khi isOpen là false', () => {
    render(
      <TopicDependentsModal
        isOpen={false}
        action={TOPIC_DEPENDENT_ACTION.DELETE}
        topicName="Nhà Lý"
        dependents={MOCK_DEPENDENTS}
        loading={false}
        error={null}
        onClose={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
