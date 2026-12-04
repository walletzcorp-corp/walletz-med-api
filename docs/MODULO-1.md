# Módulo 1 — Organização, Unidades e Acesso

Guia operacional do módulo (API + front). Para instalar Node/Git/Docker veja o [SETUP.md](../SETUP.md).

## Como subir tudo localmente

### 1. Banco de dados
- **Com Docker:** `npm run db:up`
- **Sem Docker:** `npm run db:local` (PostgreSQL embutido na porta 5436; deixe o terminal aberto).

### 2. Variáveis de ambiente (API)
Copie `.env.example` para `.env` e preencha. Os valores **obrigatórios** sem padrão seguro:

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | Conexão PostgreSQL. |
| `JWT_SECRET` | Assinatura dos tokens (mín. 32 caracteres; a API não sobe sem ele). |
| `PLATFORM_ADMIN_EMAIL` / `PLATFORM_ADMIN_PASSWORD` | Administrador da plataforma criado pelo seed (senha: mín. 10 caracteres, letras e números). |
| `CORS_ORIGINS` | Origens do front permitidas (padrão `http://localhost:5173`). |
| `MFA_ENCRYPTION_KEY` | (opcional) chave para cifrar segredos TOTP; sem ela usa `JWT_SECRET`. |
| `CNPJ_LOOKUP_PROVIDER` | `brasilapi` (padrão) ou `none`. Depende de rede quando `brasilapi`. |
| `SSO_OIDC_*` | Sem estes valores o SSO aparece como “não configurado” (ver limitações). |
| `ENABLE_JOBS` | `true` liga a rotina horária de vigência dos vínculos profissionais. |

Nunca versione `.env`. Não há senha padrão: o seed **não** cria usuário se `PLATFORM_ADMIN_PASSWORD` estiver vazio.

### 3. Migrações e seed
```bash
npx prisma migrate deploy   # aplica as migrações versionadas
npx prisma db seed          # configurações regionais + administrador da plataforma
```
O seed é idempotente. **Não há dados de demonstração**: o primeiro cliente é criado pela própria interface (Plataforma → Novo cliente).

### 4. API
```bash
npm run build && npm run start:prod   # ou: npm run dev
```
Swagger em `/api`.

### 5. Front (`walletz-med-front`)
```bash
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm install
npm run dev              # http://localhost:5173
```

### Primeiro acesso
1. Entre com o administrador da plataforma (e-mail/senha do `.env` da API).
2. **Plataforma → Novo cliente**: informe CNPJ, regional e o administrador do cliente.
3. A tela mostra o **link de convite** (não há provedor de e-mail): envie por canal seguro.
4. O administrador aceita o convite, entra, envia a organização para validação e a ativa; depois cria unidades, usuários etc.

## Testes

| Comando (em `walletz-med-api`) | O que roda |
|---|---|
| `npm test` | Unitários (CNPJ, state machines, autorização, TOTP, sanitização, telefone, nome, códigos automáticos, registro em conselho, unidade). |
| `npm run test:e2e` | API + PostgreSQL real (banco `walletzmed_test` é **recriado** a cada execução): provisionamento, unidades, isolamento entre tenants, acesso/RBAC/MFA/convites, auditoria, cadastros, suporte temporário, ajustes do módulo (CNPJ/endereço, recuperação de senha, promoção a admin, catálogo por unidade, recursos compartilhados). |
| `npm run test:all` | Tudo acima. |
| `npm run typecheck`, `npm run format:check`, `npm run build` | Qualidade estática e compilação. |

Testes de interface (em `walletz-med-front`): `npm run test:e2e` (Playwright). Pré-requisitos: API rodando (padrão `http://localhost:3100`, configurável por `E2E_API_URL`), banco migrado, seed da plataforma, e as variáveis `E2E_PLATFORM_EMAIL` / `E2E_PLATFORM_PASSWORD` apontando para o administrador da plataforma. Instale o navegador uma vez: `npx playwright install chromium`.

## Mapa de rotas
`/auth/*`, `/tenants`, `/organization`, `/regional-configurations`, `/units`, `/users`, `/memberships/:id`, `/professionals`, `/links/*`, `/specialties`, `/resources`, `/catalog/services`, `/support-access`, `/audit`.
Todas exigem token, exceto `POST /auth/login`, `POST /auth/invites/accept` e `/auth/sso/*`. O tenant **nunca** vem do cliente: é derivado da sessão no servidor.
