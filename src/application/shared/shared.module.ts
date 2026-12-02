import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { DomainEventsService } from './domain-events.service';
import { StatusHistoryService } from './status-history.service';
import { IdempotencyService } from './idempotency.service';
import { OrgContextService } from './org-context.service';

/** Serviços transversais (auditoria, eventos, histórico, idempotência), disponíveis a todos os módulos. */
@Global()
@Module({
  providers: [
    AuditService,
    DomainEventsService,
    StatusHistoryService,
    IdempotencyService,
    OrgContextService,
  ],
  exports: [
    AuditService,
    DomainEventsService,
    StatusHistoryService,
    IdempotencyService,
    OrgContextService,
  ],
})
export class SharedModule {}
