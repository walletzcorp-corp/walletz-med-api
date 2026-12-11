import { ValidationError } from '../common/errors/common.errors';

/** Convênio, plano e carteirinha do paciente (RF-PAC-003). */
export class InsuranceRules {
  /** Valida o convênio e devolve os campos normalizados (o plano é opcional). */
  static validate(
    insurerName: string,
    planName: string | null | undefined,
    cardNumber: string,
  ) {
    const insurer = String(insurerName ?? '').trim();
    if (insurer.length < 2) {
      throw new ValidationError('Nome do convênio é obrigatório.');
    }
    const card = String(cardNumber ?? '')
      .trim()
      .toUpperCase();
    if (card.length < 3) {
      throw new ValidationError('Número da carteirinha inválido.');
    }
    const plan = String(planName ?? '').trim() || null;
    return { insurerName: insurer, planName: plan, cardNumber: card };
  }

  /** Validade opcional da carteirinha (AAAA-MM-DD). Pode ser passada: o cadastro vencido fica sinalizado. */
  static validateValidUntil(input: string | null | undefined): Date | null {
    if (!input) {
      return null;
    }
    const date = new Date(input);
    if (Number.isNaN(date.getTime())) {
      throw new ValidationError('Validade da carteirinha inválida.');
    }
    return date;
  }

  /** Carteirinha vencida: validade existe e já passou. */
  static isExpired(validUntil: Date | null, now: Date = new Date()): boolean {
    return validUntil !== null && validUntil.getTime() < now.getTime();
  }
}
