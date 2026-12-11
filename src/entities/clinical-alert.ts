import { ConflictError, ValidationError } from '../common/errors/common.errors';

export const ALERT_TYPES = ['ALLERGY', 'CONDITION', 'WARNING'];
export const ALERT_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH'];

/** Alertas clínicos do cabeçalho do paciente: alergias, condições e avisos (RF-PAC-006). */
export class ClinicalAlertRules {
  /** Valida tipo, gravidade e descrição; devolve os valores normalizados. */
  static validate(type: string, severity: string, description: string) {
    if (!ALERT_TYPES.includes(type)) {
      throw new ValidationError('Tipo de alerta inválido.');
    }
    if (!ALERT_SEVERITIES.includes(severity)) {
      throw new ValidationError('Gravidade do alerta inválida.');
    }
    const text = String(description ?? '').trim();
    if (text.length < 2) {
      throw new ValidationError('Descrição do alerta é obrigatória.');
    }
    return { type, severity, description: text };
  }

  /** Alerta resolvido não volta a ficar ativo: registra-se um novo alerta. */
  static assertResolvable(status: string): void {
    if (status !== 'ACTIVE') {
      throw new ConflictError('Este alerta já foi resolvido.');
    }
  }
}
