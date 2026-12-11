import { DuplicateDetector, IdentityData } from './patient-duplicates';

function person(over: Partial<IdentityData> = {}): IdentityData {
  return {
    cpf: null,
    cns: null,
    searchName: 'maria da silva',
    birthDate: new Date('1990-05-20T00:00:00Z'),
    phone: null,
    ...over,
  };
}

describe('DuplicateDetector', () => {
  it('CPF igual é duplicidade certa, mesmo com nomes diferentes', () => {
    const result = DuplicateDetector.compare(
      person({ cpf: '52998224725' }),
      person({ cpf: '52998224725', searchName: 'outro nome' }),
    );
    expect(result?.level).toBe('CERTAIN');
    expect(result?.reasons).toContain('CPF igual');
  });

  it('CNS igual é duplicidade certa', () => {
    const result = DuplicateDetector.compare(
      person({ cns: '898001160660001' }),
      person({ cns: '898001160660001', searchName: 'x' }),
    );
    expect(result?.level).toBe('CERTAIN');
  });

  it('mesmo nome e nascimento sem CPF é duplicidade provável', () => {
    const result = DuplicateDetector.compare(person(), person());
    expect(result?.level).toBe('PROBABLE');
  });

  it('mesmo nome e nascimento com CPFs diferentes é só possível (homônimo)', () => {
    const result = DuplicateDetector.compare(
      person({ cpf: '52998224725' }),
      person({ cpf: '11144477735' }),
    );
    expect(result?.level).toBe('POSSIBLE');
    expect(result?.reasons.join(' ')).toContain('homônimo');
  });

  it('mesmo telefone, primeiro nome e nascimento é possível', () => {
    const result = DuplicateDetector.compare(
      person({ phone: '11999998888' }),
      person({ phone: '11999998888', searchName: 'maria souza' }),
    );
    expect(result?.level).toBe('POSSIBLE');
  });

  it('nascimento diferente não é duplicidade, nem com o mesmo nome', () => {
    const result = DuplicateDetector.compare(
      person(),
      person({ birthDate: new Date('1991-05-20T00:00:00Z') }),
    );
    expect(result).toBeNull();
  });

  it('telefone igual com nome diferente não é duplicidade', () => {
    const result = DuplicateDetector.compare(
      person({ phone: '11999998888' }),
      person({ phone: '11999998888', searchName: 'joao pereira' }),
    );
    expect(result).toBeNull();
  });
});
