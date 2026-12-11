import { Prisma } from '@prisma/client';
import { isForeignKeyViolation, uniqueViolationTarget } from './prisma-errors';

function prismaError(code: string, target?: string[]) {
  return new Prisma.PrismaClientKnownRequestError('erro', {
    code,
    clientVersion: 'teste',
    meta: { target },
  });
}

describe('prisma-errors', () => {
  it('uniqueViolationTarget devolve o alvo da violação P2002 em minúsculas', () => {
    const error = prismaError('P2002', ['tenantId', 'cpf']);
    expect(uniqueViolationTarget(error)).toContain('cpf');
  });

  it('uniqueViolationTarget devolve nulo para outros erros', () => {
    expect(uniqueViolationTarget(prismaError('P2003'))).toBeNull();
    expect(uniqueViolationTarget(new Error('x'))).toBeNull();
  });

  it('isForeignKeyViolation reconhece P2003', () => {
    expect(isForeignKeyViolation(prismaError('P2003'))).toBe(true);
    expect(isForeignKeyViolation(prismaError('P2002'))).toBe(false);
  });
});
