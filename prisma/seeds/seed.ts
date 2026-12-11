import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';

const prisma = new PrismaClient();

const configurations = [
  {
    code: 'BR_SP',
    name: 'Brasil - São Paulo',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },
  {
    code: 'BR_RJ',
    name: 'Brasil - Rio de Janeiro',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },
  {
    code: 'BR_MG',
    name: 'Brasil - Minas Gerais',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },
  {
    code: 'BR_ES',
    name: 'Brasil - Espírito Santo',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },

  // --- Sul
  {
    code: 'BR_PR',
    name: 'Brasil - Paraná',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },
  {
    code: 'BR_SC',
    name: 'Brasil - Santa Catarina',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },
  {
    code: 'BR_RS',
    name: 'Brasil - Rio Grande do Sul',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },

  // --- Centro-Oeste
  {
    code: 'BR_DF',
    name: 'Brasil - Distrito Federal',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },
  {
    code: 'BR_GO',
    name: 'Brasil - Goiás',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
  },
  {
    code: 'BR_MT',
    name: 'Brasil - Mato Grosso',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Cuiaba',
  },
  {
    code: 'BR_MS',
    name: 'Brasil - Mato Grosso do Sul',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Campo_Grande',
  },

  // --- Nordeste
  {
    code: 'BR_AL',
    name: 'Brasil - Alagoas',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Maceio',
  },
  {
    code: 'BR_BA',
    name: 'Brasil - Bahia',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Bahia',
  },
  {
    code: 'BR_CE',
    name: 'Brasil - Ceará',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Fortaleza',
  },
  {
    code: 'BR_MA',
    name: 'Brasil - Maranhão',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Fortaleza',
  },
  {
    code: 'BR_PB',
    name: 'Brasil - Paraíba',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Fortaleza',
  },
  {
    code: 'BR_PE',
    name: 'Brasil - Pernambuco',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Recife',
  },
  {
    code: 'BR_PI',
    name: 'Brasil - Piauí',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Fortaleza',
  },
  {
    code: 'BR_RN',
    name: 'Brasil - Rio Grande do Norte',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Fortaleza',
  },
  {
    code: 'BR_SE',
    name: 'Brasil - Sergipe',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Maceio',
  },

  // --- Norte
  {
    code: 'BR_AC',
    name: 'Brasil - Acre',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Rio_Branco',
  },
  {
    code: 'BR_AM',
    name: 'Brasil - Amazonas',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Manaus',
  },
  {
    code: 'BR_AP',
    name: 'Brasil - Amapá',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Belem',
  },
  {
    code: 'BR_PA',
    name: 'Brasil - Pará',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Belem',
  },
  {
    code: 'BR_RO',
    name: 'Brasil - Rondônia',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Porto_Velho',
  },
  {
    code: 'BR_RR',
    name: 'Brasil - Roraima',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Boa_Vista',
  },
  {
    code: 'BR_TO',
    name: 'Brasil - Tocantins',
    currency: 'BRL',
    locale: 'pt-BR',
    timezone: 'America/Araguaina',
  },
];

/** Cria (se faltar) o tenant da plataforma e o administrador da plataforma. Registra auditoria de BOOTSTRAP. */
async function bootstrapPlatform() {
  const email = process.env.PLATFORM_ADMIN_EMAIL;
  const password = process.env.PLATFORM_ADMIN_PASSWORD;
  if (!email || !password) {
    console.log(
      'PLATFORM_ADMIN_EMAIL/PASSWORD não definidos: administrador da plataforma NÃO criado.',
    );
    return;
  }
  if (password.length < 10) {
    throw new Error('PLATFORM_ADMIN_PASSWORD deve ter ao menos 10 caracteres.');
  }
  const existing = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });
  if (existing) {
    console.log('Administrador da plataforma já existe.');
    return;
  }
  const tenant = await prisma.tenant.create({
    data: { key: randomBytes(32).toString('hex') },
  });
  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: email.toLowerCase(),
      name: 'Administrador da Plataforma',
      status: 'ACTIVE',
      passwordHash: await bcrypt.hash(password, 11),
    },
  });
  await prisma.membership.create({
    data: { tenantId: tenant.id, userId: user.id, role: 'PLATFORM_ADMIN' },
  });
  await prisma.audit.create({
    data: {
      tenantId: tenant.id,
      actorType: 'BOOTSTRAP',
      actor: null,
      action: 'PLATFORM_BOOTSTRAP',
      object: `User:${user.id}`,
      result: 'SUCCESS',
      origin: 'prisma/seeds/seed.ts',
      correlationId: 'seed-bootstrap',
    },
  });
  console.log('Administrador da plataforma criado.');
}

async function main() {
  for (const config of configurations) {
    await prisma.regionalConfiguration.upsert({
      where: { code: config.code },
      update: config, //se ja existir ele atualiza os dados
      create: config, //se nao existir ele insere os dados
    });
  }
  await bootstrapPlatform();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
