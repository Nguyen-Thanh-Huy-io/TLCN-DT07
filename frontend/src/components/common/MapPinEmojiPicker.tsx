'use client';

import React, { useState } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';

export const MAX_PIN_EMOJI_LENGTH = 16;

export const HISTORICAL_PIN_EMOJI_PRESETS: readonly string[] = [
  '🚩', '⚔️', '⭐', '🏛️', '📍', '🏰',
  '🏯', '🛡️', '👑', '📜', '🗿', '⛩️',
  '⚓', '⛵', '🧭', '🗺️', '🔥', '🕊️',
  '🎓', '🏺', '⛰️', '🌊', '🌉', '🎯',
];

export interface MapPinEmojiPickerProps {
  emoji: string;
  fallbackEmoji: string;
  disabled?: boolean;
  label?: string;
  compact?: boolean;
  onSelectEmoji: (nextEmoji: string) => void;
}

export function MapPinEmojiPicker({
  emoji,
  fallbackEmoji,
  disabled = false,
  label,
  compact = false,
  onSelectEmoji,
}: MapPinEmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const trimmed = emoji.trim();
  const hasCustomEmoji = Boolean(trimmed);
  const activeEmoji = trimmed || fallbackEmoji;
  const heightCls = compact ? 'h-8' : 'h-9';

  return (
    <div
      className="relative space-y-1.5"
      onKeyDown={(e) => {
        if (e.key === KeyboardKey.ESCAPE && open) setOpen(false);
      }}
    >
      {label && (
        <span className="block text-xs font-semibold text-slate-700">{label}</span>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          aria-expanded={open && !disabled}
          aria-haspopup="dialog"
          aria-label={`Chọn biểu tượng emoji (hiện tại: ${activeEmoji})`}
          onClick={() => {
            if (!disabled) setOpen((prev) => !prev);
          }}
          className={`inline-flex ${heightCls} cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
            open && !disabled
              ? 'border-[#7A1F24] bg-[#FBECEB]/80 text-[#5C191C] ring-1 ring-[#7A1F24]/25'
              : 'border-slate-300 bg-white text-slate-700 hover:border-[#7A1F24]/60 hover:bg-slate-50'
          }`}
        >
          <span aria-hidden="true" className={compact ? 'text-base leading-none' : 'text-lg leading-none'}>
            {activeEmoji}
          </span>
          <span>Chọn emoji</span>
          <ChevronDown
            size={13}
            className={`text-slate-400 transition-transform ${open && !disabled ? 'rotate-180' : ''}`}
          />
        </button>

        {hasCustomEmoji && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectEmoji('')}
            title="Đặt lại biểu tượng mặc định"
            className={`inline-flex ${heightCls} cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <RotateCcw size={12} />
            <span>Mặc định</span>
          </button>
        )}
      </div>

      {open && !disabled && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-20"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Bộ chọn emoji biểu tượng"
            className="relative z-30 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/95 p-2.5 shadow-sm"
          >
            <div className="grid grid-cols-6 gap-1.5">
              {HISTORICAL_PIN_EMOJI_PRESETS.map((preset) => {
                const isSelected = activeEmoji === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-label={`Chọn emoji ${preset}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onSelectEmoji(preset);
                      setOpen(false);
                    }}
                    className={`flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border text-base transition ${
                      isSelected
                        ? 'border-[#7A1F24] bg-[#FBECEB] ring-1 ring-[#7A1F24]/30'
                        : 'border-slate-200 bg-white hover:border-[#7A1F24]/50'
                    }`}
                  >
                    <span aria-hidden="true">{preset}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={MAX_PIN_EMOJI_LENGTH}
                value={emoji}
                onChange={(e) => onSelectEmoji(e.target.value)}
                placeholder="Gõ hoặc dán emoji bất kỳ..."
                aria-label="Tự nhập hoặc dán emoji"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-center text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#7A1F24] focus:outline-none"
              />
              <button
                type="button"
                disabled={!hasCustomEmoji}
                onClick={() => {
                  onSelectEmoji('');
                  setOpen(false);
                }}
                className="shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Đặt lại
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
