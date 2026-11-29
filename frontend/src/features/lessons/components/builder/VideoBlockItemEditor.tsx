'use client';

import React, { useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  Film,
  HelpCircle,
  Link2,
  Loader2,
  Lock,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { QuestionBankPickerModal } from '@/features/quiz/components/QuestionBankPickerModal';
import {
  QuizQuestionType,
  createDefaultQuestion,
  generateQuizId,
  type FillInBlankQuestion,
  type QuizQuestion,
  type SingleChoiceQuestion,
  type TrueFalseQuestion,
} from '../../types/editor.types';
import {
  VideoCheckpointKind,
  VideoSourceKind,
  type LessonQuizQuestion,
  type VideoBlockData,
  type VideoCheckpointItem,
} from '../../types/block-builder.types';
import { normalizeVideoEmbedUrl } from '../../plugins/block-plugin.registry';
import { copyBankQuestion } from '../../utils/lesson-quiz.util';
import {
  formatMediaTimestamp,
  isUploadedVideoBlock,
  parseMediaTimestamp,
  sortVideoCheckpoints,
} from '../../utils/interactive-media.strategy';

const VIDEO_MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

enum CheckpointModeValue {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
  FILL_IN_BLANK = 'FILL_IN_BLANK',
  NOTE = 'NOTE',
}

function resolveCheckpointMode(item: VideoCheckpointItem): CheckpointModeValue {
  if (item.kind === VideoCheckpointKind.NOTE) return CheckpointModeValue.NOTE;
  const qType = item.question?.type;
  if (qType === QuizQuestionType.TRUE_FALSE) return CheckpointModeValue.TRUE_FALSE;
  if (qType === QuizQuestionType.FILL_IN_BLANK) return CheckpointModeValue.FILL_IN_BLANK;
  return CheckpointModeValue.SINGLE_CHOICE;
}

function summarizeCheckpoint(item: VideoCheckpointItem): string {
  if (item.kind === VideoCheckpointKind.NOTE) {
    return item.noteTitle?.trim() || item.noteBody?.trim() || 'Chú giải chưa có nội dung';
  }
  return item.question?.prompt?.trim() || 'Câu hỏi chưa có nội dung';
}

function TimestampInput({
  seconds,
  onChangeSeconds,
  ariaLabel,
}: {
  seconds: number;
  onChangeSeconds: (next: number) => void;
  ariaLabel: string;
}) {
  const [draft, setDraft] = useState(() => formatMediaTimestamp(seconds));

  return (
    <input
      type="text"
      value={draft}
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const parsed = parseMediaTimestamp(draft);
        if (parsed !== null) {
          onChangeSeconds(parsed);
          setDraft(formatMediaTimestamp(parsed));
        } else {
          setDraft(formatMediaTimestamp(seconds));
        }
      }}
      placeholder="MM:SS"
      className="w-16 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-center font-mono text-xs font-bold text-slate-800 focus:border-amber-600 focus:outline-none"
    />
  );
}

/** Form soạn câu hỏi 1 tầng siêu gọn dành riêng cho mốc Video (không header lặp, không nút ▲▼ thừa). */
function CompactVideoQuizForm({
  question,
  onChange,
}: {
  question: LessonQuizQuestion;
  onChange: (next: LessonQuizQuestion) => void;
}) {
  if (question.type === QuizQuestionType.TRUE_FALSE) {
    const tf = question as TrueFalseQuestion;
    return (
      <div className="space-y-2">
        <textarea
          rows={2}
          value={tf.prompt ?? ''}
          onChange={(e) => onChange({ ...tf, prompt: e.target.value })}
          placeholder="Nhập nhận định Đúng / Sai..."
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        />
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500">Đáp án đúng:</span>
          {[true, false].map((val) => (
            <button
              key={String(val)}
              type="button"
              onClick={() => onChange({ ...tf, correctAnswer: val })}
              className={`cursor-pointer rounded-lg border px-3 py-1 font-bold transition ${
                Boolean(tf.correctAnswer) === val
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {val ? 'Đúng' : 'Sai'}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={tf.explanation ?? ''}
          onChange={(e) => onChange({ ...tf, explanation: e.target.value })}
          placeholder="Giải thích ngắn sau khi trả lời (tùy chọn)..."
          className="w-full rounded-lg border border-dashed border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 focus:border-amber-600 focus:outline-none"
        />
      </div>
    );
  }

  if (question.type === QuizQuestionType.FILL_IN_BLANK) {
    const fib = question as FillInBlankQuestion;
    return (
      <div className="space-y-2">
        <textarea
          rows={2}
          value={fib.prompt ?? ''}
          onChange={(e) => onChange({ ...fib, prompt: e.target.value })}
          placeholder="Nhập câu hỏi điền khuyết (VD: Chiến thắng Bạch Đằng diễn ra năm ____)..."
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        />
        <input
          type="text"
          value={(fib.acceptedAnswers || []).join(', ')}
          onChange={(e) =>
            onChange({
              ...fib,
              acceptedAnswers: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="Đáp án chấp nhận (cách nhau bằng dấu phẩy, VD: 938, năm 938)"
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        />
        <input
          type="text"
          value={fib.explanation ?? ''}
          onChange={(e) => onChange({ ...fib, explanation: e.target.value })}
          placeholder="Giải thích ngắn sau khi trả lời (tùy chọn)..."
          className="w-full rounded-lg border border-dashed border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 focus:border-amber-600 focus:outline-none"
        />
      </div>
    );
  }

  const sc = question as SingleChoiceQuestion;
  const options = sc.options || [];

  const selectCorrect = (optionId: string) => {
    onChange({
      ...sc,
      options: options.map((opt) => ({ ...opt, isCorrect: opt.id === optionId })),
    });
  };

  const updateOptionText = (optionId: string, text: string) => {
    onChange({
      ...sc,
      options: options.map((opt) => (opt.id === optionId ? { ...opt, text } : opt)),
    });
  };

  const addOption = () => {
    if (options.length >= OPTION_LETTERS.length) return;
    onChange({
      ...sc,
      options: [...options, { id: generateQuizId('opt'), text: '', isCorrect: false }],
    });
  };

  const removeOption = (optionId: string) => {
    if (options.length <= 2) return;
    const remaining = options.filter((o) => o.id !== optionId);
    if (!remaining.some((o) => Boolean(o.isCorrect)) && remaining[0]) {
      remaining[0] = { ...remaining[0], isCorrect: true };
    }
    onChange({ ...sc, options: remaining });
  };

  return (
    <div className="space-y-2">
      <textarea
        rows={2}
        value={sc.prompt ?? ''}
        onChange={(e) => onChange({ ...sc, prompt: e.target.value })}
        placeholder="Câu hỏi trắc nghiệm 1 đáp án..."
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
      />
      <div className="space-y-1.5">
        {options.map((opt, i) => {
          const isOptionCorrect = Boolean(opt.isCorrect);
          return (
            <div key={opt.id || `opt-${i}`} className="flex items-center gap-1.5">
              <input
                type="radio"
                name={`vid-q-${sc.id}`}
                checked={isOptionCorrect}
                onChange={() => selectCorrect(opt.id)}
                aria-label={`Chọn phương án ${OPTION_LETTERS[i] ?? i + 1} là đáp án đúng`}
                className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-emerald-600"
              />
              <span className="w-4 shrink-0 text-[11px] font-bold text-slate-500">
                {OPTION_LETTERS[i] ?? i + 1}.
              </span>
              <input
                type="text"
                value={opt.text ?? ''}
                onChange={(e) => updateOptionText(opt.id, e.target.value)}
                placeholder={`Nội dung phương án ${OPTION_LETTERS[i] ?? i + 1}...`}
                className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1 text-xs focus:outline-none ${
                  isOptionCorrect
                    ? 'border-emerald-300 bg-emerald-50/40 font-medium text-slate-900 focus:border-emerald-600'
                    : 'border-slate-200 bg-white text-slate-800 focus:border-slate-900'
                }`}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeOption(opt.id)}
                  aria-label="Xóa phương án"
                  className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
        {options.length < OPTION_LETTERS.length && (
          <button
            type="button"
            onClick={addOption}
            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
          >
            <Plus size={11} /> Thêm phương án
          </button>
        )}
      </div>
      <input
        type="text"
        value={sc.explanation ?? ''}
        onChange={(e) => onChange({ ...sc, explanation: e.target.value })}
        placeholder="Giải thích ngắn sau khi trả lời (tùy chọn)..."
        className="w-full rounded-lg border border-dashed border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 focus:border-amber-600 focus:outline-none"
      />
    </div>
  );
}

function VideoCheckpointAccordionRow({
  item,
  index,
  isExpanded,
  onToggleExpand,
  onUpdate,
  onRemove,
  onSeekPreview,
  onOpenBank,
}: {
  item: VideoCheckpointItem;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onUpdate: (updates: Partial<VideoCheckpointItem>) => void;
  onRemove: () => void;
  onSeekPreview: (sec: number) => void;
  onOpenBank: () => void;
}) {
  const modeValue = resolveCheckpointMode(item);
  const activeQuestion =
    item.question ?? createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE);
  const isQuiz = item.kind === VideoCheckpointKind.QUIZ;

  const handleModeChange = (nextMode: CheckpointModeValue) => {
    if (nextMode === CheckpointModeValue.NOTE) {
      onUpdate({ kind: VideoCheckpointKind.NOTE });
      return;
    }
    const targetType = nextMode as unknown as QuizQuestionType;
    if (item.kind === VideoCheckpointKind.QUIZ && activeQuestion.type === targetType) return;
    const fresh = createDefaultQuestion(targetType);
    onUpdate({
      kind: VideoCheckpointKind.QUIZ,
      question: { ...fresh, prompt: activeQuestion.prompt },
    });
  };

  return (
    <div
      data-testid={`video-checkpoint-editor-${index}`}
      className={`rounded-xl border transition ${
        isExpanded
          ? 'border-amber-300 bg-[#FFFCF7] shadow-2xs'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      {/* Hàng tóm tắt 1 dòng */}
      <div
        onClick={onToggleExpand}
        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs"
      >
        <span className="text-slate-400">
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
        <span className="shrink-0 rounded-md bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
          {formatMediaTimestamp(item.atSeconds)}
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            isQuiz ? 'bg-[#7A1F24]/10 text-[#7A1F24]' : 'bg-amber-100 text-amber-900'
          }`}
        >
          {isQuiz ? 'Câu hỏi' : 'Chú giải'}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
          {summarizeCheckpoint(item)}
        </span>
        {isQuiz && item.requiredToContinue && (
          <Lock size={12} className="shrink-0 text-amber-700" aria-label="Bắt buộc trả lời đúng" />
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSeekPreview(item.atSeconds);
          }}
          title="Tua video tới mốc này"
          className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
        >
          <Play size={12} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Xóa mốc ${index + 1}`}
          className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {/* Form chỉnh sửa 1 tầng khi bấm mở */}
      {isExpanded && (
        <div className="space-y-2.5 border-t border-amber-200/70 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <TimestampInput
                key={`${item.id}-${item.atSeconds}`}
                seconds={item.atSeconds}
                ariaLabel={`Thời điểm mốc ${index + 1}`}
                onChangeSeconds={(atSeconds) => onUpdate({ atSeconds })}
              />
              <select
                aria-label={`Loại mốc ${index + 1}`}
                value={modeValue}
                onChange={(e) => handleModeChange(e.target.value as CheckpointModeValue)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:outline-none"
              >
                <option value={CheckpointModeValue.SINGLE_CHOICE}>Trắc nghiệm 1 đáp án</option>
                <option value={CheckpointModeValue.TRUE_FALSE}>Đúng / Sai</option>
                <option value={CheckpointModeValue.FILL_IN_BLANK}>Điền khuyết</option>
                <option value={CheckpointModeValue.NOTE}>Thẻ chú giải sử liệu</option>
              </select>
              {isQuiz && (
                <button
                  type="button"
                  onClick={onOpenBank}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Database size={12} /> Ngân hàng
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleExpand}
              className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              Thu gọn
            </button>
          </div>

          {isQuiz ? (
            <>
              <CompactVideoQuizForm
                question={activeQuestion}
                onChange={(nextQ) => onUpdate({ question: nextQ })}
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(item.requiredToContinue)}
                  onChange={(e) => onUpdate({ requiredToContinue: e.target.checked })}
                  className="rounded border-slate-300 accent-[#7A1F24]"
                />
                <Lock size={12} className="text-amber-700" />
                <span>Bắt buộc trả lời đúng để xem tiếp</span>
              </label>
            </>
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                value={item.noteTitle || ''}
                onChange={(e) => onUpdate({ noteTitle: e.target.value })}
                placeholder="Tiêu đề chú giải (VD: Vì sao Ngô Quyền chọn cửa sông Bạch Đằng?)"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
              />
              <textarea
                rows={2}
                value={item.noteBody || ''}
                onChange={(e) => onUpdate({ noteBody: e.target.value })}
                placeholder="Nội dung giải thích ngắn hiển thị khi video dừng tại mốc này..."
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface VideoBlockItemEditorProps {
  data: VideoBlockData;
  onChange: (updates: Partial<VideoBlockData>) => void;
  topicId?: string;
}

export function VideoBlockItemEditor({ data, onChange, topicId }: VideoBlockItemEditorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [currentSec, setCurrentSec] = useState(0);
  const [expandedCpId, setExpandedCpId] = useState<string | null>(null);
  const [showUrlFallback, setShowUrlFallback] = useState(
    () => Boolean(data.src && !isUploadedVideoBlock(data)),
  );
  const [bankTargetCpId, setBankTargetCpId] = useState<string | null>(null);

  const isUploaded = isUploadedVideoBlock(data);
  const checkpoints = sortVideoCheckpoints(data.checkpoints);
  const resolvedPreviewSrc = isUploaded
    ? resolveBackendAssetUrl(data.src) || data.src
    : normalizeVideoEmbedUrl(data.src || '');

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setUploadError('Vui lòng chọn tệp video hợp lệ (.MP4, .WEBM, .MOV).');
      return;
    }
    if (file.size > VIDEO_MAX_UPLOAD_BYTES) {
      setUploadError('Dung lượng video vượt quá 100MB cho phép.');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const res = await UploadApiService.uploadVideo(file);
      if (res?.url) {
        onChange({
          src: res.url,
          sourceType: VideoSourceKind.UPLOAD,
        });
        setShowUrlFallback(false);
      } else {
        setUploadError('Tải video thất bại, vui lòng thử lại.');
      }
    } catch (err) {
      setUploadError(extractErrorMessage(err, 'Lỗi kết nối khi tải video lên.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addCheckpointAtCurrentTime = (kind: VideoCheckpointKind) => {
    const sec = Math.max(0, Math.floor(videoRef.current?.currentTime ?? currentSec));
    const id = generateQuizId('vcp');
    const nextItem: VideoCheckpointItem =
      kind === VideoCheckpointKind.QUIZ
        ? {
            id,
            atSeconds: sec,
            kind,
            requiredToContinue: true,
            question: createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE),
          }
        : {
            id,
            atSeconds: sec,
            kind,
            noteTitle: '',
            noteBody: '',
          };
    onChange({
      checkpoints: sortVideoCheckpoints([...checkpoints, nextItem]),
    });
    setExpandedCpId(id);
  };

  const updateCheckpoint = (cpId: string, updates: Partial<VideoCheckpointItem>) => {
    const updated = checkpoints.map((cp) => (cp.id === cpId ? { ...cp, ...updates } : cp));
    onChange({ checkpoints: sortVideoCheckpoints(updated) });
  };

  return (
    <div
      className="space-y-3"
      data-testid="video-block-editor"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Hàng chọn nguồn video */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            onChange={handleVideoUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold shadow-2xs transition disabled:opacity-50 ${
              showUrlFallback
                ? 'border border-[#7A1F24]/30 bg-[#7A1F24]/10 text-[#7A1F24] hover:bg-[#7A1F24]/15'
                : 'bg-[#7A1F24] text-white hover:bg-[#5E161A]'
            }`}
          >
            {uploading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Đang tải video...</span>
              </>
            ) : (
              <>
                <Upload size={14} />
                <span>Tải video từ máy (bật tương tác)</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-pressed={showUrlFallback}
            onClick={() => setShowUrlFallback((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              showUrlFallback
                ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Link2 size={13} />
            <span>Liên kết nhúng ngoài</span>
          </button>
        </div>

        {data.src && (
          <button
            type="button"
            onClick={() =>
              onChange({
                src: '',
                sourceType: VideoSourceKind.UPLOAD,
                checkpoints: [],
                chapters: [],
                startSeconds: undefined,
                endSeconds: undefined,
              })
            }
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            <X size={13} /> Gỡ video
          </button>
        )}
      </div>

      {showUrlFallback && (
        <div className="space-y-1">
          <input
            type="text"
            value={data.src || ''}
            onChange={(e) =>
              onChange({
                src: e.target.value,
                sourceType: VideoSourceKind.URL,
              })
            }
            placeholder="Dán liên kết YouTube (youtube.com/watch?v=...) cho video nhúng thường..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
          />
          <p className="text-[11px] text-slate-500">
            Lưu ý: Mốc câu hỏi Popup, chú giải và cắt đoạn chỉ kích hoạt khi tải tệp video trực tiếp lên hệ thống.
          </p>
        </div>
      )}

      {uploadError && <p className="text-xs font-semibold text-rose-600">{uploadError}</p>}

      {!data.src ? (
        <div
          onClick={() => fileRef.current?.click()}
          className="cursor-pointer rounded-xl border-2 border-dashed border-stone-200 bg-stone-50/60 p-6 text-center transition hover:border-amber-500/60 hover:bg-amber-50/20"
        >
          <Film className="mx-auto mb-2 size-8 text-stone-400" />
          <p className="text-sm font-semibold text-stone-700">
            Bấm để tải lên video tư liệu lịch sử (.MP4, .WEBM)
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Sau khi tải lên, bạn có thể dừng video tại bất kỳ giây nào để gắn câu hỏi hoặc chú giải
          </p>
        </div>
      ) : isUploaded ? (
        <div className="space-y-2.5">
          <div className="overflow-hidden rounded-xl bg-black">
            <video
              ref={videoRef}
              controls
              playsInline
              preload="metadata"
              src={resolvedPreviewSrc}
              onTimeUpdate={(e) => setCurrentSec(Math.floor(e.currentTarget.currentTime))}
              className="aspect-video max-h-80 w-full bg-black object-contain"
            />
          </div>

          {/* 1 dòng hành động duy nhất: gọn gàng, nhìn là hiểu ngay */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
              <Clock size={14} className="text-[#7A1F24]" />
              Đang dừng ở <strong className="font-mono text-stone-900">{formatMediaTimestamp(currentSec)}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => addCheckpointAtCurrentTime(VideoCheckpointKind.QUIZ)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#7A1F24] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#5E161A]"
              >
                <HelpCircle size={13} /> + Câu hỏi tại {formatMediaTimestamp(currentSec)}
              </button>
              <button
                type="button"
                onClick={() => addCheckpointAtCurrentTime(VideoCheckpointKind.NOTE)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100/60"
              >
                <BookOpen size={13} /> + Chú giải
              </button>
            </div>
          </div>

          {/* Danh sách mốc dạng Accordion 1 dòng */}
          {checkpoints.length > 0 && (
            <div className="space-y-1.5">
              {checkpoints.map((cp, idx) => (
                <VideoCheckpointAccordionRow
                  key={cp.id}
                  item={cp}
                  index={idx}
                  isExpanded={expandedCpId === cp.id}
                  onToggleExpand={() =>
                    setExpandedCpId((prev) => (prev === cp.id ? null : cp.id))
                  }
                  onUpdate={(updates) => updateCheckpoint(cp.id, updates)}
                  onRemove={() => {
                    if (expandedCpId === cp.id) setExpandedCpId(null);
                    onChange({
                      checkpoints: checkpoints.filter((c) => c.id !== cp.id),
                    });
                  }}
                  onSeekPreview={(sec) => {
                    if (videoRef.current) {
                      videoRef.current.currentTime = sec;
                      setCurrentSec(sec);
                    }
                  }}
                  onOpenBank={() => setBankTargetCpId(cp.id)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        resolvedPreviewSrc && (
          <div className="mx-auto aspect-video max-w-xl overflow-hidden rounded-lg bg-black">
            <iframe
              src={resolvedPreviewSrc}
              title="Video tư liệu"
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )
      )}

      <input
        type="text"
        value={data.caption || ''}
        onChange={(e) => onChange({ caption: e.target.value })}
        placeholder="Nhập chú thích tư liệu video (hiển thị dưới khung video)..."
        className="w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs italic text-stone-700 focus:border-stone-400 focus:outline-none"
      />

      <QuestionBankPickerModal
        isOpen={Boolean(bankTargetCpId)}
        onClose={() => setBankTargetCpId(null)}
        onPick={(picked: QuizQuestion[]) => {
          if (bankTargetCpId && picked[0]) {
            updateCheckpoint(bankTargetCpId, {
              kind: VideoCheckpointKind.QUIZ,
              question: copyBankQuestion(picked[0]),
            });
          }
          setBankTargetCpId(null);
        }}
        alreadySelectedIds={[]}
        topicId={topicId}
      />
    </div>
  );
}
