# 05 — Arquitetura Técnica, Código Atual (`walletz-med-api`) e Modelo de Dados

> **Fontes consolidadas:** Código-fonte em `src/`, `prisma/schema.prisma`, `docs/MODULO-1.md`, `docs/DECISOES-TECNICAS.md`, `docs/REQUISITOS-E-LIMITACOES.md`, `package.json`, além das seções 12, 13 e 14 de `Walletz_Med_Documentacao_Requisitos_e_Telas.pdf`.

---

## 1. Arquitetura Alvo da Plataforma vs. Stack Atual

### 1.1 Arquitetura Técnica Recomendada (Plataforma Completa)
A especificação recomenda iniciar com um **monólito modular orientado a domínios**, eventos confiáveis (Outbox) e conectores desacoplados, extraindo microsserviços apenas quando escala, autonomia ou isolamento justificarem o custo.

| Bloco | Responsabilidade | Tecnologia Prevista | Status Atual no Repositório |
|---|---|---|---|
| **Web / BFF** | Experiência por papel e políticas de frontend | Next.js / React | `walletz-med-front` (React + MUI) em repo irmão |
| **Aplicação Modular** | Domínios de negócio | .NET, Java/Kotlin ou **NestJS** | **NestJS 11 + TypeScript 5.7** (`walletz-med-api`) |
| **Transacional** | Dados operacionais e consistência | **PostgreSQL** | **PostgreSQL + Prisma ORM 6.10** |
| **Cache / Sessão** | Cache controlado, locks e rate limiting | Redis | Ainda não integrado (controle de login em banco) |
| **Eventos / Filas** | Processamento assíncrono e integrações | RabbitMQ / Kafka / gerenciado | Tabela `domain_event` (Outbox) criada; sem worker consumidor |
| **Arquivos** | Exames, documentos e exportações criptografadas | Object Storage compatível S3 | Ainda não integrado (Módulos futuros) |
| **Pesquisa** | Busca autorizada e indexação | OpenSearch / Elasticsearch | Ainda não integrado |
| **Observabilidade** | Métricas, logs e traces | OpenTelemetry + stack | `correlationId` por requisição; sem stack OTel |
| **Identidade** | OIDC, MFA, SSO e federação | IdP compatível | JWT curto + TOTP RFC 6238 manual; adapter SSO retorna 501 |

### 1.2 Padrões Arquiteturais Essenciais (Plataforma)
- **Outbox Transacional** (`domain_event`) para eventos que saem do banco + consumers idempotentes.
- **Saga / Compensação** para o ciclo fechado: `procedimento → estoque → cobrança → repasse`.
- **API Contract-First**, versionamento, `correlation_id` e webhooks assinados.
- **Segregação por Tenant** em domínio, repositório, cache, fila, arquivo e busca.

### 1.3 Núcleo Canônico FHIR R4 Previsto (Módulos Clínicos e Integrações)
- **Identidade e Estrutura:** `Patient`, `RelatedPerson`, `Practitioner`, `PractitionerRole`, `Organization`, `Location`, `Device`.
- **Agenda e Atendimento:** `Schedule`, `Slot`, `Appointment`, `Encounter`.
- **Clínico:** `Observation`, `Condition`, `AllergyIntolerance`, `MedicationRequest`, `MedicationAdministration`, `CarePlan`, `CareTeam`, `Goal`, `ServiceRequest`, `DiagnosticReport`, `DocumentReference`.
- **Governança:** `Consent`, `Provenance`, `AuditEvent`.

---

## 2. Estrutura do Código Atual (`walletz-med-api`)

### 2.1 Organização em Camadas (DDD Pragmático)
```text
src/
├── main.ts                          # Bootstrap NestJS + Swagger (/api)
├── app.setup.ts                     # Middleware de RequestContext, ValidationPipe (whitelist + forbidNonWhitelisted), DomainExceptionFilter
├── app.module.ts                    # Composição dos módulos NestJS
├── prisma/                          # PrismaModule, PrismaService, mapeamento de erros
├── common/
│   ├── context/request-context.ts   # AsyncLocalStorage com identity, correlationId, origin, ip
│   ├── errors/                      # DomainError + erros HTTP mapeados (400/401/403/404/409/422)
│   ├── filters/                     # DomainExceptionFilter
│   ├── security/                    # authorization.ts, permissions.ts, decorators.ts, crypto.ts, password.ts, sanitize.ts, totp.ts
│   └── state/state-machine.ts       # assertTransition e tabelas de transição explícitas
├── entities/                        # Regras puras de domínio sem dependência de banco/HTTP
│   ├── cnpj.ts                      # Validação/normalização alfanumérica + cálculo DV
│   ├── codes.ts                     # CodeGenerator (ORG-XXXXXXXX, UN-0001, REC-0001, CAT-0001, ESP-0001)
│   ├── council-registration.ts      # Validação de conselho profissional + UF
│   ├── organization.entity.ts
│   ├── unit.entity.ts               # UnitRules (UFs, 12 fusos BR, checklist ativação, assertAllowsOperations)
│   ├── person-name.ts
│   └── phone.ts
├── application/                     # Casos de uso e serviços de aplicação
│   ├── auth/                        # AccessGuard, IdentityLoader, AuthService, MfaService, PasswordResetService, SsoProvider
│   ├── organization/                # OrganizationService, CnpjLookup (BrasilAPI / none)
│   ├── tenant/                      # TenantsService
│   ├── regional.configuration/      # RegionalConfigurationService
│   ├── unit/                        # UnitService
│   ├── user/                        # UserService (convites, status, memberships, promote-admin)
│   ├── professional/                # ProfessionalService, LinkLifecycleService (job horário de vigência)
│   ├── resource/                    # ResourceService (salas, poltronas, equipamentos, compartilhamento)
│   ├── catalog/                     # CatalogService (especialidades, serviços, preços, catálogo por unidade)
│   ├── support/                     # SupportService (solicitação, aprovação, rejeição, revogação, sessão)
│   └── shared/                      # AuditService, IdempotencyService, DomainEventsService, StatusHistoryService, CodeSequenceService, OrgContextService, Mailer
└── apresentation/                   # Controllers HTTP REST + DTOs com class-validator
```

> **Convenção Obrigatória de Código do Projeto:** Sem operadores ternários (`? :`) e com comentário descritivo em cada método.

---

## 3. Fluxo de Requisição, Segurança e Isolamento Multi-Tenant

```mermaid
sequenceDiagram
    participant C as Cliente HTTP
    participant MW as requestContextMiddleware
    participant Guard as AccessGuard (Global)
    participant JWT as JwtService
    participant Loader as IdentityLoader
    participant MFA as MfaService
    participant Ctrl as Controller / Service
    participant DB as PostgreSQL (Prisma)

    C->>MW: Request + Authorization: Bearer + [x-mfa-code]
    MW->>MW: Gera/propaga correlationId, origin, ip (AsyncLocalStorage)
    MW->>Guard: canActivate()
    alt Rota marcada com @Public()
        Guard->>Ctrl: Prossegue sem identidade
    else Rota Protegida
        Guard->>JWT: verifyAsync(token)
        JWT-->>Guard: { sub, tid, sid?, iat }
        Guard->>Loader: load(payload)
        Loader->>DB: Buscar User + Memberships + Tenant (e SupportAccess se sid)
        Note over Loader: Valida user.status=ACTIVE, tenant.status=ACTIVE,<br/>iat >= tokensValidAfter, janela de suporte
        Loader-->>Guard: AuthIdentity (tenantId vem EXCLUSIVAMENTE do servidor)
        Guard->>Guard: Verifica @RequirePermission() via hasPermission()
        alt Sem permissão
            Guard->>DB: AuditService.record(ACCESS_DENIED)
            Guard-->>C: 403 Forbidden
        else Com permissão
            opt Permissão crítica (membership:manage, org:status, user:manage) & mfaEnabled
                Guard->>MFA: assertCriticalAction(identity, x-mfa-code)
            end
            Guard->>Ctrl: Executa caso de uso com tenantId do RequestContext
            Ctrl->>DB: Queries com WHERE tenant_id = ... e FK composta (id, tenant_id)
            Ctrl-->>C: 200 / 201 / 404 (para IDs de outro tenant)
        end
    end
```

### Detalhes Críticos de Segurança Implementados
1. **Isolamento no Banco:** Todas as tabelas de negócio possuem `tenant_id` e chaves estrangeiras compostas `(id, tenant_id)` — o PostgreSQL recusa associações entre tenants mesmo em caso de bug na API. Não utiliza Row-Level Security (RLS).
2. **Bloqueio de `tenantId` externo:** `ValidationPipe` (`forbidNonWhitelisted: true`) e regras de serviço rejeitam `tenantId` vindo no corpo/query (`400`). IDs pertencentes a outro tenant respondem `404` (indistinguível de inexistente).
3. **Sessão Curta + Invalidação Imediata:** `IdentityLoader` recarrega usuário, tenant e vínculos a cada requisição; bloqueios, expiração de vínculo, suspensão de tenant, troca de senha (`tokensValidAfter`) e revogação de suporte têm efeito imediato.
4. **MFA TOTP (RFC 6238):** Implementado manualmente, validado com vetores RFC, segredo cifrado com AES-256-GCM. Exigido no cabeçalho `x-mfa-code` quando o ator tem MFA habilitado para ações críticas: `membership:manage`, `org:status`, `user:manage`.
5. **Lockout de Login:** Bloqueio após 5 falhas consecutivas de login (`failedLogins`, `lockedUntil`).
6. **Auditoria Append-Only no Banco:** Triggers no PostgreSQL recusam `UPDATE` e `DELETE` em `audit_event` e `status_history`. `sanitizeForAudit` substitui chaves sensíveis (`pass|senha|token|secret|segredo|hash|mfa|authorization|cookie`) por `[REDACTED]` e trunca strings em 200 caracteres.

---

## 4. Diagrama Entidade-Relacionamento Atual (`prisma/schema.prisma`)

```mermaid
erDiagram
    TENANT ||--o| ORGANIZATION : "1:1 (transação única)"
    TENANT ||--o{ APP_USER : "possui"
    REGIONAL_CONFIGURATION ||--o{ ORGANIZATION : "configura"
    ORGANIZATION ||--o{ UNITS : "administra (id, tenant_id)"

    APP_USER ||--o{ MEMBERSHIP : "tem vínculos"
    UNITS ||--o{ MEMBERSHIP : "escopo opcional"
    APP_USER ||--o{ INVITE : "recebe"
    APP_USER ||--o{ PASSWORD_RESET_TOKEN : "solicita"

    PROFESSIONAL ||--o{ PROFESSIONAL_LINK : "atua via"
    UNITS ||--o{ PROFESSIONAL_LINK : "em"
    PROFESSIONAL ||--o{ PROFESSIONAL_SPECIALTY : "possui"
    SPECIALTY ||--o{ PROFESSIONAL_SPECIALTY : "agrupa"

    UNITS ||--o{ RESOURCE : "possui"
    RESOURCE ||--o{ RESOURCE_UNIT_SHARE : "compartilhado em"
    UNITS ||--o{ RESOURCE_UNIT_SHARE : "acessa"

    SPECIALTY ||--o{ CATALOG_SERVICE : "classifica"
    CATALOG_SERVICE ||--o{ PRICE_RULE : "precifica"
    UNITS ||--o{ UNIT_CATALOG_ITEM : "habilita serviço/preço"

    TENANT ||--o{ AUDIT_EVENT : "registra (append-only)"
    TENANT ||--o{ STATUS_HISTORY : "registra (append-only)"
    TENANT ||--o{ DOMAIN_EVENT : "outbox"
    TENANT ||--o{ IDEMPOTENCY_KEY : "deduplica"
    TENANT ||--o{ SUPPORT_ACCESS : "autoriza janela"
```

---

## 5. Matriz de Permissões RBAC Implementada (`src/common/security/permissions.ts`)

O papel concede apenas a **AÇÃO**; o **ESCOPO** (`unitId = null` para organização inteira `'ALL'`, ou `unitId` específico) e a **VIGÊNCIA** (`startsAt`, `endsAt`, `status = 'ACTIVE'`) vêm do `Membership`.

| Papel (`Role`) | Permissões Concedidas |
|---|---|
| `PLATFORM_ADMIN` | `tenant:provision`, `support:request`, `regional:read` *(Não lê dados clínicos/negócio do cliente)* |
| `ORG_ADMIN` | Todas as permissões do Módulo 1 **exceto** `tenant:provision` e `support:request` |
| `UNIT_MANAGER` | `org:read`, `unit:read`, `regional:read`, `unit:write`, `user:read`, `professional:read`, `link:manage`, `resource:read`, `resource:write`, `catalog:read` |
| `TECH_RESPONSIBLE` | `org:read`, `unit:read`, `regional:read`, `professional:read`, `professional:write`, `link:manage`, `resource:read`, `catalog:read` |
| `PROFESSIONAL` | `org:read`, `unit:read`, `regional:read`, `professional:read`, `resource:read`, `catalog:read` |
| `RECEPTION` | `org:read`, `unit:read`, `regional:read`, `professional:read`, `resource:read`, `catalog:read` |
| `FINANCE_STOCK` | `org:read`, `unit:read`, `regional:read`, `catalog:read` |
| `AUDITOR` | `org:read`, `unit:read`, `regional:read`, `user:read`, `professional:read`, `resource:read`, `catalog:read`, `audit:read` |
| `SUPPORT` | `org:read`, `unit:read`, `regional:read`, `user:read`, `professional:read`, `resource:read`, `catalog:read` *(somente leitura durante janela aprovada)* |

---

## 6. Mapa Completo de Rotas REST da API (Módulo 1)

| Grupo | Rota | Método | Permissão / Acesso |
|---|---|---|---|
| **Auth** | `/auth/login` | `POST` | `@Public()` |
| | `/auth/password/forgot` | `POST` | `@Public()` |
| | `/auth/password/reset` | `POST` | `@Public()` |
| | `/auth/invites/accept` | `POST` | `@Public()` |
| | `/auth/sso/providers`, `/auth/sso/start` | `GET` | `@Public()` *(retorna não configurado/501)* |
| | `/auth/me` | `GET` | Autenticado |
| | `/auth/mfa/setup`, `/auth/mfa/enable`, `/auth/mfa/disable` | `POST` | Autenticado |
| **Tenants (ADM)** | `/tenants` | `POST`, `GET` | `tenant:provision` |
| | `/tenants/cnpj-lookup/:cnpj` | `GET` | `tenant:provision` |
| | `/tenants/audit/logs` | `GET` | `tenant:provision` |
| | `/tenants/:id/history` | `GET` | `tenant:provision` |
| | `/tenants/:id/status` | `PATCH` | `tenant:provision` |
| **Organização** | `/organization` | `GET`, `PATCH` | `org:read` / `org:write` |
| | `/organization/status` | `POST` | `org:status` *(MFA se ativo)* |
| | `/organization/history` | `GET` | `org:read` |
| | `/organization/cnpj-lookup/:cnpj` | `GET` | Autenticado |
| **Regional** | `/regional-configurations` | `GET` | `regional:read` |
| **Unidades** | `/units`, `/units/:id`, `/units/:id/history` | `GET` | `unit:read` |
| | `/units`, `/units/:id` | `POST`, `PATCH` | `unit:write` |
| | `/units/:id/status` | `POST` | `unit:status` |
| **Usuários** | `/users`, `/users/:id`, `/users/:id/history` | `GET` | `user:read` |
| | `/users/invite`, `/users/:id/resend-invite` | `POST` | `user:invite` |
| | `/users/:id/status` | `POST` | `user:manage` *(MFA se ativo)* |
| | `/users/:id/memberships`, `/users/:id/promote-admin`, `/memberships/:id` | `POST`, `PATCH` | `membership:manage` *(MFA se ativo)* |
| **Profissionais** | `/professionals`, `/professionals/:id`, `/professionals/:id/links`, `/professionals/:id/eligibility` | `GET` | `professional:read` |
| | `/professionals`, `/professionals/:id` | `POST`, `PATCH` | `professional:write` |
| | `/links/expiring` | `GET` | `link:manage` |
| | `/professionals/:id/links`, `/links/:id/status` | `POST` | `link:manage` |
| **Especialidades** | `/specialties` | `GET` | `catalog:read` |
| | `/specialties`, `/specialties/:id` | `POST`, `PATCH` | `catalog:write` |
| **Recursos** | `/resources`, `/resources/:id`, `/resources/:id/history` | `GET` | `resource:read` |
| | `/resources`, `/resources/:id`, `/resources/:id/status`, `/resources/:id/shared-units` | `POST`, `PATCH`, `PUT` | `resource:write` |
| **Catálogo** | `/catalog/services`, `/catalog/services/:id`, `/catalog/services/:id/history`, `/units/:unitId/catalog` | `GET` | `catalog:read` |
| | `/catalog/services`, `/catalog/services/:id`, `/catalog/services/:id/prices`, `/catalog/services/:id/new-version`, `/units/:unitId/catalog/:serviceCode` | `POST`, `PATCH`, `PUT` | `catalog:write` |
| | `/catalog/services/:id/approve`, `/catalog/services/:id/publish` | `POST` | `catalog:publish` |
| **Suporte** | `/support-access`, `/support-access/mine`, `/support-access/:id/session` | `POST`, `GET` | `support:request` |
| | `/support-access`, `/support-access/:id/approve`, `/reject`, `/revoke` | `GET`, `POST` | `support:approve` |
| **Auditoria** | `/audit` | `GET` | `audit:read` |

---

## 7. Regras Específicas Implementadas e Limitações Conhecidas

### Regras Implementadas no Código
- **Códigos automáticos e imutáveis (`CodeGenerator`):** Organização `ORG-XXXXXXXX` (8 chars sem `0/O`, `1/I`), Unidade `UN-0001`, Recurso `REC-0001`, Item de catálogo `CAT-0001`, Especialidade `ESP-0001` (sequências atômicas na tabela `organization`). Enviar `code` manualmente é rejeitado com HTTP `400`.
- **CNPJ (`entities/cnpj.ts`):** Aceita CNPJ numérico e alfanumérico (`[0-9A-Z]{12}[0-9]{2}`), cálculo módulo 11 com `charCodeAt(i) - 48`, guardado como texto de 14 caracteres em maiúsculas. Lookup (`/cnpj-lookup/:cnpj`) usa `brasilapi` ou `none`, retornando `FOUND`, `NOT_FOUND`, `PROVIDER_UNAVAILABLE` ou `INVALID`, sem bloquear cadastro manual.
- **Unidade (`entities/unit.entity.ts`):** Apenas `name` e `unitCode` (gerado automaticamente) são exigidos na ativação (`UnitRules.activationPending`) no código atual; lista fixa de 27 UFs e 12 fusos brasileiros (`America/Sao_Paulo`, `Manaus`, `Cuiaba`, `Belem`, `Fortaleza`, `Recife`, `Bahia`, `Campo_Grande`, `Porto_Velho`, `Boa_Vista`, `Rio_Branco`, `Noronha`). *Nota: a spec `BR-ORG-006` previa endereço, município/UF, fuso e responsável na ativação — divergência registrada para validação de negócio.*
- **Preços:** Armazenados em centavos inteiros (`amountCents`), catálogo versionado (`ConfigStatus`: `DRAFT → APPROVED → PUBLISHED → SUPERSEDED`) com override por unidade (`UnitCatalogItem`).

### Limitações Conhecidas (Ref. 2026-12-04 em `docs/REQUISITOS-E-LIMITACOES.md`)
1. **E-mail:** Convites continuam devolvidos uma única vez como link na tela do admin; recuperação de senha usa adaptador de e-mail (log local sem `SMTP_HOST`, nodemailer não testado contra servidor SMTP real).
2. **SSO:** Apenas adapter OIDC retornando `501` ("não configurado").
3. **Sem RLS no PostgreSQL:** Isolamento feito por filtro na aplicação + FKs compostas `(id, tenant_id)`.
4. **Rate limiting:** Apenas bloqueio por 5 falhas de login.
5. **White label / domínio:** Removidos da tela do cliente (colunas legadas permanecem no banco sem uso; sem verificação de DNS).
6. **MFA:** Segredo TOTP exibido como texto/URI (sem geração de QR code na tela).
7. **Outbox (`domain_event`):** Eventos gravados no banco, mas ainda não há worker consumidor.
8. **Deploy e testes externos:** Sem deploy em nuvem/URL pública, sem testes de carga ou pentest; consulta BrasilAPI testada apenas com provedor mockado; ESLint não configurado na API (usa `tsc --noEmit` + `prettier --check`).
9. **Auditoria no cliente:** Logs administrativos paginados restritos ao painel ADM (`tenant:provision`); cliente não tem tela própria de auditoria/histórico no front atual.
