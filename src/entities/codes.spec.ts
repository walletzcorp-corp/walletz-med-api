import { CodeGenerator } from './codes';

describe('CodeGenerator', () => {
  it('gera código de organização no formato ORG-XXXXXXXX, sem repetir', () => {
    const a = CodeGenerator.organizationCode();
    expect(a).toMatch(/^ORG-[A-Z2-9]{8}$/);
    expect(CodeGenerator.organizationCode()).not.toBe(a);
  });

  it('gera código sequencial por prefixo com 4 dígitos', () => {
    expect(CodeGenerator.sequential('UN', 1)).toBe('UN-0001');
    expect(CodeGenerator.sequential('REC', 42)).toBe('REC-0042');
    expect(CodeGenerator.sequential('CAT', 12345)).toBe('CAT-12345');
  });
});
