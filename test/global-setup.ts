import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

/**
 * Recria o schema do banco de teste do zero e aplica TODAS as migrações versionadas.
 * Isso comprova que as migrações são aplicáveis a uma base limpa.
 */
export default async function globalSetup(): Promise<void> {
  const url =
    process.env.TEST_DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5436/walletzmed_test?schema=public';
  const prisma = new PrismaClient({ datasourceUrl: url });
  await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS public CASCADE');
  await prisma.$executeRawUnsafe('CREATE SCHEMA public');
  await prisma.$disconnect();
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
  execSync('npx prisma db seed', {
    env: {
      ...process.env,
      DATABASE_URL: url,
      PLATFORM_ADMIN_EMAIL: 'platform@walletz.test',
      PLATFORM_ADMIN_PASSWORD: 'Plataforma#2026test',
    },
    stdio: 'pipe',
  });
}
