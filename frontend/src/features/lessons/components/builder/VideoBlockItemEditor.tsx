'use client';

import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Database,
  Film,
  HelpCircle,
  Link2,
  ListVideo,
  Loader2,
  Lock,
  Plus,
  Scissors,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { QuestionBankPickerModal } from '@/features/quiz/components/QuestionBankPickerModal';
import { QuizQuestionCard } from '../quiz/QuizQuestionEditors';
import {
  QuizQuestionType,
  createDefaultQuestion,
  generateQuizId,
  type QuizQuestion,
} from '../../types/editor.types';
import {
  VideoCheckpointKind,
  VideoSourceKind,
  type LessonQuizQuestion,
  type VideoBlockData,
  type VideoChapterItem,
  type VideoCheckpointItem,
} from '../../types/block-builder.types';
import { normalizeVideoEmbedUrl } from '../../plugins/block-plugin.registry';
import { copyBankQuestion } from '../../utils/lesson-quiz.util';
import {
  formatMediaTimestamp,
  isUploadedVideoBlock,
  parseMediaTimestamp,
  sortVideoChapters,
  sortVideoCheckpoints,
} from '../../utils/interactive-media.strategy';

const VIDEO_MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

const SUPPORTED_INLINE_QUIZ_TYPES: ReadonlyArray<{
  type: QuizQuestionType;
  label: string;
}> = [
  { type: QuizQuestionType.SINGLE_CHOICE, label: '1 đáp án' },
  { type: QuizQuestionType.TRUE_FALSE, label: 'Đúng / Sai' },
  { type: QuizQuestionType.FILL_IN_BLANK, label: 'Điền khuyết' },
];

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
      className="w-18 rounded-lg border border-slate-200 bg-white px-2 py-1 text-center font-mono text-xs font-bold text-slate-800 focus:border-amber-600 focus:outline-none"
    />
  );
}

function VideoCheckpointEditorCard({
  item,
  index,
  onUpdate,
  onRemove,
  onSeekPreview,
  onOpenBank,
}: {
  item: VideoCheckpointItem;
  index: number;
  onUpdate: (updates: Partial<VideoCheckpointItem>) => void;
  onRemove: () => void;
  onSeekPreview: (sec: number) => void;
  onOpenBank: () => void;
}) {
  const activeQuestion =
    item.question ?? createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE);

  const handleSwitchQuizType = (nextType: QuizQuestionType) => {
    if (activeQuestion.type === nextType) return;
    const fresh = createDefaultQuestion(nextType);
    onUpdate({
      kind: VideoCheckpointKind.QUIZ,
      question: { ...fresh, prompt: activeQuestion.prompt },
    });
  };

  return (
    <div
      data-testid={`video-checkpoint-editor-${index}`}
      className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#7A1F24] px-2 py-0.5 text-[11px] font-bold text-white">
            Mốc #{index + 1}
          </span>
          <TimestampInput
            key={`${item.id}-${item.atSeconds}`}
            seconds={item.atSeconds}
            ariaLabel={`Thời điểm mốc ${index + 1}`}
            onChangeSeconds={(atSeconds) => onUpdate({ atSeconds })}
          />
          <button
            type="button"
            onClick={() => onSeekPreview(item.atSeconds)}
            className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            Tua tới mốc
          </button>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  kind: VideoCheckpointKind.QUIZ,
                  question: item.question ?? createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE),
                })
              }
              className={`cursor-pointer rounded-md px-2 py-0.5 ${
                item.kind === VideoCheckpointKind.QUIZ
                  ? 'bg-[#7A1F24] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Câu hỏi
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ kind: VideoCheckpointKind.NOTE })}
              className={`cursor-pointer rounded-md px-2 py-0.5 ${
                item.kind === VideoCheckpointKind.NOTE
                  ? 'bg-amber-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Chú giải
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Xóa mốc ${index + 1}`}
          className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {item.kind === VideoCheckpointKind.QUIZ ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {SUPPORTED_INLINE_QUIZ_TYPES.map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => handleSwitchQuizType(opt.type)}
                  className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                    activeQuestion.type === opt.type
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenBank}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Database size={12} /> Lấy từ Ngân hàng
              </button>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(item.requiredToContinue)}
                onChange={(e) => onUpdate({ requiredToContinue: e.target.checked })}
                className="rounded border-slate-300 accent-[#7A1F24]"
              />
              <Lock size={12} className="text-amber-700" />
              <span>Bắt buộc trả lời đúng để xem tiếp</span>
            </label>
          </div>

          <QuizQuestionCard
            index={0}
            total={1}
            question={activeQuestion}
            onChange={(updates) =>
              onUpdate({
                question: { ...activeQuestion, ...updates } as LessonQuizQuestion,
              })
            }
            onRemove={onRemove}
            onMove={() => {}}
          />
        </div>
      ) : (
        <div className="grid gap-2">
          <input
            type="text"
            value={item.noteTitle ?? ''}
            onChange={(e) => onUpdate({ noteTitle: e.target.value })}
            placeholder="Tiêu đề chú giải sử liệu (VD: Bối cảnh Chiến dịch Biên giới 1950)..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-amber-600 focus:outline-none"
          />
          <textarea
            rows={2}
            value={item.noteBody ?? ''}
            onChange={(e) => onUpdate({ noteBody: e.target.value })}
            placeholder="Nội dung thuyết minh ngắn hiện lên khi video dừng tại mốc này..."
            className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700 focus:border-amber-600 focus:outline-none"
          />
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

export function VideoBlockItemEditor({
  data,
  onChange,
  topicId,
}: VideoBlockItemEditorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlFallback, setShowUrlFallback] = useState(
    () => Boolean(data.src) && !isUploadedVideoBlock(data),
  );
  const [currentSec, setCurrentSec] = useState(0);
  const [showTrimPanel, setShowTrimPanel] = useState(
    () => Boolean(data.startSeconds || data.endSeconds || data.chapters?.length),
  );
  const [bankTargetCpId, setBankTargetCpId] = useState<string | null>(null);

  const isUploaded = isUploadedVideoBlock(data);
  const checkpoints = sortVideoCheckpoints(data.checkpoints);
  const chapters = sortVideoChapters(data.chapters);
  const resolvedPreviewSrc = isUploaded
    ? resolveBackendAssetUrl(data.src) || data.src
    : normalizeVideoEmbedUrl(data.src);

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setUploadError('Vui lòng chọn tệp video hợp lệ (.mp4, .webm, .mov).');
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
          caption: data.caption || file.name.replace(/\.[^/.]+$/, ''),
        });
        setShowUrlFallback(false);
      } else {
        setUploadError('Tải video lên thất bại.');
      }
    } catch (err) {
      setUploadError(extractErrorMessage(err, 'Lỗi kết nối khi tải video lên.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addCheckpointAtCurrentTime = (kind: VideoCheckpointKind) => {
    const atSeconds = Math.max(0, Math.floor(videoRef.current?.currentTime ?? currentSec));
    if (videoRef.current) videoRef.current.pause();
    const newCp: VideoCheckpointItem =
      kind === VideoCheckpointKind.QUIZ
        ? {
            id: generateQuizId('vcp'),
            atSeconds,
            kind,
            requiredToContinue: true,
            question: createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE),
          }
        : {
            id: generateQuizId('vcp'),
            atSeconds,
            kind,
            noteTitle: '',
            noteBody: '',
          };
    onChange({ checkpoints: sortVideoCheckpoints([...checkpoints, newCp]) });
  };

  const addChapterAtCurrentTime = () => {
    const atSeconds = Math.max(0, Math.floor(videoRef.current?.currentTime ?? currentSec));
    const nextChapter: VideoChapterItem = {
      id: generateQuizId('vch'),
      atSeconds,
      title: `Phân đoạn ${chapters.length + 1}`,
    };
    onChange({ chapters: sortVideoChapters([...chapters, nextChapter]) });
    setShowTrimPanel(true);
  };

  const updateCheckpoint = (cpId: string, updates: Partial<VideoCheckpointItem>) => {
    const updated = checkpoints.map((cp) => (cp.id === cpId ? { ...cp, ...updates } : cp));
    onChange({ checkpoints: sortVideoCheckpoints(updated) });
  };

  return (
    <div
      className="space-y-3.5"
      data-testid="video-block-editor"
      onClick={(e) => e.stopPropagation()}
    >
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
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#7A1F24] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-[#5E161A] disabled:opacity-50"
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
            onClick={() => setShowUrlFallback((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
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
            Hỗ trợ gắn Popup câu hỏi theo giây, thẻ chú giải sử liệu, phân đoạn và cắt trích đoạn
          </p>
        </div>
      ) : isUploaded ? (
        <div className="space-y-3">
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

          {/* Thanh gắn mốc tương tác nhanh ngay tại giây đang xem */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/90 bg-amber-50/60 px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5C2A1E]">
              <Clock size={14} className="text-[#7A1F24]" />
              Đang dừng ở <strong className="font-mono">{formatMediaTimestamp(currentSec)}</strong>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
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
                <BookOpen size={13} /> + Chú giải tại {formatMediaTimestamp(currentSec)}
              </button>
              <button
                type="button"
                onClick={addChapterAtCurrentTime}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ListVideo size={13} /> + Phân đoạn
              </button>
              <button
                type="button"
                onClick={() => setShowTrimPanel((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Scissors size={13} /> Cắt đoạn &amp; Mục lục
              </button>
            </div>
          </div>

          {showTrimPanel && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
                  <span className="font-semibold text-slate-700">Bắt đầu phát từ (giây):</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={data.startSeconds ?? ''}
                      onChange={(e) =>
                        onChange({
                          startSeconds: e.target.value ? Math.max(0, Number(e.target.value)) : undefined,
                        })
                      }
                      placeholder="0"
                      className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => onChange({ startSeconds: currentSec })}
                      className="cursor-pointer rounded bg-white px-2 py-1 text-[11px] font-semibold text-[#7A1F24] ring-1 ring-slate-200 hover:bg-amber-50"
                    >
                      Lấy {formatMediaTimestamp(currentSec)}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
                  <span className="font-semibold text-slate-700">Dừng tại (giây):</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={data.endSeconds ?? ''}
                      onChange={(e) =>
                        onChange({
                          endSeconds: e.target.value ? Math.max(0, Number(e.target.value)) : undefined,
                        })
                      }
                      placeholder="Hết video"
                      className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => onChange({ endSeconds: currentSec })}
                      className="cursor-pointer rounded bg-white px-2 py-1 text-[11px] font-semibold text-[#7A1F24] ring-1 ring-slate-200 hover:bg-amber-50"
                    >
                      Lấy {formatMediaTimestamp(currentSec)}
                    </button>
                  </div>
                </div>
              </div>

              {chapters.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  <div className="font-bold text-slate-700">Mục lục phân đoạn video</div>
                  {chapters.map((ch) => (
                    <div key={ch.id} className="flex items-center gap-2">
                      <TimestampInput
                        key={`${ch.id}-${ch.atSeconds}`}
                        seconds={ch.atSeconds}
                        ariaLabel="Thời điểm phân đoạn"
                        onChangeSeconds={(atSeconds) =>
                          onChange({
                            chapters: sortVideoChapters(
                              chapters.map((c) => (c.id === ch.id ? { ...c, atSeconds } : c)),
                            ),
                          })
                        }
                      />
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) =>
                          onChange({
                            chapters: chapters.map((c) =>
                              c.id === ch.id ? { ...c, title: e.target.value } : c,
                            ),
                          })
                        }
                        placeholder="Tên phân đoạn..."
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ chapters: chapters.filter((c) => c.id !== ch.id) })
                        }
                        className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {checkpoints.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Danh sách mốc tương tác trên video ({checkpoints.length})</span>
                <button
                  type="button"
                  onClick={() => addCheckpointAtCurrentTime(VideoCheckpointKind.QUIZ)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[#7A1F24] hover:underline"
                >
                  <Plus size={12} /> Thêm mốc mới
                </button>
              </div>
              {checkpoints.map((cp, idx) => (
                <VideoCheckpointEditorCard
                  key={cp.id}
                  item={cp}
                  index={idx}
                  onUpdate={(updates) => updateCheckpoint(cp.id, updates)}
                  onRemove={() =>
                    onChange({
                      checkpoints: checkpoints.filter((c) => c.id !== cp.id),
                    })
                  }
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
