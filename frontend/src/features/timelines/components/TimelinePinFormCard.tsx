'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import {
  ArticleApiService,
  type ArticleItem,
} from '@/services/entities/article.service';
import {
  TIMELINE_MAP_PIN_PRECISION,
  TimelineMapPinKind,
  type TimelineMapPinPrecision,
} from '@/services/entities/topic.service';
import { KeyboardKey } from '@/constants/enums';
import { formatCoordinatesLabel } from '@/features/lessons/utils/antique-map.strategy';
import {
  MapOptionPopover,
  type MapOptionItem,
} from '@/features/historical-map/components/MapOptionPopover';

export const PIN_KIND_EMOJI: Readonly<Record<TimelineMapPinKind, string>> = {
  [TimelineMapPinKind.LANDMARK]: '🚩',
  [TimelineMapPinKind.BATTLE]: '⚔️',
  [TimelineMapPinKind.CAPITAL]: '⭐',
  [TimelineMapPinKind.HERITAGE]: '🏛️',
  [TimelineMapPinKind.PROVINCE]: '📍',
};

export const MAX_PIN_EMOJI_LENGTH = 16;

const HISTORICAL_EMOJI_PRESETS: readonly string[] = [
  '🚩', '⚔️', '⭐', '🏛️', '📍', '🏰',
  '🏯', '🛡️', '👑', '📜', '🗿', '⛩️',
  '⚓', '⛵', '🧭', '🗺️', '🔥', '🕊️',
  '🎓', '🏺', '⛰️', '🌊', '🌉', '🎯',
];

export function resolvePinDisplayEmoji(
  emoji: string | null | undefined,
  pinKind: TimelineMapPinKind,
): string {
  const trimmed = emoji?.trim();
  return trimmed || PIN_KIND_EMOJI[pinKind];
}

export const PIN_PRECISION_LABELS: Readonly<Record<TimelineMapPinPrecision, string>> = {
  [TIMELINE_MAP_PIN_PRECISION.EXACT]: 'Chính xác',
  [TIMELINE_MAP_PIN_PRECISION.APPROXIMATE]: 'Đại diện',
};

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] text-slate-800 placeholder:text-slate-400 focus:border-[#7A1F24] focus:outline-none';

const LABEL_CLASS = 'mb-1 block text-xs font-semibold text-slate-700';

const UNLINKED_NODE_VALUE = '';
const MAX_CUSTOM_LABEL_LENGTH = 120;
export const MAX_LINKED_ARTICLES = 5;

export interface PinLinkedArticle {
  id: string;
  title: string;
}

export interface PinFormState {
  title: string;
  summary: string;
  latitude: string;
  longitude: string;
  pinKind: TimelineMapPinKind;
  emoji: string;
  roleLabel: string;
  timeLabel: string;
  timelineNodeId: string | null;
  articles: PinLinkedArticle[];
  isPublished: boolean;
  coordsConfirmed: boolean;
  sourceText: string;
  sourceUrl: string;
  precision?: TimelineMapPinPrecision;
}

export interface TimelineNodeOption {
  readonly key: string;
  readonly id?: string;
  readonly label: string;
  readonly covered: boolean;
}

type SetPinForm = React.Dispatch<React.SetStateAction<PinFormState>>;

function resolveQualityHintMessage(
  sourceText: string,
  timeLabel: string,
): string | null {
  const missingSource = !sourceText.trim();
  const missingTime = !timeLabel.trim();
  if (missingSource && missingTime) {
    return 'Gợi ý: bổ sung nguồn sử liệu và nhãn thời gian để tăng độ tin cậy học thuật (không chặn lưu).';
  }
  if (missingSource) {
    return 'Gợi ý: bổ sung nguồn sử liệu để tăng độ tin cậy học thuật (không chặn lưu).';
  }
  if (missingTime) {
    return 'Gợi ý: bổ sung nhãn thời gian để mốc lịch sử rõ ràng hơn (không chặn lưu).';
  }
  return null;
}

function formatPinCoords(latitude: string, longitude: string): string {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return formatCoordinatesLabel(lat, lng);
  }
  return `${latitude}, ${longitude}`;
}

function buildNodePopoverItems(
  nodeOptions: readonly TimelineNodeOption[],
  hasLinkedNode: boolean,
): MapOptionItem[] {
  const items: MapOptionItem[] = [];
  if (hasLinkedNode || nodeOptions.length > 0) {
    items.push({
      value: UNLINKED_NODE_VALUE,
      label: 'Không gắn mốc cụ thể',
      subtitle: 'Hiển thị chung trên dòng thời gian',
    });
  }
  for (const opt of nodeOptions) {
    if (!opt.id) continue;
    items.push({
      value: opt.id,
      label: opt.label,
    });
  }
  return items;
}

function PinNodePicker({
  timelineNodeId,
  editingPinId,
  nodeOptions,
  disabled,
  onPickNodeKey,
  onChange,
}: {
  timelineNodeId: string | null;
  editingPinId: string | null;
  nodeOptions: readonly TimelineNodeOption[];
  disabled: boolean;
  onPickNodeKey: (nodeKey: string) => void;
  onChange: SetPinForm;
}) {
  const hasUnsavedNodes = nodeOptions.some((opt) => !opt.id);
  const selectedOption = timelineNodeId
    ? nodeOptions.find((opt) => opt.id === timelineNodeId) ?? null
    : null;
  const popoverItems = buildNodePopoverItems(nodeOptions, Boolean(timelineNodeId));

  const displayLabel = selectedOption
    ? selectedOption.label
    : timelineNodeId
      ? 'Đã gắn mốc'
      : 'Chưa gắn mốc cụ thể';

  const handleSelectNode = (val: string) => {
    if (!val) {
      onChange((p) => ({ ...p, timelineNodeId: null }));
      return;
    }
    const matched = nodeOptions.find((o) => o.id === val);
    if (!matched?.id) return;
    if (!editingPinId) {
      onPickNodeKey(matched.key);
    } else {
      onChange((p) => ({ ...p, timelineNodeId: matched.id ?? null }));
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-start justify-between gap-2 rounded-lg border border-[#B8893F]/45 bg-[#FFFBF2] px-3 py-2">
        <p className="m-0 min-w-0 flex-1 break-words text-[13px] leading-snug text-[#5C191C]">
          <span className="font-semibold">Thuộc mốc:</span>{' '}
          <span className={selectedOption ? 'font-medium' : 'text-[#6F5744]'}>
            {displayLabel}
          </span>
        </p>
        {!disabled && popoverItems.length > 0 && (
          <MapOptionPopover
            items={popoverItems}
            selectedValue={timelineNodeId ?? UNLINKED_NODE_VALUE}
            onSelect={handleSelectNode}
            align="right"
            panelClassName="w-[320px] max-w-[calc(100vw-3rem)]"
            emptyLabel="Không tìm thấy mốc phù hợp"
            searchPlaceholder="Tìm mốc thời gian..."
            ariaLabel="Đổi mốc liên kết"
            trigger={
              <span className="inline-flex shrink-0 cursor-pointer items-center rounded-md border border-[#B8893F]/50 bg-white px-2.5 py-1 text-xs font-semibold text-[#5C191C] transition hover:border-[#7A1F24] hover:bg-[#FBECEB]">
                Đổi
              </span>
            }
          />
        )}
      </div>
      {hasUnsavedNodes && (
        <p className="m-0 text-[11px] text-amber-800">
          Một số mốc mới chưa lưu nên chưa thể gắn địa điểm. Hãy lưu dòng thời gian trước.
        </p>
      )}
    </div>
  );
}

function PinLocationStatus({
  coordsConfirmed,
  latitude,
  longitude,
}: {
  coordsConfirmed: boolean;
  latitude: string;
  longitude: string;
}) {
  return (
    <div>
      <span className={LABEL_CLASS}>Vị trí trên bản đồ</span>
      {coordsConfirmed ? (
        <div className="flex items-center justify-between gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
            Đã xác nhận tọa độ
          </span>
          <span className="font-mono text-xs text-emerald-800">
            {formatPinCoords(latitude, longitude)}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-medium text-amber-900">
          <AlertTriangle size={14} className="shrink-0 text-amber-600" />
          <span>Nhấp bản đồ hoặc tìm và chọn địa danh.</span>
        </div>
      )}
    </div>
  );
}

function PinSourceSection({
  form,
  onChange,
}: {
  form: PinFormState;
  onChange: SetPinForm;
}) {
  const qualityHint = resolveQualityHintMessage(
    form.sourceText,
    form.timeLabel,
  );

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="pin-source-text" className={LABEL_CLASS}>
          Nguồn sử liệu
        </label>
        <input
          id="pin-source-text"
          type="text"
          value={form.sourceText}
          onChange={(e) => onChange((p) => ({ ...p, sourceText: e.target.value }))}
          placeholder="VD: Đại Việt Sử Ký Toàn Thư, SGK Lịch sử 12..."
          className={INPUT_CLASS}
        />
      </div>

      {qualityHint && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300/80 bg-amber-50/90 px-2.5 py-2 text-xs text-amber-900">
          <Info size={14} className="mt-0.5 shrink-0 text-amber-600" />
          <span>{qualityHint}</span>
        </div>
      )}
    </div>
  );
}

function PinEmojiPicker({
  emoji,
  pinKind,
  disabled,
  onSelectEmoji,
}: {
  emoji: string;
  pinKind: TimelineMapPinKind;
  disabled: boolean;
  onSelectEmoji: (nextEmoji: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeEmoji = resolvePinDisplayEmoji(emoji, pinKind);
  const hasCustomEmoji = Boolean(emoji.trim());

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="space-y-2">
      <span className={LABEL_CLASS}>Biểu tượng</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={`Chọn biểu tượng emoji (hiện tại: ${activeEmoji})`}
          onClick={() => setOpen((prev) => !prev)}
          className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
            open
              ? 'border-[#7A1F24] bg-[#FBECEB]/80 text-[#5C191C] ring-1 ring-[#7A1F24]/25'
              : 'border-slate-300 bg-white text-slate-700 hover:border-[#7A1F24]/60 hover:bg-slate-50'
          }`}
        >
          <span aria-hidden="true" className="text-lg leading-none">
            {activeEmoji}
          </span>
          <span>Chọn emoji</span>
          <ChevronDown
            size={13}
            className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {hasCustomEmoji && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectEmoji('')}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            title="Đặt lại biểu tượng mặc định theo loại địa điểm"
          >
            <RotateCcw size={12} />
            <span>Mặc định</span>
          </button>
        )}
      </div>

      {open && !disabled && (
        <div
          role="dialog"
          aria-label="Bộ chọn emoji biểu tượng"
          className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 shadow-sm"
        >
          <div className="grid grid-cols-6 gap-1.5">
            {HISTORICAL_EMOJI_PRESETS.map((preset) => {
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
                      : 'border-slate-200 bg-white hover:border-[#7A1F24]/50 hover:bg-white'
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
              className={`${INPUT_CLASS} !py-1 text-center text-sm`}
            />
            <button
              type="button"
              onClick={() => {
                onSelectEmoji('');
                setOpen(false);
              }}
              disabled={!hasCustomEmoji}
              className="shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Đặt lại
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PinArticlePicker({
  articles,
  onChange,
}: {
  articles: readonly PinLinkedArticle[];
  onChange: (next: PinLinkedArticle[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ArticleItem[]>([]);
  const [open, setOpen] = useState(false);

  const selectedIds = new Set(articles.map((art) => art.id));
  const availableResults = results.filter((art) => !selectedIds.has(art.id));
  const canAddMore = articles.length < MAX_LINKED_ARTICLES;

  useEffect(() => {
    if (!open || !canAddMore) return;
    const timer = window.setTimeout(async () => {
      try {
        const res = await ArticleApiService.list({
          search: query.trim() || undefined,
          limit: 8,
          sort: 'title',
        });
        setResults(res.items);
      } catch {
        setResults([]);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [open, query, canAddMore]);

  const handleAdd = (art: ArticleItem) => {
    if (!canAddMore || selectedIds.has(art.id)) return;
    onChange([...articles, { id: art.id, title: art.title }]);
    setQuery('');
    setOpen(false);
  };

  const handleRemove = (articleId: string) => {
    onChange(articles.filter((art) => art.id !== articleId));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">Bài viết liên quan</span>
        <span className="text-[11px] font-medium text-slate-500">
          ({articles.length}/{MAX_LINKED_ARTICLES} bài)
        </span>
      </div>

      {articles.length > 0 && (
        <ul className="m-0 list-none space-y-1.5 p-0">
          {articles.map((art) => (
            <li
              key={art.id}
              className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-[13px]"
            >
              <span className="min-w-0 flex-1 whitespace-normal break-words font-medium leading-snug text-slate-800">
                {art.title}
              </span>
              <button
                type="button"
                aria-label={`Gỡ bài viết ${art.title}`}
                onClick={() => handleRemove(art.id)}
                className="mt-0.5 shrink-0 cursor-pointer rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {canAddMore && (
        <div className="relative">
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Tìm và gắn bài viết (tối đa 5)..."
            className={INPUT_CLASS}
          />
          {open && availableResults.length > 0 && (
            <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 list-none overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-md">
              {availableResults.map((art) => (
                <li key={art.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleAdd(art)}
                    className="w-full cursor-pointer whitespace-normal break-words rounded px-2.5 py-1.5 text-left text-xs leading-snug text-slate-800 hover:bg-slate-100"
                  >
                    {art.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function PinAdvancedOptions({
  form,
  onChange,
}: {
  form: PinFormState;
  onChange: SetPinForm;
}) {
  return (
    <details className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
      <summary className="cursor-pointer font-semibold text-slate-700">
        Tùy chọn nâng cao (tọa độ thủ công, link nguồn)
      </summary>
      <div className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="pin-lat-input" className={LABEL_CLASS}>
              Vĩ độ
            </label>
            <input
              id="pin-lat-input"
              type="number"
              step="0.0001"
              value={form.latitude}
              onChange={(e) =>
                onChange((p) => ({ ...p, latitude: e.target.value, coordsConfirmed: true }))
              }
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="pin-lng-input" className={LABEL_CLASS}>
              Kinh độ
            </label>
            <input
              id="pin-lng-input"
              type="number"
              step="0.0001"
              value={form.longitude}
              onChange={(e) =>
                onChange((p) => ({ ...p, longitude: e.target.value, coordsConfirmed: true }))
              }
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="pin-source-url" className={LABEL_CLASS}>
            Link nguồn (https://...)
          </label>
          <input
            id="pin-source-url"
            type="url"
            value={form.sourceUrl}
            onChange={(e) => onChange((p) => ({ ...p, sourceUrl: e.target.value }))}
            placeholder="https://..."
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </details>
  );
}

function PinFormFooter({
  isPublished,
  coordsConfirmed,
  editingPinId,
  saving,
  onTogglePublished,
  onSave,
}: {
  isPublished: boolean;
  coordsConfirmed: boolean;
  editingPinId: string | null;
  saving: boolean;
  onTogglePublished: (next: boolean) => void;
  onSave: (keepOpen?: boolean) => Promise<void>;
}) {
  const disabledHint = 'Nhấp bản đồ hoặc tìm và chọn địa danh để xác nhận tọa độ trước khi lưu';

  return (
    <div className="space-y-2.5 border-t border-slate-100 pt-3">
      <div className="space-y-0.5">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => onTogglePublished(e.target.checked)}
          />
          <span>{isPublished ? 'Hiển thị công khai' : 'Nháp nội bộ'}</span>
        </label>
        <p className="m-0 pl-5 text-[11px] leading-snug text-slate-500">
          {isPublished
            ? 'Hiển thị công khai trên bản đồ phía học khi dòng thời gian được xuất bản.'
            : 'Nháp nội bộ — chỉ thấy trong CMS, chưa hiện phía học kể cả khi dòng thời gian đã xuất bản.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {!editingPinId && (
          <button
            type="button"
            disabled={saving || !coordsConfirmed}
            title={
              coordsConfirmed
                ? 'Lưu địa điểm này và giữ nguyên mốc để thêm địa điểm tiếp theo'
                : disabledHint
            }
            onClick={() => void onSave(true)}
            className="secondary-button !h-8.5 !px-3 !text-xs inline-flex items-center gap-1 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={14} /> Lưu &amp; thêm tiếp
          </button>
        )}
        <button
          type="button"
          disabled={saving || !coordsConfirmed}
          title={coordsConfirmed ? undefined : disabledHint}
          onClick={() => void onSave(false)}
          className="primary-button !h-8.5 !px-3.5 !text-xs inline-flex items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save size={14} /> Lưu địa điểm
        </button>
      </div>
    </div>
  );
}

export function TimelinePinFormCard({
  form,
  onChange,
  editingPinId,
  lockedForEditor,
  saving,
  nodeOptions,
  onPickNodeKey,
  onClose,
  onSave,
}: {
  form: PinFormState;
  onChange: SetPinForm;
  editingPinId: string | null;
  lockedForEditor: boolean;
  saving: boolean;
  nodeOptions: readonly TimelineNodeOption[];
  onPickNodeKey: (nodeKey: string) => void;
  onClose: () => void;
  onSave: (keepOpen?: boolean) => Promise<void>;
}) {
  return (
    <div className="max-h-[576px] w-full min-w-0 max-w-full space-y-3 overflow-x-hidden overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 flex items-center gap-1.5 text-sm font-bold text-slate-800">
          <MapPin size={15} className="text-[#7A1F24]" />
          {lockedForEditor
            ? 'Chi tiết địa điểm (Chỉ xem)'
            : editingPinId
              ? 'Sửa địa điểm'
              : 'Thêm địa điểm'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={15} />
        </button>
      </div>

      {lockedForEditor && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Dòng thời gian &amp; Bản đồ do Người duyệt (Admin) quản lý. Bạn đang ở chế độ chỉ xem.
        </div>
      )}

      <fieldset
        disabled={lockedForEditor || saving}
        className={`min-w-0 space-y-3 border-0 p-0 ${lockedForEditor ? 'opacity-75' : ''}`}
      >

      <PinNodePicker
        timelineNodeId={form.timelineNodeId}
        editingPinId={editingPinId}
        nodeOptions={nodeOptions}
        disabled={lockedForEditor || saving}
        onPickNodeKey={onPickNodeKey}
        onChange={onChange}
      />

      <div>
        <label htmlFor="pin-title-input" className={LABEL_CLASS}>
          Tên địa danh *
        </label>
        <input
          id="pin-title-input"
          type="text"
          value={form.title}
          onChange={(e) => onChange((p) => ({ ...p, title: e.target.value }))}
          placeholder="VD: Quảng trường Ba Đình, Bến Nhà Rồng..."
          className={INPUT_CLASS}
        />
      </div>

      <PinLocationStatus
        coordsConfirmed={form.coordsConfirmed}
        latitude={form.latitude}
        longitude={form.longitude}
      />

      <div className="space-y-3">
        <div>
          <label htmlFor="pin-time-label-input" className={LABEL_CLASS}>
            Nhãn thời gian
          </label>
          <input
            id="pin-time-label-input"
            type="text"
            maxLength={MAX_CUSTOM_LABEL_LENGTH}
            value={form.timeLabel}
            onChange={(e) => onChange((p) => ({ ...p, timeLabel: e.target.value }))}
            placeholder="VD: 20/8/1945, Thế kỷ XI (để trống lấy ngày của mốc)"
            className={INPUT_CLASS}
          />
        </div>

        <PinEmojiPicker
          emoji={form.emoji}
          pinKind={form.pinKind}
          disabled={lockedForEditor || saving}
          onSelectEmoji={(nextEmoji) => onChange((p) => ({ ...p, emoji: nextEmoji }))}
        />

        <div>
          <label htmlFor="pin-role-label-input" className={LABEL_CLASS}>
            Nhãn vai trò
          </label>
          <input
            id="pin-role-label-input"
            type="text"
            maxLength={MAX_CUSTOM_LABEL_LENGTH}
            value={form.roleLabel}
            onChange={(e) => onChange((p) => ({ ...p, roleLabel: e.target.value }))}
            placeholder="VD: Kinh đô Thăng Long, Tỉnh lỵ, Cổ đô (để trống nếu không cần)"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="pin-summary-input" className={LABEL_CLASS}>
          Mô tả ngắn
        </label>
        <textarea
          id="pin-summary-input"
          rows={2}
          value={form.summary}
          onChange={(e) => onChange((p) => ({ ...p, summary: e.target.value }))}
          placeholder="Bối cảnh hoặc diễn biến nổi bật tại địa điểm này..."
          className={INPUT_CLASS}
        />
      </div>

      <PinSourceSection form={form} onChange={onChange} />

      <PinArticlePicker
        articles={form.articles}
        onChange={(next) => onChange((p) => ({ ...p, articles: next }))}
      />

      <PinAdvancedOptions form={form} onChange={onChange} />

      <PinFormFooter
        isPublished={form.isPublished}
        coordsConfirmed={form.coordsConfirmed}
        editingPinId={editingPinId}
        saving={saving}
        onTogglePublished={(next) => onChange((p) => ({ ...p, isPublished: next }))}
        onSave={onSave}
      />
      </fieldset>
    </div>
  );
}
