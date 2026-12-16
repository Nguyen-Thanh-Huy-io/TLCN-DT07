'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export enum LoadingButtonVariant {
  PRIMARY = 'PRIMARY',
  SECONDARY = 'SECONDARY',
  DANGER = 'DANGER',
  GHOST = 'GHOST',
  CUSTOM = 'CUSTOM',
}

const VARIANT_CLASS_MAP: Record<LoadingButtonVariant, string> = {
  [LoadingButtonVariant.PRIMARY]: 'primary-button',
  [LoadingButtonVariant.SECONDARY]: 'secondary-button',
  [LoadingButtonVariant.DANGER]: 'danger-button',
  [LoadingButtonVariant.GHOST]:
    'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer',
  [LoadingButtonVariant.CUSTOM]: '',
};

export interface LoadingButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly loading?: boolean;
  readonly loadingText?: React.ReactNode;
  readonly icon?: React.ReactNode;
  readonly variant?: LoadingButtonVariant;
  readonly spinnerSize?: number;
}

/**
 * Nút bấm chuẩn HISGO hỗ trợ trạng thái đang xử lý (`Loader2` + `disabled` + `aria-busy`).
 */
export function LoadingButton({
  loading = false,
  loadingText,
  icon,
  variant = LoadingButtonVariant.CUSTOM,
  spinnerSize = 15,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: LoadingButtonProps) {
  const variantClass = VARIANT_CLASS_MAP[variant];
  const mergedClassName = [variantClass, className].filter(Boolean).join(' ');

  return (
    <button
      type={type}
      disabled={Boolean(loading || disabled)}
      aria-busy={Boolean(loading)}
      className={mergedClassName}
      {...rest}
    >
      {loading ? (
        <Loader2
          size={spinnerSize}
          className="animate-spin shrink-0"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      <span>{loading && loadingText !== undefined ? loadingText : children}</span>
    </button>
  );
}
