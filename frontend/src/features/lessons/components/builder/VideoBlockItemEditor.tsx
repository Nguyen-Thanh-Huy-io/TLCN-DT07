'use client';

import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Film,
  HelpCircle,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { maskInternalUrlForInput, resolveBackendAssetUrl } from '@/constants/api-url';
import { QuestionBankPickerSlot } from '@/components/common/CmsFeatureSlots';
import {
  QuizQuestionType,
  createDefaultQuestion,
  generateQuizId,
  type QuizQuestion,
} from '../../types/editor.types';
import {
  VideoCheckpointKind,
  VideoSourceKind,
  type VideoBlockData,
  type VideoCheckpointItem,
} from '../../types/block-builder.types';
import { normalizeVideoEmbedUrl } from '../../plugins/block-plugin.registry';
import { copyBankQuestion } from '../../utils/lesson-quiz.util';
import {
  formatMediaTimestamp,
  isUploadedVideoBlock,
  sortVideoCheckpoints,
} from '../../utils/interactive-media.strategy';
import { VideoCheckpointAccordionRow } from './VideoCheckpointEditorParts';

const VIDEO_MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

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
            value={maskInternalUrlForInput(data.src)}
            onChange={(e) =>
              onChange({
                src: e.target.value,
                sourceType: VideoSourceKind.URL,
              })
            }
            placeholder="Dán liên kết YouTube..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
          />
          <p className="text-[11px] text-slate-500">
            Lưu ý: Mốc câu hỏi và chú giải chỉ hoạt động với video tải lên từ máy.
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
            Tải lên video tư liệu (.MP4, .WEBM)
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Có thể gắn câu hỏi hoặc chú giải tại từng mốc thời gian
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
        placeholder="Chú thích video (tùy chọn)"
        className="w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs italic text-stone-700 focus:border-stone-400 focus:outline-none"
      />

      <QuestionBankPickerSlot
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
