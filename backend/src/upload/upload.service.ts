import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Request } from 'express';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'fs';
import { extname, join } from 'path';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import config from '../common/config/app.config';
import {
  CLOUDINARY_UPLOAD_FOLDER,
  R2_UPLOAD_FOLDER,
  UPLOAD_DIR,
  UPLOAD_PREFIX,
  UploadResult,
} from './upload.constant';

const DEFAULT_MIME_TYPE = 'application/octet-stream';
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

function extractStorageErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

function generateStoredFilename(prefix: string, originalName: string): string {
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  const ext = extname(originalName || '').toLowerCase();
  return `${prefix}-${uniqueSuffix}${ext}`;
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

    try {
      const body = file.buffer?.length ? file.buffer : readFileSync(file.path);

      await this.r2Client!.send(
        new PutObjectCommand({
          Bucket: r2.bucketName,
          Key: objectKey,
          Body: body,
          ContentType: file.mimetype || DEFAULT_MIME_TYPE,
          CacheControl: IMMUTABLE_CACHE_CONTROL,
        }),
      );

      cleanupTempFile(file.path);

      return {
        success: true,
        filename: objectKey,
        originalName: file.originalname,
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
      originalName: file.originalname,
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
        originalName: file.originalname,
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
