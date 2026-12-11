/** Dados de identidade usados para comparar dois cadastros. */
export interface IdentityData {
  cpf: string | null;
  cns: string | null;
  searchName: string;
  birthDate: Date;
  phone: string | null;
}

/** CERTAIN = documento igual; PROBABLE = mesmo nome e nascimento; POSSIBLE = indício fraco ou documento divergente. */
export type MatchLevel = 'CERTAIN' | 'PROBABLE' | 'POSSIBLE';

export interface DuplicateMatch {
  level: MatchLevel;
  reasons: string[];
}

/**
 * Detecta possíveis duplicidades entre dois cadastros (RN-009).
 * Apenas SINALIZA: nunca funde nem decide sozinho quando há conflito de identidade.
 */
export class DuplicateDetector {
  /** Compara dois cadastros e devolve o nível de semelhança, ou nulo se não parecem o mesmo paciente. */
  static compare(a: IdentityData, b: IdentityData): DuplicateMatch | null {
    const reasons: string[] = [];
    if (DuplicateDetector.same(a.cpf, b.cpf)) {
      reasons.push('CPF igual');
    }
    if (DuplicateDetector.same(a.cns, b.cns)) {
      reasons.push('CNS igual');
    }
    if (reasons.length > 0) {
      return { level: 'CERTAIN', reasons };
    }
    const sameBirth = a.birthDate.getTime() === b.birthDate.getTime();
    if (!sameBirth) {
      return null;
    }
    if (a.searchName === b.searchName) {
      return DuplicateDetector.nameAndBirthMatch(a, b);
    }
    if (
      DuplicateDetector.same(a.phone, b.phone) &&
      DuplicateDetector.firstName(a) === DuplicateDetector.firstName(b)
    ) {
      return {
        level: 'POSSIBLE',
        reasons: ['Mesmo telefone, primeiro nome e data de nascimento'],
      };
    }
    return null;
  }

  /** Mesmo nome e nascimento: provável duplicidade, ou possível homônimo se os CPFs divergem. */
  private static nameAndBirthMatch(
    a: IdentityData,
    b: IdentityData,
  ): DuplicateMatch {
    const reasons = ['Mesmo nome e data de nascimento'];
    const bothHaveCpf = a.cpf !== null && b.cpf !== null;
    if (bothHaveCpf) {
      reasons.push('CPF divergente (possível homônimo)');
      return { level: 'POSSIBLE', reasons };
    }
    return { level: 'PROBABLE', reasons };
  }

  /** Verdadeiro quando os dois valores existem e são iguais. */
  private static same(x: string | null, y: string | null): boolean {
    return x !== null && y !== null && x === y;
  }

  /** Primeiro nome da chave de busca. */
  private static firstName(data: IdentityData): string {
    return data.searchName.split(' ')[0];
  }
}
