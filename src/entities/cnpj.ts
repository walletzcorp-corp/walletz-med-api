/**
 * Value object de CNPJ.
 *
 * Aceita o CNPJ numérico (legado) e o alfanumérico (padrão oficial da Receita
 * Federal): 12 posições de raiz+ordem em [0-9A-Z] seguidas de 2 dígitos
 * verificadores numéricos. O valor é sempre guardado como TEXTO, sem máscara,
 * em maiúsculas, preservando zeros à esquerda e letras.
 *
 * Importante: "válido" aqui significa apenas que passou na validação
 * matemática. Não indica que o cadastro exista na Receita Federal.
 */

const PESOS_PRIMEIRO_DV = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_SEGUNDO_DV = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const FORMATO_BASE = /^[0-9A-Z]{12}[0-9]{2}$/;
const CODIGO_ASCII_ZERO = 48;

export class Cnpj {
  private constructor(readonly value: string) {}

  /**
   * Remove máscara (. / -) e espaços e converte letras para maiúsculas.
   * Não remove letras: o CNPJ alfanumérico precisa delas.
   */
  static normalize(input: string): string {
    return String(input ?? '')
      .replace(/[.\-/\s]/g, '')
      .toUpperCase();
  }

  /**
   * Indica se o texto é um CNPJ (numérico ou alfanumérico) com dígitos
   * verificadores corretos.
   */
  static isValid(input: string): boolean {
    const normalized = Cnpj.normalize(input);
    if (!FORMATO_BASE.test(normalized)) {
      return false;
    }
    if (Cnpj.isRepeatedSequence(normalized)) {
      return false;
    }
    const base = normalized.slice(0, 12);
    const informed = normalized.slice(12);
    return Cnpj.calculateCheckDigits(base) === informed;
  }

  /**
   * Cria o value object ou lança erro se o CNPJ for inválido.
   */
  static create(input: string): Cnpj {
    if (!Cnpj.isValid(input)) {
      throw new Error('CNPJ inválido.');
    }
    return new Cnpj(Cnpj.normalize(input));
  }

  /**
   * Calcula os dois dígitos verificadores de uma base de 12 caracteres.
   * Cada caractere vale (código ASCII - 48): '0'..'9' => 0..9 e 'A'..'Z' => 17..42.
   */
  static calculateCheckDigits(base: string): string {
    const first = Cnpj.calculateDigit(base, PESOS_PRIMEIRO_DV);
    const second = Cnpj.calculateDigit(base + first, PESOS_SEGUNDO_DV);
    return `${first}${second}`;
  }

  /**
   * Retorna o CNPJ com máscara (XX.XXX.XXX/XXXX-XX).
   */
  formatted(): string {
    const v = this.value;
    return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8, 12)}-${v.slice(12)}`;
  }

  /**
   * Retorna os 8 primeiros caracteres (raiz), que identificam a empresa.
   */
  root(): string {
    return this.value.slice(0, 8);
  }

  /**
   * Retorna os 4 caracteres de ordem (estabelecimento: matriz = 0001).
   */
  branch(): string {
    return this.value.slice(8, 12);
  }

  /**
   * Calcula um dígito verificador: soma ponderada módulo 11.
   * Resto menor que 2 gera dígito 0; caso contrário, 11 - resto.
   */
  private static calculateDigit(text: string, weights: number[]): number {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += (text.charCodeAt(i) - CODIGO_ASCII_ZERO) * weights[i];
    }
    const remainder = sum % 11;
    if (remainder < 2) {
      return 0;
    }
    return 11 - remainder;
  }

  /**
   * Rejeita sequências com todos os caracteres iguais (ex.: 00000000000000).
   */
  private static isRepeatedSequence(text: string): boolean {
    return text.split('').every((char) => char === text[0]);
  }
}
