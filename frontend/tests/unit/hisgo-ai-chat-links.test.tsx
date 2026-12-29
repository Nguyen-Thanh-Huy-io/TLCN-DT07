import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import {
  AssistantMessageAttachments,
  renderFormattedText,
} from '@/features/ai-assistant/components/HisgoAiChatWidgetParts';
import { AssistantLinkKind } from '@/features/ai-assistant/constants/ai-assistant.constants';

describe('Sử Gia AI links', () => {
  it('keeps articles, quick actions and inline citations in the current tab', () => {
    render(
      <>
        {renderFormattedText('Nội dung lịch sử', [
          { lineIndex: 0, title: 'Nguồn chính', href: '/bai-viet/nguon' },
        ])}
        <AssistantMessageAttachments
          links={[{ kind: AssistantLinkKind.ARTICLE, title: 'Bài đọc', href: '/bai-viet/lam-son' }]}
          actions={[{ label: 'Mở chương trình học', href: '/chuong-trinh-hoc' }]}
        />
      </>,
    );

    expect(screen.getByRole('link', { name: /Nguồn chính/ })).not.toHaveAttribute('target');
    expect(screen.getByRole('link', { name: /Bài đọc/ })).not.toHaveAttribute('target');
    const action = screen.getByRole('link', { name: 'Mở chương trình học' });
    expect(action).toHaveAttribute('href', '/chuong-trinh-hoc');
    expect(action).not.toHaveAttribute('target');
  });

  it('keeps external sources in a separate tab', () => {
    render(
      <AssistantMessageAttachments
        links={[{ kind: AssistantLinkKind.WIKIPEDIA, title: 'Nguồn tham khảo', href: 'https://example.org/history' }]}
        webSources={[{ title: 'Nguồn web', uri: 'https://example.org/article' }]}
      />,
    );

    for (const name of ['Nguồn tham khảo', 'Nguồn web']) {
      const link = screen.getByRole('link', { name: new RegExp(name) });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});
