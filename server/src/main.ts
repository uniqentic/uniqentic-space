import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { PrismaService } from './common/prisma/prisma.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ── CORS ──────────────────────────────────────────────────────────
  app.enableCors({
    origin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map(s => s.trim()),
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
