import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { setupApp } from './setup-app';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupApp(app);
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('SOUQVO (سوقفو) API').setVersion('0.2').addBearerAuth().build());
  SwaggerModule.setup('api/docs', app, doc);
  await app.listen(Number(process.env.PORT || 3000));
}
bootstrap();
