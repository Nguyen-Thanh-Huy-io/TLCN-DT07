'use client';

import {
  ArrowUp,
  Globe,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import { useHisgoAiChatWidget } from '../hooks/useHisgoAiChatWidget';
import { AssistantChatMessages } from './HisgoAiChatWidgetParts';

const HEADER_ICON_BTN_CLASS =
  'rounded-lg p-1.5 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer';

export function HisgoAiChatWidget() {
  const {
    expanded, handleReset, handleSend, hasMobileBottomBar, hidden, input,
    messages, open, quickPrompts, scrollRef, sending, setExpanded, setInput,
    setOpen, setUseGoogleSearch, useGoogleSearch,
  } = useHisgoAiChatWidget();

  if (hidden) return null;

  return (
    <div
      className={`fixed right-3 print:hidden sm:right-5 ${
        hasMobileBottomBar ? 'bottom-20 lg:bottom-6' : 'bottom-4 sm:bottom-6'
      } ${open ? 'z-[75]' : 'z-40'}`}
    >
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          data-ai-chat-dialog="true"
          aria-label="Trợ lý Sử học AI HISGO"
          className={`fixed inset-x-3 bottom-[4.5rem] flex max-h-[calc(100dvh-5.5rem)] flex-col overflow-hidden rounded-2xl border border-[#D4AE67]/70 bg-[#FFFCF5] text-stone-900 shadow-[0_18px_54px_rgba(45,26,16,0.28)] transition-all sm:static sm:inset-auto sm:mb-3 ${
            expanded
              ? 'h-[calc(100dvh-5.5rem)] sm:h-[min(740px,calc(100dvh-6.5rem))] sm:w-[580px]'
              : 'h-[min(560px,calc(100dvh-5.5rem))] sm:h-[min(600px,calc(100dvh-6.5rem))] sm:w-[440px]'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#D4AE67]/35 bg-gradient-to-r from-[#4E1015] via-[#65171D] to-[#4E1015] px-5 py-3.5 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#C99C48] to-[#B8893F] text-[#3D0A0E] shadow-xs">
                <Sparkles size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="truncate font-[family-name:var(--font-heading)] text-base font-extrabold text-[#FFF6E3]">
                  Sử Gia AI · Trợ lý HISGO
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleReset}
                title="Làm mới đoạn hội thoại"
                className={HEADER_ICON_BTN_CLASS}
              >
                <RotateCcw size={16} />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'Thu nhỏ khung chat' : 'Mở rộng khung chat'}
                className={`hidden sm:inline-flex ${HEADER_ICON_BTN_CLASS}`}
              >
                {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Đóng hộp thoại"
                aria-label="Đóng hộp thoại"
                className={HEADER_ICON_BTN_CLASS}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 space-y-4 overflow-y-auto p-4 text-sm"
          >
            <AssistantChatMessages
              messages={messages}
              onNavigate={() => setOpen(false)}
              onRetryWithGoogle={(prompt) => void handleSend(prompt, true)}
            />

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[var(--border,#E2D5B8)] bg-white px-4 py-3 text-sm text-stone-600">
                  <Loader2 size={15} className="animate-spin text-[#7A1F24]" />
                  <span>
                    {useGoogleSearch
                      ? 'Sử Gia AI đang đối chiếu nguồn Google Search…'
                      : 'Sử Gia AI đang tra cứu kho tư liệu HISGO…'}
                  </span>
                </div>
              </div>
            )}

            {messages.length <= 2 && !sending && (
              <div className="space-y-2 pt-1.5">
                <span className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                  Gợi ý hỏi nhanh
                </span>
                <div className="flex flex-wrap gap-2">
                  {quickPrompts.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void handleSend(item.prompt)}
                      className="rounded-xl border border-[var(--border,#E2D5B8)] bg-white px-3.5 py-2 text-left text-xs font-semibold text-stone-700 transition hover:border-[var(--gold,#B8893F)] hover:bg-[var(--bg-page,#F5EEDC)]/60 hover:text-[#7A1F24] cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="space-y-2 border-t border-[var(--border,#E2D5B8)] bg-white p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-pressed={useGoogleSearch}
                onClick={() => setUseGoogleSearch((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  useGoogleSearch
                    ? 'border-sky-600 bg-sky-600 text-white shadow-2xs'
                    : 'border-stone-300 bg-stone-100 text-stone-700 hover:border-stone-400'
                }`}
              >
                <Globe size={12} />
                <span>Google</span>
                <span
                  className={`rounded px-1 py-0.2 text-[9.5px] font-extrabold uppercase ${
                    useGoogleSearch
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  {useGoogleSearch ? 'ON' : 'OFF'}
                </span>
              </button>
              <span className="truncate text-[11px] text-stone-500">
                {useGoogleSearch
                  ? 'Tra cứu mở rộng kèm link nguồn web'
                  : 'Chỉ dùng tư liệu kiểm chứng HISGO'}
              </span>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border,#E2D5B8)] bg-[#FFFCF5] px-3.5 py-2.5 focus-within:border-[var(--gold,#B8893F)]">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === KeyboardKey.ESCAPE) setOpen(false);
                }}
                maxLength={1500}
                placeholder={
                  useGoogleSearch
                    ? 'Tra cứu lịch sử mở rộng qua Google Search…'
                    : 'Hỏi trong kho tư liệu lịch sử HISGO…'
                }
                className="min-w-0 flex-1 bg-transparent text-sm text-stone-800 placeholder:text-stone-400 outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Gửi tin nhắn"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-r from-[#7A1F24] to-[#B8893F] text-white shadow-2xs transition hover:brightness-110 disabled:opacity-35 cursor-pointer"
              >
                <ArrowUp size={16} />
              </button>
            </div>
            <p className="text-center text-[10.5px] leading-snug text-stone-500">
              {useGoogleSearch
                ? 'Câu trả lời do Sử Gia AI tổng hợp từ Google Search. AI có thể sai sót — hãy đối chiếu qua các liên kết nguồn.'
                : 'Câu trả lời do Sử Gia AI tổng hợp từ bài viết HISGO. AI có thể sai sót — hãy đối chiếu qua các bài viết đính kèm.'}
            </p>
          </form>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Đóng Trợ lý AI' : 'Mở Trợ lý Sử học AI HISGO'}
          title="Trợ lý Sử học AI HISGO"
          className="group relative grid size-12 place-items-center rounded-full border-2 border-[#D4AE67] bg-gradient-to-br from-[#7A1F24] via-[#91252B] to-[#5E1519] text-[#FFF6E3] shadow-[0_8px_28px_rgba(122,31,36,0.42)] transition-all duration-200 hover:scale-105 hover:brightness-110 cursor-pointer"
        >
          {open ? (
            <X size={20} />
          ) : (
            <>
              <MessageCircle size={21} className="text-[#FFF6E3]" />
              <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-[#D4AE67] text-[#3D0A0E] shadow-xs">
                <Sparkles size={10} />
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
