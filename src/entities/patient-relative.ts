import { ConflictError, ValidationError } from '../common/errors/common.errors';
import { Cpf } from './cpf';
import { Phone } from './phone';
import { PatientRules } from './patient.entity';

export const RELATIVE_KINDS = [
  'LEGAL_GUARDIAN',
  'EMERGENCY_CONTACT',
  'COMPANION',
];

export interface RelativeInput {
  kind: string;
  relationship: string;
  name: string;
  phone?: string | null;
  cpf?: string | null;
  canConsent?: boolean;
  canViewRecords?: boolean;
  canPickUpDocuments?: boolean;
}

export interface RelativeData {
  kind: string;
  relationship: string;
  name: string;
  phone: string | null;
  cpf: string | null;
  canConsent: boolean;
  canViewRecords: boolean;
  canPickUpDocuments: boolean;
}

/** Regras de responsáveis, contatos de emergência e acompanhantes (RF-PAC-002 e RF-PAC-013). */
export class RelativeRules {
  /**
   * Valida e normaliza o vínculo. Regras: contato de emergência exige telefone;
   * somente o responsável legal pode consentir em nome do paciente.
   */
  static validate(input: RelativeInput): RelativeData {
    if (!RELATIVE_KINDS.includes(input.kind)) {
      throw new ValidationError('Tipo de vínculo inválido.');
    }
    const relationship = String(input.relationship ?? '').trim();
    if (relationship.length === 0) {
      throw new ValidationError('Parentesco é obrigatório.');
    }
    const phone = Phone.normalizeOptional(input.phone);
    if (input.kind === 'EMERGENCY_CONTACT' && phone === null) {
      throw new ValidationError(
        'Contato de emergência exige telefone para localização.',
      );
    }
    const canConsent = input.canConsent === true;
    if (canConsent && input.kind !== 'LEGAL_GUARDIAN') {
      throw new ValidationError(
        'Somente o responsável legal pode consentir em nome do paciente.',
      );
    }
    return {
      kind: input.kind,
      relationship,
      name: PatientRules.validateName(input.name),
      phone,
      cpf: Cpf.validateOptional(input.cpf),
      canConsent,
      canViewRecords: input.canViewRecords === true,
      canPickUpDocuments: input.canPickUpDocuments === true,
    };
  }

  /** Paciente menor de idade precisa de ao menos um responsável legal ativo (RN: menor sem responsável válido). */
  static assertMinorHasGuardian(
    isMinor: boolean,
    activeGuardians: number,
  ): void {
    if (isMinor && activeGuardians === 0) {
      throw new ConflictError(
        'Paciente menor de idade precisa de um responsável legal ativo.',
      );
    }
  }
}
