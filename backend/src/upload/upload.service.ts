import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  unlinkSync,
  writeFileSync,
} from 'fs';
import { extname, join } from 'path';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import config from '../common/config/app.config';
import {
  CLOUDINARY_UPLOAD_FOLDER,
  DEFAULT_MIME_TYPE,
  EXTENSION_TO_MIME,
  R2_UPLOAD_FOLDER,
  UPLOAD_DIR,
  UPLOAD_PREFIX,
  UploadResult,
} from './upload.constant';

const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const MAGIC_HEADER_SAMPLE_BYTES = 64;

type MagicByteMatcher = (buffer: Buffer) => boolean;

function startsWithBytes(
  buffer: Buffer,
  signature: readonly number[],
  offset = 0,
): boolean {
  if (buffer.length < offset + signature.length) {
    return false;
  }
  return signature.every((byte, idx) => buffer[offset + idx] === byte);
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const GIF87A_SIGNATURE = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61];
const GIF89A_SIGNATURE = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46];
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50];
const WAVE_SIGNATURE = [0x57, 0x41, 0x56, 0x45];
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];
const WEBM_SIGNATURE = [0x1a, 0x45, 0xdf, 0xa3];
const OGG_SIGNATURE = [0x4f, 0x67, 0x67, 0x53];
const ID3_SIGNATURE = [0x49, 0x44, 0x33];
const FTYP_SIGNATURE = [0x66, 0x74, 0x79, 0x70];
const OLE2_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ZIP_SIGNATURES: readonly (readonly number[])[] = [
  [0x50, 0x4b, 0x03, 0x04],
  [0x50, 0x4b, 0x05, 0x06],
  [0x50, 0x4b, 0x07, 0x08],
];
const MOV_ATOM_SIGNATURES: readonly (readonly number[])[] = [
  FTYP_SIGNATURE,
  [0x6d, 0x6f, 0x6f, 0x76],
  [0x6d, 0x64, 0x61, 0x74],
  [0x77, 0x69, 0x64, 0x65],
  [0x66, 0x72, 0x65, 0x65],
  [0x73, 0x6b, 0x69, 0x70],
  [0x70, 0x6e, 0x6f, 0x74],
];

const isPng: MagicByteMatcher = (b) => startsWithBytes(b, PNG_SIGNATURE);
const isJpeg: MagicByteMatcher = (b) => startsWithBytes(b, JPEG_SIGNATURE);
const isGif: MagicByteMatcher = (b) =>
  startsWithBytes(b, GIF87A_SIGNATURE) || startsWithBytes(b, GIF89A_SIGNATURE);
const isWebp: MagicByteMatcher = (b) =>
  startsWithBytes(b, RIFF_SIGNATURE, 0) &&
  startsWithBytes(b, WEBP_SIGNATURE, 8);
const isPdf: MagicByteMatcher = (b) => startsWithBytes(b, PDF_SIGNATURE);
const isZipContainer: MagicByteMatcher = (b) =>
  ZIP_SIGNATURES.some((sig) => startsWithBytes(b, sig));
const isOle2: MagicByteMatcher = (b) => startsWithBytes(b, OLE2_SIGNATURE);
const isIsoBmff: MagicByteMatcher = (b) =>
  startsWithBytes(b, FTYP_SIGNATURE, 4);
const isQuickTime: MagicByteMatcher = (b) =>
  MOV_ATOM_SIGNATURES.some((sig) => startsWithBytes(b, sig, 4));
const isWebm: MagicByteMatcher = (b) => startsWithBytes(b, WEBM_SIGNATURE);
const isMp3: MagicByteMatcher = (b) =>
  startsWithBytes(b, ID3_SIGNATURE) ||
  (b.length >= 2 &&
    b[0] === 0xff &&
    (b[1] & 0xe0) === 0xe0 &&
    (b[1] & 0x18) !== 0x08 &&
    (b[1] & 0x06) !== 0x00);
const isWav: MagicByteMatcher = (b) =>
  startsWithBytes(b, RIFF_SIGNATURE, 0) &&
  startsWithBytes(b, WAVE_SIGNATURE, 8);
const isOgg: MagicByteMatcher = (b) => startsWithBytes(b, OGG_SIGNATURE);
const isPlainText: MagicByteMatcher = (b) => b.length > 0;

const MAGIC_BYTE_VALIDATORS: Readonly<Record<string, MagicByteMatcher>> = {
  '.png': isPng,
  '.jpg': isJpeg,
  '.jpeg': isJpeg,
  '.gif': isGif,
  '.webp': isWebp,
  '.pdf': isPdf,
  '.doc': isOle2,
  '.ppt': isOle2,
  '.zip': isZipContainer,
  '.docx': isZipContainer,
  '.xlsx': isZipContainer,
  '.pptx': isZipContainer,
  '.epub': isZipContainer,
  '.mp4': isIsoBmff,
  '.m4v': isIsoBmff,
  '.m4a': isIsoBmff,
  '.mov': isQuickTime,
  '.webm': isWebm,
  '.mp3': isMp3,
  '.wav': isWav,
  '.ogg': isOgg,
  '.txt': isPlainText,
  '.md': isPlainText,
  '.csv': isPlainText,
};

export function validateFileMagicBytes(buffer: Buffer, ext: string): boolean {
  if (!buffer || buffer.length === 0) {
    return false;
  }
  const normalizedExt = ext.toLowerCase();
  if (
    !Object.prototype.hasOwnProperty.call(MAGIC_BYTE_VALIDATORS, normalizedExt)
  ) {
    return false;
  }
  return MAGIC_BYTE_VALIDATORS[normalizedExt](buffer);
}

export function getCanonicalMimeType(ext: string): string {
  const normalizedExt = ext.toLowerCase();
  return Object.prototype.hasOwnProperty.call(EXTENSION_TO_MIME, normalizedExt)
    ? EXTENSION_TO_MIME[normalizedExt]
    : DEFAULT_MIME_TYPE;
}

export function decodeUploadOriginalName(raw?: string): string {
  if (typeof raw !== 'string' || !raw) {
    return '';
  }
  let hasHighByte = false;
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code > 0xff) {
      return raw;
    }
    if (code > 0x7f) {
      hasHighByte = true;
    }
  }
  if (!hasHighByte) {
    return raw;
  }
  const decoded = Buffer.from(raw, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? raw : decoded;
}

function readFileHeader(file: Express.Multer.File): Buffer | null {
  if (file.buffer) {
    return file.buffer.subarray(0, MAGIC_HEADER_SAMPLE_BYTES);
  }
  if (!file.path || !existsSync(file.path)) {
    return null;
  }
  const fd = openSync(file.path, 'r');
  try {
    const header = Buffer.alloc(MAGIC_HEADER_SAMPLE_BYTES);
    const bytesRead = readSync(fd, header, 0, MAGIC_HEADER_SAMPLE_BYTES, 0);
    return header.subarray(0, bytesRead);
  } finally {
    closeSync(fd);
  }
}

function extractStorageErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

function generateStoredFilename(prefix: string, originalName: string): string {
  const ext = extname(originalName || '').toLowerCase();
  return `${prefix}-${Date.now()}-${randomUUID()}${ext}`;
}

function cleanupTempFile(filePath?: string): void {
  if (!filePath) return;
  try {
    unlinkSync(filePath);
  } catch {
    // Bỏ qua lỗi dọn file tạm nếu tệp không còn
  }
}

interface R2RuntimeConfig {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

function resolveR2Config(): R2RuntimeConfig | null {
  const accountId = config.r2_account_id.trim();
  const endpoint =
    config.r2_endpoint.trim().replace(/\/+$/, '') ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
  const accessKeyId = config.r2_access_key_id.trim();
  const secretAccessKey = config.r2_secret_access_key.trim();
  const bucketName = config.r2_bucket_name.trim();
  const publicUrl = config.r2_public_url.trim().replace(/\/+$/, '');

  if (
    !endpoint ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !publicUrl
  ) {
    return null;
  }

  return { endpoint, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);
  private readonly r2Client: S3Client | null;
  private readonly r2Config: R2RuntimeConfig | null;
  private readonly hasCloudinaryConfig: boolean;

  constructor() {
    this.r2Config = resolveR2Config();
    this.r2Client = this.r2Config
      ? new S3Client({
          region: 'auto',
          endpoint: this.r2Config.endpoint,
          credentials: {
            accessKeyId: this.r2Config.accessKeyId,
            secretAccessKey: this.r2Config.secretAccessKey,
          },
        })
      : null;

    const cloudName = config.cloudinary_cloud_name.trim();
    const apiKey = config.cloudinary_api_key.trim();
    const apiSecret = config.cloudinary_api_secret.trim();
    this.hasCloudinaryConfig = Boolean(cloudName && apiKey && apiSecret);

    if (this.r2Client) {
      this.logger.log(
        `UploadService initialized with Cloudflare R2 (bucket: ${this.r2Config?.bucketName})`,
      );
      return;
    }

    if (this.hasCloudinaryConfig) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
    } else if (!existsSync(UPLOAD_DIR)) {
      mkdirSync(UPLOAD_DIR, { recursive: true });
    }
  }

  async processUploadedFile(
    file: Express.Multer.File | undefined,
    req: Request | undefined,
    missingFileMessage: string,
    filenamePrefix: string = UPLOAD_PREFIX.IMAGE,
  ): Promise<UploadResult> {
    if (!file) {
      throw new BadRequestException(missingFileMessage);
    }

    const ext = extname(file.originalname || '').toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(EXTENSION_TO_MIME, ext)) {
      cleanupTempFile(file.path);
      throw new BadRequestException(
        `Định dạng tệp không được hỗ trợ (${ext || 'unknown'})`,
      );
    }

    const header = readFileHeader(file);
    if (!header || !validateFileMagicBytes(header, ext)) {
      cleanupTempFile(file.path);
      throw new BadRequestException(
        `Nội dung tệp không khớp với định dạng ${ext} hoặc không hợp lệ`,
      );
    }

    if (this.r2Client && this.r2Config) {
      return this.uploadToR2(file, filenamePrefix);
    }

    if (this.hasCloudinaryConfig) {
      return this.uploadToCloudinary(file, filenamePrefix);
    }

    return this.saveToLocalFallback(file, req, filenamePrefix);
  }

  buildLocalUploadUrl(req: Request | undefined, filename: string): string {
    const requestHost = req?.get ? req.get('host') : undefined;
    const protocol = req?.protocol || 'http';
    const host =
      config.app_url ||
      (requestHost
        ? `${protocol}://${requestHost}`
        : `http://localhost:${config.port}`);

    return `${host}/uploads/${filename}`;
  }

  private async uploadToR2(
    file: Express.Multer.File,
    filenamePrefix: string,
  ): Promise<UploadResult> {
    const r2 = this.r2Config!;
    const storedFilename =
      file.filename ||
      generateStoredFilename(filenamePrefix, file.originalname);
    const objectKey = `${R2_UPLOAD_FOLDER}/${filenamePrefix}/${storedFilename}`;
    const ext = extname(file.originalname || storedFilename).toLowerCase();
    const contentType = getCanonicalMimeType(ext);

    try {
      const body = file.buffer?.length ? file.buffer : readFileSync(file.path);

      await this.r2Client!.send(
        new PutObjectCommand({
          Bucket: r2.bucketName,
          Key: objectKey,
          Body: body,
          ContentType: contentType,
          CacheControl: IMMUTABLE_CACHE_CONTROL,
        }),
      );

      cleanupTempFile(file.path);

      return {
        success: true,
        filename: objectKey,
        originalName: decodeUploadOriginalName(file.originalname),
        size: file.size,
        url: `${r2.publicUrl}/${objectKey}`,
      };
    } catch (error) {
      const detail = extractStorageErrorMessage(
        error,
        'Lỗi kết nối hoặc xác thực Cloudflare R2',
      );
      this.logger.error(`Cloudflare R2 upload failed: ${detail}`);
      throw new BadGatewayException(
        `Tải tệp lên Cloudflare R2 thất bại (${detail}). Kiểm tra lại R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME và R2_PUBLIC_URL.`,
      );
    }
  }

  private saveToLocalFallback(
    file: Express.Multer.File,
    req: Request | undefined,
    filenamePrefix: string,
  ): UploadResult {
    const filename =
      file.filename ||
      generateStoredFilename(filenamePrefix, file.originalname);
    if (!file.filename && file.buffer?.length) {
      if (!existsSync(UPLOAD_DIR)) {
        mkdirSync(UPLOAD_DIR, { recursive: true });
      }
      writeFileSync(join(UPLOAD_DIR, filename), file.buffer);
    }
    return {
      success: true,
      filename,
      originalName: decodeUploadOriginalName(file.originalname),
      size: file.size,
      url: this.buildLocalUploadUrl(req, filename),
    };
  }

  private uploadBufferToCloudinary(
    buffer: Buffer,
    resourceType: 'auto' | 'video',
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: CLOUDINARY_UPLOAD_FOLDER, resource_type: resourceType },
        (error, result) => {
          if (error || !result) {
            reject(
              error instanceof Error
                ? error
                : new Error(
                    extractStorageErrorMessage(
                      error,
                      'Lỗi kết nối hoặc xác thực Cloudinary',
                    ),
                  ),
            );
            return;
          }
          resolve(result);
        },
      );
      stream.end(buffer);
    });
  }

  private async uploadToCloudinary(
    file: Express.Multer.File,
    filenamePrefix: string,
  ): Promise<UploadResult> {
    const resourceType =
      filenamePrefix === UPLOAD_PREFIX.VIDEO ||
      filenamePrefix === UPLOAD_PREFIX.AUDIO
        ? 'video'
        : 'auto';
    try {
      const result: UploadApiResponse = file.buffer?.length
        ? await this.uploadBufferToCloudinary(file.buffer, resourceType)
        : await cloudinary.uploader.upload(file.path, {
            folder: CLOUDINARY_UPLOAD_FOLDER,
            resource_type: resourceType,
          });

      cleanupTempFile(file.path);

      return {
        success: true,
        filename:
          result.public_id ||
          file.filename ||
          generateStoredFilename(filenamePrefix, file.originalname),
        originalName: decodeUploadOriginalName(file.originalname),
        size: file.size,
        url: result.secure_url || result.url,
      };
    } catch (error) {
      const detail = extractStorageErrorMessage(
        error,
        'Lỗi kết nối hoặc xác thực Cloudinary',
      );
      this.logger.error(`Cloudinary upload failed: ${detail}`);
      throw new BadGatewayException(
        `Tải tệp lên Cloudinary thất bại (${detail}). Kiểm tra lại CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY và CLOUDINARY_API_SECRET.`,
      );
    }
  }
}
