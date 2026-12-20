import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const cookieParser = require('cookie-parser');
import helmet from 'helmet';
import { AppModule } from './app.module';

(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { cors: { origin: process.env.ADMIN_PANEL_URL?.split(',') ?? ['http://localhost:3001'], credentials: true } });
  // Behind Render (and the admin's Vercel proxy) the client IP arrives in X-Forwarded-For; TRUST_PROXY = number of proxy hops.
  const hops = Number(process.env.TRUST_PROXY ?? 0);
  if (hops > 0) app.set('trust proxy', hops);
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.setGlobalPrefix('api');
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder().setTitle('SADOO API').setVersion('1.0').build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }
  await app.listen(Number(process.env.PORT ?? 7070));
}
void bootstrap();
