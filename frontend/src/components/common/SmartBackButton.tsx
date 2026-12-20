'use client';

import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useSmartBack } from '@/hooks/useSmartBack';

interface SmartBackButtonProps {
  readonly fallbackHref: string;
  readonly label?: string;
  readonly className?: string;
  readonly explicitReturnTo?: string | null;
}

/**
 * Nút Quay lại dùng chung cho các trang chi tiết/soạn thảo; bảo toàn ngữ cảnh trước đó qua `returnTo` hoặc history nội bộ.
 */
export function SmartBackButton({
  fallbackHref,
  label = 'Quay lại',
  className = 'inline-flex items-center gap-1.5 text-sm font-semibold text-[#5C4E3C] hover:text-[#7A1F24] transition-colors cursor-pointer',
  explicitReturnTo,
}: SmartBackButtonProps) {
  const goBack = useSmartBack(fallbackHref, explicitReturnTo);

  return (
    <button type="button" onClick={goBack} className={className}>
      <ArrowLeft size={15} />
      <span>{label}</span>
    </button>
  );
}
