import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { StatusHistoryService } from '../shared/status-history.service';

const EXPIRING_WINDOW_DAYS = 30;

/**
 * Rotina de vigência dos vínculos profissionais: expira vínculos vencidos e emite o
 * evento professional_link.expiring para os que vencem em breve. Cada ação carrega o
 * tenant do vínculo e é auditada como ator SYSTEM (BR-ORG-009).
 */
@Injectable()
export class LinkLifecycleService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LinkLifecycleService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly events: DomainEventsService,
    private readonly history: StatusHistoryService,
  ) {}

  /** Agenda a rotina a cada hora quando ENABLE_JOBS=true. */
  onModuleInit(): void {
    if (process.env.ENABLE_JOBS === 'true') {
      this.timer = setInterval(
        () => void this.run(new Date()).catch((e) => this.logger.error(e)),
        3_600_000,
      );
    }
  }

  /** Cancela o agendamento ao encerrar a aplicação. */
  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  /** Executa uma varredura: devolve quantos vínculos expiraram e quantos alertas foram emitidos. */
  async run(now: Date) {
    const expired = await this.expireOverdue(now);
    const alerts = await this.alertExpiring(now);
    return { expired, alerts };
  }

  /** Marca como Expirado os vínculos vigentes cuja data final já passou. */
  private async expireOverdue(now: Date): Promise<number> {
    const overdue = await this.prisma.professionalLink.findMany({
      where: { status: 'ACTIVE', endsAt: { lte: now } },
    });
    for (const link of overdue) {
      await this.prisma.$transaction(async (tx) => {
        await tx.professionalLink.update({
          where: { id: link.id },
          data: { status: 'EXPIRED', rowVersion: { increment: 1 } },
        });
        await this.history.record(
          {
            tenantId: link.tenantId,
            objectType: 'ProfessionalLink',
            objectId: link.id,
            from: 'ACTIVE',
            to: 'EXPIRED',
            reason: 'Vigência encerrada',
          },
          tx,
        );
        await this.audit.record(
          {
            tenantId: link.tenantId,
            unitId: link.unitId,
            actorType: 'SYSTEM',
            actorId: null,
            action: 'LINK_EXPIRED',
            object: `ProfessionalLink:${link.id}`,
          },
          tx,
        );
      });
    }
    return overdue.length;
  }

  /** Emite um alerta (uma vez) por vínculo que vence nos próximos 30 dias. */
  private async alertExpiring(now: Date): Promise<number> {
    const limit = new Date(now.getTime() + EXPIRING_WINDOW_DAYS * 86_400_000);
    const expiring = await this.prisma.professionalLink.findMany({
      where: { status: 'ACTIVE', endsAt: { gt: now, lte: limit } },
    });
    let emitted = 0;
    for (const link of expiring) {
      const already = await this.prisma.domainEvent.count({
        where: {
          tenantId: link.tenantId,
          type: 'professional_link.expiring',
          payload: { path: ['linkId'], equals: link.id },
        },
      });
      if (already === 0) {
        await this.events.publish(
          'professional_link.expiring',
          { linkId: link.id, endsAt: link.endsAt },
          { tenantId: link.tenantId, unitId: link.unitId },
        );
        emitted += 1;
      }
    }
    return emitted;
  }
}
