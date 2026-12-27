'use client';

import { useState, type CSSProperties } from 'react';
import { getInitials } from '@/utils/common';

export interface UserAvatarProps {
  src?: string | null;
  name: string;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
  fallbackStyle?: CSSProperties;
}

/**
 * Hiển thị ảnh đại diện bo tròn kèm fallback chữ cái đầu khi `src` rỗng hoặc lỗi tải.
 * Dùng thẻ `<img>` thuần để hỗ trợ trực tiếp cả SVG cục bộ (`/avatars/avt-XX.svg`) mà không cần cấu hình SVG optimizer.
 */
export function UserAvatar({
  src,
  name,
  alt,
  className = 'h-10 w-10 text-xs font-semibold',
  fallbackClassName = '',
  fallbackStyle,
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedSrc = src?.trim() || '';
  const showImage = Boolean(trimmedSrc) && failedSrc !== trimmedSrc;

  if (showImage) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={trimmedSrc}
        alt={alt ?? name}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(trimmedSrc)}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      style={fallbackStyle}
      aria-hidden={alt === ''}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${className} ${fallbackClassName}`.trim()}
    >
      {getInitials(name)}
    </span>
  );
}
