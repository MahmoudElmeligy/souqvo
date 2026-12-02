import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';

// Shared between main.ts and tests so tests run the same pipeline as production.
export function setupApp(app: INestApplication) {
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableCors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' });
}
