import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CodeGenerator } from '../../entities/codes';

export type CodeKind =
  'unit' | 'resource' | 'catalog' | 'specialty' | 'patient';

const PREFIX: Record<CodeKind, string> = {
  unit: 'UN',
  resource: 'REC',
  catalog: 'CAT',
  specialty: 'ESP',
  patient: 'PAC',
};

const COLUMN: Record<
  CodeKind,
  | 'unitSequence'
  | 'resourceSequence'
  | 'catalogSequence'
  | 'specialtySequence'
  | 'patientSequence'
> = {
  unit: 'unitSequence',
  resource: 'resourceSequence',
  catalog: 'catalogSequence',
  specialty: 'specialtySequence',
  patient: 'patientSequence',
};

/** Gera códigos automáticos e imutáveis por organização (UN-0001, REC-0001, CAT-0001, ESP-0001, PAC-0001). */
@Injectable()
export class CodeSequenceService {
  /**
   * Reserva o próximo número da sequência da organização dentro da transação do chamador.
   * O incremento atômico no banco evita códigos repetidos em requisições simultâneas.
   */
  async next(
    tx: Prisma.TransactionClient,
    organizationId: string,
    kind: CodeKind,
  ): Promise<string> {
    const column = COLUMN[kind];
    const updated = await tx.organization.update({
      where: { id: organizationId },
      data: { [column]: { increment: 1 } },
      select: { [column]: true },
    });
    const sequence = (updated as unknown as Record<string, number>)[column];
    return CodeGenerator.sequential(PREFIX[kind], sequence);
  }
}
