'use client';

import React, { useRef } from 'react';
import { KeyboardKey } from '@/constants/enums';

const OTP_LENGTH = 6;

interface OtpCodeInputProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** Ô nhập mã OTP 6 ký tự (hỗ trợ tự nhảy ô, Backspace, dán Ctrl+V và phím mũi tên). */
export function OtpCodeInput({
  value,
  onChange,
  disabled = false,
  autoFocus = false,
}: OtpCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const normalized = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, OTP_LENGTH);
  const chars = Array.from({ length: OTP_LENGTH }, (_, i) => normalized[i] ?? '');

  const focusSlot = (index: number) => {
    const clamped = Math.max(0, Math.min(OTP_LENGTH - 1, index));
    inputRefs.current[clamped]?.focus();
  };

  const handleChange = (index: number, raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) {
      const next = chars.slice();
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    const next = chars.slice();
    for (let offset = 0; offset < clean.length && index + offset < OTP_LENGTH; offset += 1) {
      next[index + offset] = clean[offset];
    }
    onChange(next.join(''));
    focusSlot(Math.min(index + clean.length, OTP_LENGTH - 1));
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === KeyboardKey.BACKSPACE) {
      if (chars[index]) {
        const next = chars.slice();
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        const next = chars.slice();
        next[index - 1] = '';
        onChange(next.join(''));
        focusSlot(index - 1);
      }
      event.preventDefault();
      return;
    }
    if (event.key === KeyboardKey.ARROW_LEFT && index > 0) {
      event.preventDefault();
      focusSlot(index - 1);
    } else if (event.key === KeyboardKey.ARROW_RIGHT && index < OTP_LENGTH - 1) {
      event.preventDefault();
      focusSlot(index + 1);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData('text')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, OTP_LENGTH);
    if (!pasted) return;
    onChange(pasted);
    focusSlot(Math.min(pasted.length, OTP_LENGTH - 1));
  };

  return (
    <div
      className="grid grid-cols-6 gap-2 sm:gap-2.5"
      role="group"
      aria-label="Nhập mã OTP 6 ký tự"
    >
      {chars.map((char, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="text"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && index === 0}
          maxLength={OTP_LENGTH}
          disabled={disabled}
          value={char}
          aria-label={`Ký tự OTP thứ ${index + 1}`}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          className="h-12 w-full rounded-xl border-2 border-[#D7C5A1] bg-white text-center font-mono text-lg font-extrabold uppercase text-[#2D1A10] outline-none transition focus:border-[#7A1F24] focus:ring-2 focus:ring-[#7A1F24]/20 disabled:opacity-50"
        />
      ))}
    </div>
  );
}
