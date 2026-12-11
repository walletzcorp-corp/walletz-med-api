import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { DomainEventsService } from './domain-events.service';
import { StatusHistoryService } from './status-history.service';
import { IdempotencyService } from './idempotency.service';
import { OrgContextService } from './org-context.service';
import { CodeSequenceService } from './code-sequence.service';
import { Mailer, selectMailer } from './mailer';

/** Serviços transversais (auditoria, eventos, histórico, idempotência), disponíveis a todos os módulos. */
@Global()
@Module({
  providers: [
    AuditService,
    DomainEventsService,
    StatusHistoryService,
    IdempotencyService,
    OrgContextService,
    CodeSequenceService,
    { provide: Mailer, useFactory: selectMailer },
  ],
  exports: [
    AuditService,
    DomainEventsService,
    StatusHistoryService,
    IdempotencyService,
    OrgContextService,
    CodeSequenceService,
    Mailer,
  ],
})
export class SharedModule {}
