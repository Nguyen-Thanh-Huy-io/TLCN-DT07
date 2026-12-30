import { MediaType } from '@/constants/enums';
import { UploadApiService } from '@/services/api';
import { LessonBlockType } from '../types/editor.types';
import {
  ImageFrameStyle,
  ImageInteractionMode,
  ImageSourceKind,
  MediaAssetKind,
  MediaDisplayLayout,
  VideoSourceKind,
  type ComparisonTableBlockData,
  type FaqBlockData,
  type ImageBlockData,
  type LessonBlockItem,
  type MapBlockData,
  type MediaGalleryItem,
  type QuizBlockData,
  type TimelineBlockData,
  type TimelineNode,
  type VideoBlockData,
  type VideoChapterItem,
  type VideoCheckpointItem,
} from '../types/block-builder.types';
import { isInteractiveComparisonTableBlock } from './comparison-table.strategy';
import { isInteractiveFaqBlock } from './faq-block.strategy';

export const INTERACTIVE_VIDEO_PLACEHOLDER_ATTR = 'data-interactive-video';
export const INTERACTIVE_IMAGE_PLACEHOLDER_ATTR = 'data-interactive-image';
export const VIDEO_PROGRESS_SESSION_PREFIX = 'hisgo:video-checkpoints:';

export type InteractiveBlockItem =
  | QuizBlockData
  | FaqBlockData
  | VideoBlockData
  | ImageBlockData
  | ComparisonTableBlockData
  | MapBlockData;

const EXTERNAL_EMBED_VIDEO_RE =
  /(?:youtube(?:-nocookie)?\.com\/|youtu\.be\/|player\.vimeo\.com\/|vimeo\.com\/)/i;

const UPLOADED_ASSET_HINT_RE =
  /(?:\/uploads\/|res\.cloudinary\.com\/|\.r2\.dev\/|\.(?:mp4|webm|ogg|mov|jpg|jpeg|png|webp|gif)(?:[?#]|$))/i;

/** Kiểm tra URL có phải link nhúng nền tảng ngoài (YouTube/Vimeo) hay không. */
export function isExternalEmbedVideoUrl(src?: string | null): boolean {
  if (!src?.trim()) return false;
  return EXTERNAL_EMBED_VIDEO_RE.test(src.trim());
}

/** Khối Video cần gắn React Island khi là tệp tải lên hoặc link nhúng nền tảng ngoài (YouTube/Vimeo) hợp lệ. */
export function isInteractiveVideoBlock(block: Pick<VideoBlockData, 'src' | 'sourceType'>): boolean {
  return isUploadedVideoBlock(block) || isExternalEmbedVideoUrl(block.src);
}

/** Khối Video được coi là tệp tải lên khi `sourceType === UPLOAD` hoặc URL là tệp video trực tiếp (không phải YouTube/Vimeo). */
export function isUploadedVideoBlock(block: Pick<VideoBlockData, 'src' | 'sourceType'>): boolean {
  const clean = block.src?.trim();
  if (!clean || isExternalEmbedVideoUrl(clean)) return false;
  if (block.sourceType === VideoSourceKind.UPLOAD) return true;
  return UPLOADED_ASSET_HINT_RE.test(clean);
}

const AUDIO_EXT_RE = /\.(?:mp3|wav|ogg|m4a)(?:[?#]|$)/i;
const VIDEO_FILE_EXT_RE = /\.(?:mp4|webm|mov|m4v)(?:[?#]|$)/i;
const DOCUMENT_EXT_RE = /\.(?:pdf|doc|docx|txt|ppt|pptx|epub)(?:[?#]|$)/i;
const INLINE_DOC_PREVIEW_RE = /(?:\.(?:pdf|txt)(?:[?#]|$)|\/preview(?:[?#]|$))/i;

/** Kiểm tra tài liệu có thể nhúng xem trực tiếp trong iframe trình duyệt (PDF, TXT hoặc link /preview). */
export function isInlinePreviewableDocument(urlOrName?: string | null): boolean {
  const clean = urlOrName?.trim() ?? '';
  if (!clean) return false;
  return INLINE_DOC_PREVIEW_RE.test(clean);
}

/** Nhận diện loại tư liệu đa phương tiện từ MIME type hoặc URL / tên tệp. */
export function detectMediaAssetKind(
  urlOrName?: string | null,
  mimeType?: string | null,
): MediaAssetKind {
  const mime = mimeType?.trim().toLowerCase() ?? '';
  if (mime.startsWith('video/')) return MediaAssetKind.VIDEO;
  if (mime.startsWith('audio/')) return MediaAssetKind.AUDIO;
  if (mime.startsWith('image/')) return MediaAssetKind.IMAGE;
  if (
    mime === 'application/pdf' ||
    mime.includes('word') ||
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    mime === 'text/plain' ||
    mime.includes('epub')
  ) {
    return MediaAssetKind.DOCUMENT;
  }

  const clean = urlOrName?.trim() ?? '';
  if (!clean) return MediaAssetKind.IMAGE;
  if (isExternalEmbedVideoUrl(clean) || VIDEO_FILE_EXT_RE.test(clean)) {
    return MediaAssetKind.VIDEO;
  }
  if (AUDIO_EXT_RE.test(clean)) return MediaAssetKind.AUDIO;
  if (DOCUMENT_EXT_RE.test(clean)) return MediaAssetKind.DOCUMENT;
  return MediaAssetKind.IMAGE;
}

export function resolveMediaAssetKind(
  block: Pick<ImageBlockData, 'src' | 'mediaKind' | 'fileName'>,
): MediaAssetKind {
  if (block.mediaKind) return block.mediaKind;
  return detectMediaAssetKind(block.fileName || block.src);
}

export function isMediaGalleryBlock(block: ImageBlockData): boolean {
  if (
    block.mediaLayout === MediaDisplayLayout.CAROUSEL ||
    block.mediaLayout === MediaDisplayLayout.STRIP ||
    block.mediaLayout === MediaDisplayLayout.GRID
  ) {
    return true;
  }
  return Array.isArray(block.mediaItems) && block.mediaItems.length > 0;
}

export function getValidMediaGalleryItems(block: ImageBlockData): MediaGalleryItem[] {
  if (!Array.isArray(block.mediaItems)) return [];
  return block.mediaItems.filter((item) => Boolean(item?.url?.trim()));
}

const UPLOAD_HANDLER_BY_KIND: Record<
  MediaAssetKind,
  (file: File) => Promise<{ url: string; originalName?: string }>
> = {
  [MediaAssetKind.IMAGE]: (file) => UploadApiService.uploadImage(file),
  [MediaAssetKind.VIDEO]: (file) => UploadApiService.uploadVideo(file),
  [MediaAssetKind.AUDIO]: (file) => UploadApiService.uploadAudio(file),
  [MediaAssetKind.DOCUMENT]: (file) => UploadApiService.uploadDocument(file),
};

/** Upload tệp đa phương tiện lên đúng endpoint backend (Ảnh / Video / Âm thanh / Tài liệu). */
export async function uploadMediaAssetFile(
  file: File,
): Promise<{ url: string; kind: MediaAssetKind; fileName: string }> {
  const kind = detectMediaAssetKind(file.name, file.type);
  const uploader = UPLOAD_HANDLER_BY_KIND[kind] ?? UPLOAD_HANDLER_BY_KIND[MediaAssetKind.IMAGE];
  const res = await uploader(file);
  return {
    url: res?.url ?? '',
    kind,
    fileName: res?.originalName || file.name,
  };
}

/** Khối Ảnh/Media bật chế độ tương tác khi là bộ sưu tập, đa định dạng (Audio/Doc/Video), ảnh tải lên, hoặc đã cấu hình Hotspots / Xưa-Nay / Khung bảo tàng / Nguồn. */
export function isUploadedOrInteractiveImageBlock(block: ImageBlockData): boolean {
  if (isMediaGalleryBlock(block)) {
    return getValidMediaGalleryItems(block).length > 0;
  }
  if (!block.src?.trim()) return false;
  if (resolveMediaAssetKind(block) !== MediaAssetKind.IMAGE) return true;
  if (block.sourceType === ImageSourceKind.UPLOAD) return true;
  if (
    block.interactionMode === ImageInteractionMode.HOTSPOTS &&
    (block.hotspots?.length ?? 0) > 0
  ) {
    return true;
  }
  if (
    block.interactionMode === ImageInteractionMode.BEFORE_AFTER &&
    Boolean(block.beforeAfter?.compareSrc?.trim())
  ) {
    return true;
  }
  if (block.frameStyle && block.frameStyle !== ImageFrameStyle.CLEAN) return true;
  if (block.credit?.trim() || block.yearLabel?.trim()) return true;
  return Boolean(block.enableLightbox);
}

/** Đổi số giây sang chuỗi `MM:SS` hoặc `H:MM:SS` để hiển thị trên thanh thời gian. */
export function formatMediaTimestamp(rawSeconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(rawSeconds) ? rawSeconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Đổi chuỗi `MM:SS`, `H:MM:SS` hoặc số giây thuần sang số nguyên giây (`>= 0`). */
export function parseMediaTimestamp(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    return Math.max(0, Number.parseInt(trimmed, 10));
  }
  const parts = trimmed.split(':').map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) {
    return null;
  }
  const nums = parts.map((p) => Number.parseInt(p, 10));
  if (nums.length === 2) {
    const [m, s] = nums;
    if (s >= 60) return null;
    return m * 60 + s;
  }
  const [h, m, s] = nums;
  if (m >= 60 || s >= 60) return null;
  return h * 3600 + m * 60 + s;
}

export function sortVideoCheckpoints(
  checkpoints?: readonly VideoCheckpointItem[],
): VideoCheckpointItem[] {
  if (!checkpoints?.length) return [];
  return [...checkpoints].sort((a, b) => a.atSeconds - b.atSeconds);
}

export function sortVideoChapters(chapters?: readonly VideoChapterItem[]): VideoChapterItem[] {
  if (!chapters?.length) return [];
  return [...chapters].sort((a, b) => a.atSeconds - b.atSeconds);
}

/**
 * Tìm mốc tương tác vừa chạm tới khi video đang phát tiến về phía trước.
 * Dùng cửa sổ dung sai `1.25s` quanh `atSeconds` để sự kiện `timeupdate` (~250ms/lần) không bỏ sót mốc.
 */
export function findTriggeredCheckpoint(
  currentSeconds: number,
  previousSeconds: number,
  checkpoints: readonly VideoCheckpointItem[],
  completedIds: ReadonlySet<string>,
): VideoCheckpointItem | null {
  const sorted = sortVideoCheckpoints(checkpoints);
  for (const cp of sorted) {
    if (completedIds.has(cp.id)) continue;
    const crossedForward =
      previousSeconds <= cp.atSeconds && currentSeconds >= cp.atSeconds;
    const landedInWindow =
      Math.abs(currentSeconds - cp.atSeconds) <= 0.45 && currentSeconds >= previousSeconds;
    if ((crossedForward || landedInWindow) && currentSeconds - cp.atSeconds <= 1.5) {
      return cp;
    }
  }
  return null;
}

/**
 * Nếu người học tua vượt qua một mốc có `requiredToContinue = true` chưa hoàn thành,
 * trả về mốc bắt buộc sớm nhất để khoá tua và mở ngay câu hỏi tại mốc đó.
 */
export function findBlockingRequiredCheckpoint(
  targetSeekSeconds: number,
  checkpoints: readonly VideoCheckpointItem[],
  completedIds: ReadonlySet<string>,
): VideoCheckpointItem | null {
  const sorted = sortVideoCheckpoints(checkpoints);
  for (const cp of sorted) {
    if (!cp.requiredToContinue || completedIds.has(cp.id)) continue;
    if (targetSeekSeconds > cp.atSeconds + 0.6) {
      return cp;
    }
  }
  return null;
}

/** Đọc danh sách `checkpoint.id` đã hoàn thành của khối Video từ `sessionStorage` (an toàn SSR). */
export function readCompletedVideoCheckpoints(scopeKey: string, blockId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.sessionStorage.getItem(`${VIDEO_PROGRESS_SESSION_PREFIX}${scopeKey}:${blockId}`);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

/** Ghi nhận thêm 1 `checkpointId` đã vượt qua vào `sessionStorage` để F5 không bắt làm lại từ đầu. */
export function saveCompletedVideoCheckpoint(
  scopeKey: string,
  blockId: string,
  checkpointId: string,
): Set<string> {
  const next = readCompletedVideoCheckpoints(scopeKey, blockId);
  next.add(checkpointId);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(
        `${VIDEO_PROGRESS_SESSION_PREFIX}${scopeKey}:${blockId}`,
        JSON.stringify([...next]),
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn sessionStorage.
    }
  }
  return next;
}

export function clearCompletedVideoCheckpoints(scopeKey: string, blockId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(`${VIDEO_PROGRESS_SESSION_PREFIX}${scopeKey}:${blockId}`);
  } catch {
    // Ignore storage error.
  }
}

export interface TimelineRenderableMediaItem {
  type: MediaAssetKind.IMAGE | MediaAssetKind.VIDEO | MediaAssetKind.AUDIO;
  url: string;
  caption?: string;
}

const DIRECT_TIMELINE_VIDEO_RE = /\.(mp4|webm|ogg)(\?.*)?$/i;

/** Kiểm tra URL video có phải tệp video trực tiếp (.mp4/.webm/.ogg) hay không. */
export function isDirectTimelineVideoFile(url: string): boolean {
  return DIRECT_TIMELINE_VIDEO_RE.test(url.trim());
}

/** Tạo ID ổn định cho React Island video nhúng trong mốc Dòng thời gian. */
export function buildTimelineVideoIslandId(
  blockId: string,
  nodeIdx: number,
  mediaIdx: number,
): string {
  return `${blockId}__tl_${nodeIdx}_${mediaIdx}`;
}

/** Chuẩn hóa danh sách tư liệu của 1 mốc Dòng thời gian theo đúng thứ tự hiển thị. */
export function collectTimelineMediaItems(n: TimelineNode): TimelineRenderableMediaItem[] {
  const items: TimelineRenderableMediaItem[] = [];
  if (Array.isArray(n.mediaList)) {
    for (const m of n.mediaList) {
      if (!m?.url?.trim()) continue;
      const mediaType =
        m.type === MediaType.VIDEO
          ? MediaAssetKind.VIDEO
          : m.type === MediaAssetKind.AUDIO
            ? MediaAssetKind.AUDIO
            : MediaAssetKind.IMAGE;
      items.push({ type: mediaType, url: m.url.trim(), caption: m.caption });
    }
  }
  const thumb = n.thumbnailUrl?.trim();
  if (thumb && !items.some((i) => i.type === MediaAssetKind.IMAGE && i.url === thumb)) {
    items.unshift({ type: MediaAssetKind.IMAGE, url: thumb, caption: n.mediaCaption });
  }
  return items;
}

function collectTimelineVideoIslands(
  block: TimelineBlockData,
  result: InteractiveBlockItem[],
): void {
  if (block.displayConfig?.showImage === false) return;
  const rawNodes = Array.isArray(block.nodes) ? block.nodes : [];
  rawNodes.forEach((node, origNodeIdx) => {
    const mediaItems = collectTimelineMediaItems(node);
    mediaItems.forEach((item, mediaIdx) => {
      if (item.type !== MediaAssetKind.VIDEO) return;
      if (isDirectTimelineVideoFile(item.url)) return;
      if (!isExternalEmbedVideoUrl(item.url)) return;
      result.push({
        id: buildTimelineVideoIslandId(block.id, origNodeIdx, mediaIdx),
        type: LessonBlockType.VIDEO,
        sourceType: VideoSourceKind.URL,
        src: item.url,
        caption: '',
      });
    });
  });
}

/**
 * Thu thập mọi khối cần gắn React Portal Island (`QUIZ`, `VIDEO` tải lên / nhúng,
 * `IMAGE` tương tác, và video nhúng bên trong mốc `TIMELINE`),
 * kể cả các khối nằm lồng bên trong cột của `SECTION_ROW`.
 * Trả về mảng JSON tuần tự hoá được qua ranh giới Server ➔ Client Component của Next.js.
 */
export function collectInteractiveBlocks(blocks: readonly LessonBlockItem[]): InteractiveBlockItem[] {
  const result: InteractiveBlockItem[] = [];
  const visit = (items: readonly LessonBlockItem[]) => {
    for (const block of items) {
      if (block.type === LessonBlockType.QUIZ) {
        result.push(block);
      } else if (block.type === LessonBlockType.VIDEO && isInteractiveVideoBlock(block)) {
        result.push(block);
      } else if (block.type === LessonBlockType.IMAGE && isUploadedOrInteractiveImageBlock(block)) {
        result.push(block);
      } else if (
        block.type === LessonBlockType.COMPARISON_TABLE &&
        isInteractiveComparisonTableBlock(block)
      ) {
        result.push(block);
      } else if (block.type === LessonBlockType.FAQ && isInteractiveFaqBlock(block)) {
        result.push(block);
      } else if (block.type === LessonBlockType.MAP) {
        result.push(block);
      } else if (block.type === LessonBlockType.TIMELINE) {
        collectTimelineVideoIslands(block, result);
      } else if (block.type === LessonBlockType.SECTION_ROW) {
        block.columns.forEach((col) => visit(col.blocks));
      }
    }
  };
  visit(blocks);
  return result;
}
