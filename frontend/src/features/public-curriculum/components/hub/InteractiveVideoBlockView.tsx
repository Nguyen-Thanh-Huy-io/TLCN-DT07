'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, RotateCcw, Sparkles } from 'lucide-react';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import type { VideoBlockData, VideoCheckpointItem } from '@/features/lessons/types/block-builder.types';
import {
  clearCompletedVideoCheckpoints,
  findBlockingRequiredCheckpoint,
  findTriggeredCheckpoint,
  formatMediaTimestamp,
  isExternalEmbedVideoUrl,
  readCompletedVideoCheckpoints,
  saveCompletedVideoCheckpoint,
  sortVideoChapters,
  sortVideoCheckpoints,
} from '@/features/lessons/utils/interactive-media.strategy';
import { InteractiveVideoBottomDrawer, InteractiveVideoProgressBar } from './InteractiveVideoMilestoneRail';
import { CheckpointDialogCard, ExternalEmbedVideoView, VideoInteractiveOutline, VideoLoadFallback } from './InteractiveVideoParts';

export interface InteractiveVideoBlockViewProps {
  block: VideoBlockData;
  sessionScopeKey: string;
}

export function InteractiveVideoBlockView({
  block,
  sessionScopeKey,
}: InteractiveVideoBlockViewProps) {
  if (isExternalEmbedVideoUrl(block.src)) {
    return <ExternalEmbedVideoView block={block} />;
  }
  return <NativeInteractiveVideoView block={block} sessionScopeKey={sessionScopeKey} />;
}

function NativeInteractiveVideoView({
  block,
  sessionScopeKey,
}: InteractiveVideoBlockViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lastTimeRef = useRef<number>(block.startSeconds ?? 0);
  const dismissedOptionalRef = useRef<Set<string>>(new Set());

  const checkpoints = useMemo(() => sortVideoCheckpoints(block.checkpoints), [block.checkpoints]);
  const chapters = useMemo(() => sortVideoChapters(block.chapters), [block.chapters]);
  const resolvedSrc = resolveBackendAssetUrl(block.src) || block.src;
  const resolvedPoster = block.posterUrl
    ? resolveBackendAssetUrl(block.posterUrl) || block.posterUrl
    : undefined;

  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    readCompletedVideoCheckpoints(sessionScopeKey, block.id),
  );
  const [activeCheckpoint, setActiveCheckpoint] = useState<VideoCheckpointItem | null>(null);
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(block.startSeconds ?? 0);
  const [duration, setDuration] = useState<number>(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const videoError = failedSrc === resolvedSrc;

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(stageRef.current && document.fullscreenElement === stageRef.current));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const ensureSafeOverlayDuringFullscreen = useCallback(() => {
    if (typeof document !== 'undefined' && videoRef.current && document.fullscreenElement === videoRef.current) {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement === stageRef.current) {
      void document.exitFullscreen?.().catch(() => {});
      return;
    }
    if (stageRef.current?.requestFullscreen) void stageRef.current.requestFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setCompletedIds(readCompletedVideoCheckpoints(sessionScopeKey, block.id));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sessionScopeKey, block.id]);

  const resumePlayback = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    void el.play().catch(() => {});
  }, []);

  const handleCompleteCheckpoint = useCallback(
    (checkpointId: string) => {
      const updated = saveCompletedVideoCheckpoint(sessionScopeKey, block.id, checkpointId);
      setCompletedIds(new Set(updated));
      setActiveCheckpoint(null);
      setLockNotice(null);
      resumePlayback();
    },
    [block.id, resumePlayback, sessionScopeKey],
  );

  const handleDismissOptional = useCallback(() => {
    if (activeCheckpoint) dismissedOptionalRef.current.add(activeCheckpoint.id);
    setActiveCheckpoint(null);
    resumePlayback();
  }, [activeCheckpoint, resumePlayback]);

  const jumpToSeconds = (targetSec: number) => {
    const el = videoRef.current;
    if (!el) return;
    const blocking = findBlockingRequiredCheckpoint(targetSec, checkpoints, completedIds);
    if (blocking) {
      el.currentTime = blocking.atSeconds;
      el.pause();
      setLockNotice(
        `Hãy hoàn thành mốc bắt buộc tại ${formatMediaTimestamp(blocking.atSeconds)} trước khi chuyển tới đoạn sau.`,
      );
      ensureSafeOverlayDuringFullscreen();
      setActiveCheckpoint(blocking);
      return;
    }
    setLockNotice(null);
    el.currentTime = targetSec;
    lastTimeRef.current = targetSec;
    setCurrentTime(targetSec);
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || activeCheckpoint) return;
    const nowSec = el.currentTime;
    setCurrentTime(nowSec);

    if (typeof block.endSeconds === 'number' && block.endSeconds > 0 && nowSec >= block.endSeconds) {
      el.pause();
      el.currentTime = block.endSeconds;
      lastTimeRef.current = block.endSeconds;
      return;
    }

    const effectiveCompleted = new Set([...completedIds, ...dismissedOptionalRef.current]);
    const hit = findTriggeredCheckpoint(nowSec, lastTimeRef.current, checkpoints, effectiveCompleted);
    lastTimeRef.current = nowSec;

    if (hit) {
      el.pause();
      ensureSafeOverlayDuringFullscreen();
      setActiveCheckpoint(hit);
    }
  };

  const handleSeeking = () => {
    const el = videoRef.current;
    if (!el) return;
    const blocking = findBlockingRequiredCheckpoint(el.currentTime, checkpoints, completedIds);
    if (blocking) {
      el.currentTime = blocking.atSeconds;
      el.pause();
      lastTimeRef.current = blocking.atSeconds;
      setLockNotice(
        `Cần trả lời đúng câu hỏi bắt buộc tại ${formatMediaTimestamp(blocking.atSeconds)} trước khi tua tiếp.`,
      );
      ensureSafeOverlayDuringFullscreen();
      setActiveCheckpoint(blocking);
    }
  };

  const handleResetProgress = () => {
    clearCompletedVideoCheckpoints(sessionScopeKey, block.id);
    dismissedOptionalRef.current.clear();
    setCompletedIds(new Set());
    setActiveCheckpoint(null);
    setLockNotice(null);
    if (videoRef.current) {
      const start = block.startSeconds ?? 0;
      videoRef.current.currentTime = start;
      lastTimeRef.current = start;
      setCurrentTime(start);
    }
  };

  const hasSideContent = chapters.length > 0 || checkpoints.length > 0;
  const openCheckpoint = (cp: VideoCheckpointItem) => {
    const blocking = findBlockingRequiredCheckpoint(cp.atSeconds, checkpoints, completedIds);
    if (blocking && blocking.id !== cp.id) {
      if (videoRef.current) {
        videoRef.current.currentTime = blocking.atSeconds;
        videoRef.current.pause();
      }
      lastTimeRef.current = blocking.atSeconds;
      setCurrentTime(blocking.atSeconds);
      setLockNotice(
        `Hãy hoàn thành mốc bắt buộc tại ${formatMediaTimestamp(blocking.atSeconds)} trước khi mở mốc này.`,
      );
      ensureSafeOverlayDuringFullscreen();
      setActiveCheckpoint(blocking);
      return;
    }
    jumpToSeconds(cp.atSeconds);
    if (videoRef.current) videoRef.current.pause();
    ensureSafeOverlayDuringFullscreen();
    setActiveCheckpoint(cp);
  };

  const hasExplicitTrim =
    (typeof block.startSeconds === 'number' && block.startSeconds > 0) ||
    (typeof block.endSeconds === 'number' && block.endSeconds > 0 && (duration === 0 || block.endSeconds < Math.floor(duration)));

  return (
    <div
      data-interactive-video=""
      data-testid={`interactive-video-island-${block.id}`}
      className="not-prose my-6 overflow-hidden rounded-2xl border border-[#DFD1B4] bg-[#FFFCF5] font-sans shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE3CE] bg-[#FAF5E8]/85 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Sparkles size={14} className="shrink-0 text-[#7A1F24]" />
          <span className="truncate !text-[13px] font-bold !leading-snug text-[#2D1A10]">
            {block.caption?.trim() || 'Video tư liệu tương tác'}
          </span>
          {hasExplicitTrim && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DECFA8] bg-white px-2 py-0.5 !text-[11px] font-semibold tabular-nums text-stone-600">
              <Clock size={11} className="text-amber-700" />
              {formatMediaTimestamp(block.startSeconds ?? 0)}
              {block.endSeconds ? ` – ${formatMediaTimestamp(block.endSeconds)}` : ' → hết'}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {checkpoints.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#7A1F24]/10 px-2.5 py-0.5 !text-[11.5px] font-bold tabular-nums text-[#7A1F24]">
              Đã qua {completedIds.size}/{checkpoints.length} mốc
            </span>
          )}
          {completedIds.size > 0 && (
            <button
              type="button"
              onClick={handleResetProgress}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 !text-[11px] font-semibold text-stone-600 transition hover:bg-stone-200/70 hover:text-[#7A1F24]"
            >
              <RotateCcw size={11} /> Làm lại
            </button>
          )}
          {hasSideContent && (
            <button
              type="button"
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 !text-[11px] font-bold transition ${
                panelOpen
                  ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                  : 'border-[#DECFA8] bg-white text-[#5C2A1E] hover:border-[#7A1F24]'
              }`}
            >
              {panelOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              <span>{panelOpen ? 'Ẩn mục lục' : `Mục lục (${chapters.length + checkpoints.length})`}</span>
            </button>
          )}
        </div>
      </div>

      <div
        ref={stageRef}
        className={isFullscreen ? 'flex h-full w-full flex-col bg-black' : 'flex flex-col'}
      >
        <div className={isFullscreen ? 'relative flex min-h-0 flex-1 items-center justify-center bg-black' : 'relative bg-black'}>
          {videoError ? (
            <VideoLoadFallback sourceUrl={resolvedSrc} />
          ) : (
            <video
              ref={videoRef}
              controls
              controlsList="nofullscreen"
              playsInline
              preload="metadata"
              src={resolvedSrc}
              poster={resolvedPoster}
              onError={() => setFailedSrc(resolvedSrc)}
              onLoadedMetadata={() => {
                const el = videoRef.current;
                if (!el) return;
                if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
                if (block.startSeconds && block.startSeconds > 0) {
                  el.currentTime = block.startSeconds;
                  lastTimeRef.current = block.startSeconds;
                  setCurrentTime(block.startSeconds);
                }
              }}
              onTimeUpdate={handleTimeUpdate}
              onSeeking={handleSeeking}
              className={
                isFullscreen
                  ? 'block h-full max-h-full w-full bg-black object-contain'
                  : 'aspect-video block w-full bg-black object-contain'
              }
            />
          )}

          {activeCheckpoint && (
            <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-stone-950/65 p-3 backdrop-blur-xs sm:p-5">
              <div className="w-full max-w-lg">
                <CheckpointDialogCard
                  key={activeCheckpoint.id}
                  checkpoint={activeCheckpoint}
                  onComplete={handleCompleteCheckpoint}
                  onDismissOptional={handleDismissOptional}
                />
              </div>
            </div>
          )}
        </div>

        {lockNotice && (
          <p className="m-0 border-t border-amber-200 bg-amber-50 px-4 py-2 !text-[12px] font-semibold text-amber-900">
            {lockNotice}
          </p>
        )}

        {!videoError && (
          <InteractiveVideoProgressBar
            chapters={chapters}
            checkpoints={checkpoints}
            completedIds={completedIds}
            currentTime={currentTime}
            duration={duration}
            endSeconds={block.endSeconds}
            isFullscreen={isFullscreen}
            canFullscreen={true}
            onToggleFullscreen={toggleFullscreen}
            onOpenCheckpoint={openCheckpoint}
          />
        )}
      </div>

      {panelOpen && hasSideContent && (
        <InteractiveVideoBottomDrawer
          chapters={chapters}
          checkpoints={checkpoints}
          completedIds={completedIds}
          currentTime={currentTime}
          onJumpToChapter={jumpToSeconds}
          onOpenCheckpoint={openCheckpoint}
          onClose={() => setPanelOpen(false)}
        />
      )}

      {checkpoints.length > 0 && (
        <VideoInteractiveOutline checkpoints={checkpoints} completedIds={completedIds} playable={!videoError} onSelectCheckpoint={openCheckpoint} />
      )}
    </div>
  );
}
