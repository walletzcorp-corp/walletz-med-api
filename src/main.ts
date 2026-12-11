import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

/** Sobe a API: configura validação, CORS e Swagger. */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('Walletz Med API')
    .setDescription('Módulo 1: Organização, Unidades e Acesso')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api', app, SwaggerModule.createDocument(app, config));

  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(','),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    exposedHeaders: ['x-correlation-id'],
  });
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`walletz-med-api rodando em http://localhost:${port}`);
}
void bootstrap();
