import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DomainExceptionFilter } from './common/filters/domain-exception.filter';
import { requestContextMiddleware } from './common/context/request-context';

/** Configuração compartilhada entre main.ts e os testes de API (pipes, filtros, contexto). */
export function configureApp(app: INestApplication): void {
  app.use(requestContextMiddleware);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new DomainExceptionFilter());
}
