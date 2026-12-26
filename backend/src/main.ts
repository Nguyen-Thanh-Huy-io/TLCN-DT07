import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exception.filter';
import { LoggerService, ValidationPipe } from '@nestjs/common';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import {
  WINSTON_MODULE_NEST_PROVIDER,
  WINSTON_MODULE_PROVIDER,
} from 'nest-winston';
import { Logger } from 'winston';
import helmet from 'helmet';
import express from 'express';
import { join } from 'path';
import { setupSwagger } from './common/config/swagger.config';
import { CORS_ORIGINS } from './common/config/cors.config';
// import { AllExceptionFilter } from './common/filters/all-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  app.useBodyParser('json', { limit: '5mb' });
  app.useBodyParser('urlencoded', { extended: true, limit: '5mb' });

  // Tin cậy đúng 1 hop reverse proxy đứng trước backend để Express tính req.ip an toàn, chống giả mạo X-Forwarded-For
  app.set('trust proxy', 1);

  // Use Winston logger
  const nestLogger = app.get<LoggerService>(WINSTON_MODULE_NEST_PROVIDER);
  app.useLogger(nestLogger);

  const winstonLogger = app.get<Logger>(WINSTON_MODULE_PROVIDER);
  app.useGlobalFilters(new AllExceptionsFilter(winstonLogger));
  app.useGlobalInterceptors(new TransformInterceptor(winstonLogger));

  // Check environment for Swagger setup
  const isProduction = process.env.NODE_ENV === 'production';
  const enableSwagger = process.env.ENABLE_SWAGGER !== 'false'; // Default to true

  // Security middleware - helmet helps secure Express apps by setting HTTP response headers
  // Adjust CSP for Swagger UI if enabled
  const helmetConfig =
    !isProduction || enableSwagger
      ? {
          contentSecurityPolicy: {
            directives: {
              defaultSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'https:', 'http:'],
              scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // Required for Swagger UI
            },
          },
          crossOriginResourcePolicy: { policy: 'cross-origin' as const },
          frameguard: { action: 'deny' as const },
          hidePoweredBy: true,
          hsts: {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true,
          },
          noSniff: true,
          dnsPrefetchControl: { allow: false },
          referrerPolicy: {
            policy: 'strict-origin-when-cross-origin' as const,
          },
        }
      : {
          contentSecurityPolicy: {
            directives: {
              defaultSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'https:'],
              scriptSrc: ["'self'"],
            },
          },
          frameguard: { action: 'deny' as const },
          hidePoweredBy: true,
          hsts: {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true,
          },
          noSniff: true,
          dnsPrefetchControl: { allow: false },
          referrerPolicy: {
            policy: 'strict-origin-when-cross-origin' as const,
          },
        };

  app.use(helmet(helmetConfig));

  // Setup Swagger documentation
  // In production, you may want to disable or protect this endpoint
  if (!isProduction || enableSwagger) {
    setupSwagger(app);
    nestLogger.log('Swagger documentation available at /docs', 'Bootstrap');
  } else {
    nestLogger.log('Swagger documentation disabled in production', 'Bootstrap');
  }

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strips unknown properties
      forbidNonWhitelisted: true, // throws error for unknown properties
      transform: true, // automatically converts types (like string -> number)
    }),
  );

  nestLogger.log('Application is starting...', 'Bootstrap');

  app.enableCors({
    origin: CORS_ORIGINS,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: false,
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Phục vụ thư mục static uploads công khai cho frontend (cho phép nhúng xem trực tiếp PDF/tư liệu từ frontend origin)
  const uploadFrameAncestors = ["'self'", ...CORS_ORIGINS].join(' ');
  app.use(
    '/uploads',
    express.static(join(process.cwd(), 'uploads'), {
      setHeaders: (res, filePath) => {
        res.removeHeader('X-Frame-Options');
        res.setHeader(
          'Content-Security-Policy',
          `frame-ancestors ${uploadFrameAncestors}`,
        );
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (filePath.toLowerCase().endsWith('.pdf')) {
          res.setHeader('Content-Disposition', 'inline');
        }
      },
    }),
  );

  await app.listen(process.env.PORT ?? 5000, '0.0.0.0');

  nestLogger.log(
    `Application is running successfully on: ${await app.getUrl()}`,
    'Bootstrap',
  );
}
bootstrap().catch((err) => {
  console.error('Error during bootstrap:', err);
  process.exit(1);
});
