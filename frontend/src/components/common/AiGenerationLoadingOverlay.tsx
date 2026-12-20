'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react';

export interface AiGenerationLoadingOverlayProps {
  readonly open: boolean;
  readonly title: string;
  readonly subtitle?: string;
  readonly badgeLabel?: string;
  readonly steps?: readonly string[];
  readonly hint?: string;
}

const DEFAULT_STEPS: readonly string[] = [
  'Tiếp nhận yêu cầu & phân tích nguồn sử liệu',
  'Tổng hợp sự kiện, mốc thời gian và ý chính',
  'Cấu trúc nội dung học tập chuẩn HISGO',
  'Kiểm tra độ chính xác & hoàn thiện kết quả',
];

const STEP_ROTATE_INTERVAL_MS = 2600;

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function AiOrbitalEmblem() {
  return (
    <div className="relative mx-auto flex size-32 items-center justify-center">
      {/* Vòng hào quang nhịp thở ngoài cùng */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.16, 1], opacity: [0.35, 0.7, 0.35] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(184,137,63,0.34)_0%,rgba(122,31,36,0.12)_55%,transparent_75%)]"
      />

      {/* Vòng quỹ đạo nét đứt xoay chậm */}
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-2 rounded-full border-2 border-dashed border-[#B8893F]/65"
      >
        <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-[#B8893F] shadow-[0_0_12px_rgba(184,137,63,0.9)]" />
        <span className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-[#7A1F24]" />
      </motion.div>

      {/* Vòng cung xoay ngược chiều */}
      <motion.div
        aria-hidden="true"
        animate={{ rotate: -360 }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-5 rounded-full border-[3px] border-transparent border-t-[#7A1F24] border-r-[#D4AE67]"
      />

      {/* Huy hiệu trung tâm */}
      <motion.div
        animate={{ y: [0, -4, 0], scale: [1, 1.04, 1] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="relative grid size-16 place-items-center rounded-2xl border border-[#F3DEAB]/70 bg-gradient-to-br from-[#7A1F24] via-[#8F252B] to-[#5E161A] text-[#FAF5E6] shadow-[0_12px_28px_rgba(122,31,36,0.38)]"
      >
        <Sparkles size={30} className="text-[#F3DEAB]" />
      </motion.div>
    </div>
  );
}

function AiGenerationLoadingCard({
  title,
  subtitle,
  badgeLabel,
  steps,
  hint,
}: Omit<AiGenerationLoadingOverlayProps, 'open'>) {
  const activeSteps = steps && steps.length > 0 ? steps : DEFAULT_STEPS;
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const stepTimer = window.setInterval(() => {
      setActiveStepIndex((prev) =>
        prev < activeSteps.length - 1 ? prev + 1 : prev,
      );
    }, STEP_ROTATE_INTERVAL_MS);

    const clockTimer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(clockTimer);
    };
  }, [activeSteps.length]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      aria-busy="true"
      aria-label={title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1C120C]/60 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border-2 border-[#D4AE67]/80 bg-[#FFFCF5] px-6 py-8 text-center shadow-[0_28px_80px_rgba(20,10,5,0.45)] sm:px-9 sm:py-10"
      >
        {/* Dải sáng trang trí phía trên */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#7A1F24] via-[#D4AE67] to-[#7A1F24]"
        />

        {/* Badge trạng thái + bộ đếm thời gian */}
        <div className="mb-5 flex items-center justify-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D4AE67]/70 bg-[#FAF5E6] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#7A1F24] uppercase">
            <span className="size-2 animate-ping rounded-full bg-[#7A1F24]" />
            {badgeLabel ?? 'HISGO AI STUDIO'}
          </span>
          <span className="rounded-full border border-[#E2D5B8] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#6E5D4C]">
            {formatElapsed(elapsedSeconds)}
          </span>
        </div>

        {/* Hoạt ảnh trung tâm cỡ lớn */}
        <AiOrbitalEmblem />

        {/* Tiêu đề & mô tả */}
        <h3 className="mt-5 font-[family-name:var(--font-heading)] text-xl font-bold leading-snug text-[#7A1F24] sm:text-2xl">
          {title}
        </h3>
        {subtitle && (
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#5C4E3C] sm:text-sm">
            {subtitle}
          </p>
        )}

        {/* Thanh tiến trình chạy mượt */}
        <div className="relative mx-auto mt-5 h-2 w-full max-w-md overflow-hidden rounded-full bg-[#EDE3CC]">
          <motion.div
            aria-hidden="true"
            animate={{ x: ['-100%', '220%'] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#B8893F] via-[#7A1F24] to-[#D4AE67]"
          />
        </div>

        {/* Danh sách các bước AI đang xử lý */}
        <ul className="mx-auto mt-6 max-w-md space-y-2 rounded-2xl border border-[#E7DAC0] bg-[#FAF6EA]/85 p-4 text-left">
          {activeSteps.map((step, index) => {
            const isDone = index < activeStepIndex;
            const isCurrent = index === activeStepIndex;

            return (
              <li
                key={step}
                className={`flex items-center gap-2.5 text-xs transition-opacity duration-300 sm:text-[13px] ${
                  isCurrent
                    ? 'font-bold text-[#2D1A10]'
                    : isDone
                      ? 'font-medium text-emerald-800'
                      : 'text-[#8C7B68] opacity-65'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                ) : isCurrent ? (
                  <Loader2
                    size={15}
                    className="shrink-0 animate-spin text-[#7A1F24]"
                  />
                ) : (
                  <span className="grid size-[15px] shrink-0 place-items-center">
                    <span className="size-1.5 rounded-full bg-[#C8B79B]" />
                  </span>
                )}
                <span>{step}</span>
              </li>
            );
          })}
        </ul>

        <p className="mt-5 text-[11px] font-medium text-[#6E5D4C]">
          {hint ??
            'Nội dung AI đang được khởi tạo tự động (thường mất 5–15 giây). Vui lòng không đóng cửa sổ này.'}
        </p>
      </motion.div>
    </motion.div>
  );
}

/**
 * Lớp phủ hoạt ảnh loading cỡ lớn dùng chung cho toàn bộ tính năng tạo nội dung bằng AI
 * (Flashcards AI, Sơ đồ tư duy AI, Làm giàu thẻ bằng AI...).
 */
export function AiGenerationLoadingOverlay({
  open,
  ...rest
}: AiGenerationLoadingOverlayProps) {
  return (
    <AnimatePresence>
      {open ? <AiGenerationLoadingCard key="ai-loading-card" {...rest} /> : null}
    </AnimatePresence>
  );
}
