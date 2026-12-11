import { Prisma } from '@prisma/client';

/** FK violada ao excluir linha ainda referenciada (P2003). */
export function isForeignKeyViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003'
  );
}

/**
 * Se o erro for violação de unicidade (P2002), devolve o alvo em minúsculas
 * (ex.: "tenantid,cpf"); caso contrário devolve nulo.
 */
export function uniqueViolationTarget(err: unknown): string | null {
  if (
    !(err instanceof Prisma.PrismaClientKnownRequestError) ||
    err.code !== 'P2002'
  ) {
    return null;
  }
  const target = err.meta?.target;
  return String(target ?? '').toLowerCase();
}
