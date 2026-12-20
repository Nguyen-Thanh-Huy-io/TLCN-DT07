import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Request } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import config from '../common/config/app.config';
import { UploadService } from './upload.service';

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

  it('tải buffer trực tiếp lên Cloudflare R2 và trả về public URL khi đã cấu hình đủ R2', async () => {
    setDemoR2Config();
    clearCloudinaryConfig();

    const sendSpy = jest
      .spyOn(S3Client.prototype, 'send')
      .mockResolvedValue({} as never);

    const service = new UploadService();
    const mockFile = {
      originalname: 'ban-do-dai-viet.webp',
      mimetype: 'image/webp',
      size: 4096,
      buffer: Buffer.from('fake-webp-bytes'),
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
    expect(command.input.Key).toMatch(
      /^hisgo\/uploads\/history\/history-\d+-\d+\.webp$/,
    );
    expect(result.url).toBe(`${demoR2PublicBase}/${command.input.Key}`);
    expect(result.success).toBe(true);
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
      buffer: Buffer.from('fake-mp4-bytes'),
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
      buffer: Buffer.from('fake-png-bytes'),
    } as Express.Multer.File;

    const result = await service.processUploadedFile(
      mockFile,
      undefined,
      'Missing',
    );

    expect(uploadStreamSpy).toHaveBeenCalled();
    expect(result.url).toBe(expectedCloudinaryUrl);
  });
});
