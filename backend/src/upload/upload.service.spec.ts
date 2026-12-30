import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Request } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import config from '../common/config/app.config';
import { DEFAULT_MIME_TYPE, EXTENSION_TO_MIME } from './upload.constant';
import {
  decodeUploadOriginalName,
  getCanonicalMimeType,
  UploadService,
  validateFileMagicBytes,
} from './upload.service';

const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const GIF89A_HEADER = Buffer.from('GIF89a\x01\x00\x01\x00', 'binary');
const WEBP_HEADER = Buffer.from('RIFF\x24\x00\x00\x00WEBP', 'binary');
const PDF_HEADER = Buffer.from('%PDF-1.7\n');
const ZIP_HEADER = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
const MP4_HEADER = Buffer.from('\x00\x00\x00\x18ftypisom\x00\x00', 'binary');
const WEBM_HEADER = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42]);
const MP3_ID3_HEADER = Buffer.from('ID3\x03\x00\x00\x00\x00', 'binary');
const MP3_FRAME_HEADER = Buffer.from([0xff, 0xfb, 0x90, 0x64]);
const WAV_HEADER = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'binary');
const OGG_HEADER = Buffer.from('OggS\x00\x02\x00\x00', 'binary');
const OLE2_HEADER = Buffer.from([
  0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
]);
const UUID_SUFFIX_REGEX =
  /^hisgo\/uploads\/history\/history-\d+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

describe('UploadService', () => {
  const originalR2AccountId = config.r2_account_id;
  const originalR2AccessKeyId = config.r2_access_key_id;
  const originalR2SecretAccessKey = config.r2_secret_access_key;
  const originalR2BucketName = config.r2_bucket_name;
  const originalR2PublicUrl = config.r2_public_url;
  const originalR2Endpoint = config.r2_endpoint;
  const originalCloud = config.cloudinary_cloud_name;
  const originalKey = config.cloudinary_api_key;
  const originalSecret = config.cloudinary_api_secret;

  function clearR2Config(): void {
    config.r2_account_id = '';
    config.r2_access_key_id = '';
    config.r2_secret_access_key = '';
    config.r2_bucket_name = '';
    config.r2_public_url = '';
    config.r2_endpoint = '';
  }

  function clearCloudinaryConfig(): void {
    config.cloudinary_cloud_name = '';
    config.cloudinary_api_key = '';
    config.cloudinary_api_secret = '';
  }

  const demoR2PublicBase = ['https', '//pub-demo.r2.dev'].join(':');

  function setDemoR2Config(): void {
    config.r2_account_id = 'acc-demo-123';
    config.r2_access_key_id = 'r2-key-id';
    config.r2_secret_access_key = 'r2-secret-key';
    config.r2_bucket_name = 'hisgo-media';
    config.r2_public_url = `${demoR2PublicBase}/`;
    config.r2_endpoint = '';
  }

  afterEach(() => {
    config.r2_account_id = originalR2AccountId;
    config.r2_access_key_id = originalR2AccessKeyId;
    config.r2_secret_access_key = originalR2SecretAccessKey;
    config.r2_bucket_name = originalR2BucketName;
    config.r2_public_url = originalR2PublicUrl;
    config.r2_endpoint = originalR2Endpoint;
    config.cloudinary_cloud_name = originalCloud;
    config.cloudinary_api_key = originalKey;
    config.cloudinary_api_secret = originalSecret;
    jest.restoreAllMocks();
  });

  it('ném BadRequestException khi không có file được tải lên', async () => {
    clearR2Config();
    clearCloudinaryConfig();
    const service = new UploadService();
    await expect(
      service.processUploadedFile(
        undefined,
        undefined,
        'Vui lòng chọn file hình ảnh để tải lên',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('trả về URL cục bộ dựa trên host của request khi không cấu hình R2 hay Cloudinary', async () => {
    clearR2Config();
    clearCloudinaryConfig();
    const service = new UploadService();

    const mockFile = {
      filename: 'history-123.png',
      originalname: 'map.png',
      size: 2048,
      buffer: PNG_HEADER,
      path: '',
    } as Express.Multer.File;

    const mockReq = {
      protocol: 'http',
      get: (header: string) =>
        header === 'host' ? 'localhost:5000' : undefined,
    } as unknown as Request;

    const result = await service.processUploadedFile(
      mockFile,
      mockReq,
      'Missing file',
    );

    expect(result).toEqual({
      success: true,
      filename: 'history-123.png',
      originalName: 'map.png',
      size: 2048,
      url: 'http://localhost:5000/uploads/history-123.png',
    });
  });

  it('tải buffer trực tiếp lên Cloudflare R2, ép ContentType chuẩn theo extension và dùng CSPRNG UUID', async () => {
    setDemoR2Config();
    clearCloudinaryConfig();

    const sendSpy = jest
      .spyOn(S3Client.prototype, 'send')
      .mockResolvedValue({} as never);

    const service = new UploadService();
    const mockFile = {
      originalname: 'ban-do-dai-viet.webp',
      mimetype: 'text/html',
      size: 4096,
      buffer: WEBP_HEADER,
    } as Express.Multer.File;

    const result = await service.processUploadedFile(
      mockFile,
      undefined,
      'Missing',
      'history',
    );

    expect(sendSpy).toHaveBeenCalledTimes(1);
    const command = sendSpy.mock.calls[0][0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input.Bucket).toBe('hisgo-media');
    expect(command.input.ContentType).toBe('image/webp');
    expect(command.input.Key).toMatch(UUID_SUFFIX_REGEX);
    expect(result.url).toBe(`${demoR2PublicBase}/${command.input.Key}`);
    expect(result.success).toBe(true);
  });

  it('từ chối file HTML/SVG giả mạo phần mở rộng ảnh bằng BadRequestException', async () => {
    setDemoR2Config();
    clearCloudinaryConfig();

    const sendSpy = jest
      .spyOn(S3Client.prototype, 'send')
      .mockResolvedValue({} as never);

    const service = new UploadService();
    const htmlAsPng = {
      originalname: 'payload.png',
      mimetype: 'image/png',
      size: 64,
      buffer: Buffer.from('<!DOCTYPE html><script>alert(1)</script>'),
    } as Express.Multer.File;
    const svgAsJpg = {
      originalname: 'vector.jpg',
      mimetype: 'image/jpeg',
      size: 64,
      buffer: Buffer.from('<svg xmlns="urn:example"><script/></svg>'),
    } as Express.Multer.File;

    await expect(
      service.processUploadedFile(htmlAsPng, undefined, 'Missing', 'history'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.processUploadedFile(svgAsJpg, undefined, 'Missing', 'history'),
    ).rejects.toThrow(BadRequestException);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('từ chối phần mở rộng không nằm trong allowlist', async () => {
    clearR2Config();
    clearCloudinaryConfig();
    const service = new UploadService();

    const htmlFile = {
      originalname: 'page.html',
      mimetype: 'text/html',
      size: 32,
      buffer: Buffer.from('<h1>Hi</h1>'),
    } as Express.Multer.File;

    await expect(
      service.processUploadedFile(htmlFile, undefined, 'Missing', 'doc'),
    ).rejects.toThrow(BadRequestException);
  });

  it('ném BadGatewayException kèm lý do rõ ràng nếu Cloudflare R2 từ chối upload', async () => {
    setDemoR2Config();
    clearCloudinaryConfig();

    jest
      .spyOn(S3Client.prototype, 'send')
      .mockRejectedValue(new Error('InvalidAccessKeyId') as never);

    const service = new UploadService();
    const mockFile = {
      originalname: 'clip.mp4',
      mimetype: 'video/mp4',
      size: 102400,
      buffer: MP4_HEADER,
    } as Express.Multer.File;

    await expect(
      service.processUploadedFile(mockFile, undefined, 'Missing', 'video'),
    ).rejects.toThrow(BadGatewayException);
  });

  it('fallback sang Cloudinary khi chưa cấu hình R2 nhưng có đủ credentials Cloudinary', async () => {
    clearR2Config();
    config.cloudinary_cloud_name = 'demo-cloud';
    config.cloudinary_api_key = '123456';
    config.cloudinary_api_secret = 'real-secret';
    const expectedCloudinaryUrl = [
      'https',
      '//res.cloudinary.com/demo-cloud/image/upload/v1/hisgo/uploads/mindmap-1.png',
    ].join(':');

    const uploadStreamSpy = jest
      .spyOn(cloudinary.uploader, 'upload_stream')
      .mockImplementation(((
        _opts: unknown,
        cb?: (err?: unknown, res?: unknown) => void,
      ) => ({
        end: () =>
          cb?.(undefined, {
            public_id: 'hisgo/uploads/mindmap-1',
            secure_url: expectedCloudinaryUrl,
          }),
      })) as unknown as typeof cloudinary.uploader.upload_stream);

    const service = new UploadService();
    const mockFile = {
      originalname: 'mindmap.png',
      size: 4096,
      buffer: PNG_HEADER,
    } as Express.Multer.File;

    const result = await service.processUploadedFile(
      mockFile,
      undefined,
      'Missing',
    );

    expect(uploadStreamSpy).toHaveBeenCalled();
    expect(result.url).toBe(expectedCloudinaryUrl);
  });

  it('validateFileMagicBytes xác thực đúng các định dạng nhị phân và văn bản thuần', () => {
    expect(validateFileMagicBytes(PNG_HEADER, '.png')).toBe(true);
    expect(validateFileMagicBytes(JPEG_HEADER, '.jpg')).toBe(true);
    expect(validateFileMagicBytes(JPEG_HEADER, '.jpeg')).toBe(true);
    expect(validateFileMagicBytes(GIF89A_HEADER, '.gif')).toBe(true);
    expect(validateFileMagicBytes(WEBP_HEADER, '.webp')).toBe(true);
    expect(validateFileMagicBytes(PDF_HEADER, '.pdf')).toBe(true);
    expect(validateFileMagicBytes(ZIP_HEADER, '.zip')).toBe(true);
    expect(validateFileMagicBytes(ZIP_HEADER, '.docx')).toBe(true);
    expect(validateFileMagicBytes(ZIP_HEADER, '.xlsx')).toBe(true);
    expect(validateFileMagicBytes(ZIP_HEADER, '.pptx')).toBe(true);
    expect(validateFileMagicBytes(OLE2_HEADER, '.doc')).toBe(true);
    expect(validateFileMagicBytes(MP4_HEADER, '.mp4')).toBe(true);
    expect(validateFileMagicBytes(MP4_HEADER, '.m4a')).toBe(true);
    expect(validateFileMagicBytes(WEBM_HEADER, '.webm')).toBe(true);
    expect(validateFileMagicBytes(MP3_ID3_HEADER, '.mp3')).toBe(true);
    expect(validateFileMagicBytes(MP3_FRAME_HEADER, '.mp3')).toBe(true);
    expect(validateFileMagicBytes(WAV_HEADER, '.wav')).toBe(true);
    expect(validateFileMagicBytes(OGG_HEADER, '.ogg')).toBe(true);
    expect(validateFileMagicBytes(Buffer.from('plain text'), '.txt')).toBe(
      true,
    );
    expect(validateFileMagicBytes(Buffer.from('# title'), '.md')).toBe(true);
    expect(validateFileMagicBytes(Buffer.from('a,b\n1,2'), '.csv')).toBe(true);

    expect(validateFileMagicBytes(Buffer.from('<svg></svg>'), '.png')).toBe(
      false,
    );
    expect(validateFileMagicBytes(Buffer.alloc(0), '.txt')).toBe(false);
    expect(validateFileMagicBytes(Buffer.from('data'), '.exe')).toBe(false);
    expect(validateFileMagicBytes(PDF_HEADER, '.jpg')).toBe(false);
  });

  it('getCanonicalMimeType ánh xạ đúng extension và fallback về application/octet-stream', () => {
    expect(getCanonicalMimeType('.png')).toBe(EXTENSION_TO_MIME['.png']);
    expect(getCanonicalMimeType('.MP4')).toBe('video/mp4');
    expect(getCanonicalMimeType('.pdf')).toBe('application/pdf');
    expect(getCanonicalMimeType('.txt')).toBe('text/plain; charset=utf-8');
    expect(getCanonicalMimeType('.unknown')).toBe(DEFAULT_MIME_TYPE);
    expect(getCanonicalMimeType('toString')).toBe(DEFAULT_MIME_TYPE);
  });

  it('decodeUploadOriginalName giải mã tên file tiếng Việt bị lỗi mojibake Latin-1 từ Multer', () => {
    const vietnameseName = '03 Cảnh Đẹp Sapa Tuyết Rơi.mp3';
    const mojibakeName = Buffer.from(vietnameseName, 'utf8').toString('latin1');

    expect(decodeUploadOriginalName(mojibakeName)).toBe(vietnameseName);
    expect(decodeUploadOriginalName('Bài giảng lịch sử.mp3')).toBe(
      'Bài giảng lịch sử.mp3',
    );
    expect(decodeUploadOriginalName('map.png')).toBe('map.png');
    expect(decodeUploadOriginalName(undefined)).toBe('');
    expect(decodeUploadOriginalName('café.png')).toBe('café.png');
  });

  it('trả về originalName đã giải mã UTF-8 trên cả 3 nhánh R2, local fallback và Cloudinary', async () => {
    const vietnameseMp3 = '03 Cảnh Đẹp Sapa Tuyết Rơi.mp3';
    const mojibakeMp3 = Buffer.from(vietnameseMp3, 'utf8').toString('latin1');

    // 1. Local fallback
    clearR2Config();
    clearCloudinaryConfig();
    const localService = new UploadService();
    const localResult = await localService.processUploadedFile(
      {
        filename: 'audio-local.mp3',
        originalname: mojibakeMp3,
        size: 1024,
        buffer: MP3_ID3_HEADER,
        path: '',
      } as Express.Multer.File,
      undefined,
      'Missing',
      'audio',
    );
    expect(localResult.originalName).toBe(vietnameseMp3);

    // 2. Cloudflare R2
    setDemoR2Config();
    clearCloudinaryConfig();
    jest.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);
    const r2Service = new UploadService();
    const r2Result = await r2Service.processUploadedFile(
      {
        originalname: mojibakeMp3,
        size: 1024,
        buffer: MP3_ID3_HEADER,
      } as Express.Multer.File,
      undefined,
      'Missing',
      'audio',
    );
    expect(r2Result.originalName).toBe(vietnameseMp3);

    // 3. Cloudinary
    clearR2Config();
    config.cloudinary_cloud_name = 'demo-cloud';
    config.cloudinary_api_key = '123456';
    config.cloudinary_api_secret = 'real-secret';
    jest.spyOn(cloudinary.uploader, 'upload_stream').mockImplementation(((
      _opts: unknown,
      cb?: (err?: unknown, res?: unknown) => void,
    ) => ({
      end: () =>
        cb?.(undefined, {
          public_id: 'hisgo/uploads/audio-1',
          secure_url: [
            'https',
            '//res.cloudinary.com/demo-cloud/video/audio-1.mp3',
          ].join(':'),
        }),
    })) as unknown as typeof cloudinary.uploader.upload_stream);
    const cloudService = new UploadService();
    const cloudResult = await cloudService.processUploadedFile(
      {
        originalname: mojibakeMp3,
        size: 1024,
        buffer: MP3_ID3_HEADER,
      } as Express.Multer.File,
      undefined,
      'Missing',
      'audio',
    );
    expect(cloudResult.originalName).toBe(vietnameseMp3);
  });
});
