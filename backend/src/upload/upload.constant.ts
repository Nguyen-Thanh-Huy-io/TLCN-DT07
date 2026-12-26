import { join } from 'path';

export const UPLOAD_DIR = join(process.cwd(), 'uploads');
export const R2_UPLOAD_FOLDER = 'hisgo/uploads';
export const CLOUDINARY_UPLOAD_FOLDER = 'hisgo/uploads';

export const UPLOAD_PREFIX = {
  IMAGE: 'history',
  DOCUMENT: 'doc',
  VIDEO: 'video',
  AUDIO: 'audio',
} as const;

export const IMAGE_MAX_SIZE_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MAX_SIZE_BYTES = 20 * 1024 * 1024;
export const VIDEO_MAX_SIZE_BYTES = 50 * 1024 * 1024;
export const AUDIO_MAX_SIZE_BYTES = 20 * 1024 * 1024;

export const ALLOWED_IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.ppt',
  '.pptx',
  '.epub',
] as const;

export const ALLOWED_VIDEO_EXTENSIONS = [
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
] as const;

export const ALLOWED_AUDIO_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
] as const;

export const DEFAULT_MIME_TYPE = 'application/octet-stream';

export const EXTENSION_TO_MIME: Readonly<Record<string, string>> = {
  // Images
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  // Documents
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain; charset=utf-8',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.epub': 'application/epub+zip',
  // Videos
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  // Audio
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};

export interface UploadResult {
  success: boolean;
  filename: string;
  originalName: string;
  size: number;
  url: string;
}
