import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { PrismaService } from './common/prisma/prisma.service';
import { CORS_ORIGINS } from './common/config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet());

  // Attachments are sent as base64 JSON, not multipart, so the body-size
  // limit has to cover that inflation. Express's default (~100kb) rejects
  // any real-world attachment with a 413 — bump it to a generous email-sized
  // ceiling (25MB raw, comfortably covering base64-encoded attachments).
  app.use(json({ limit: '25mb' }));
  app.use(urlencoded({ extended: true, limit: '25mb' }));

  // ── CORS ──────────────────────────────────────────────────────────
  app.enableCors({
    origin: CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  // ── Global validation pipe ────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // ── API prefix ───────────────────────────────────────────────────
  app.setGlobalPrefix('v1');

  // ── Prisma connection ────────────────────────────────────────────
  const prisma = app.get(PrismaService);
  await prisma.onModuleInit();

  // ── Start server ─────────────────────────────────────────────────
  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`Uniqentic Space API running on http://localhost:${port}`);
  console.log(`WebSocket namespace: /v1/stream`);
}

bootstrap();
