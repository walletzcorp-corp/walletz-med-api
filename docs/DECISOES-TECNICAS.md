# Decisões técnicas — Módulo 1

Cada decisão traz o motivo e a consequência. Itens marcados **(pendente de validação)** dependem de confirmação do negócio.

## Arquitetura
- **NestJS + Prisma + PostgreSQL**, camadas: `entities` (regras de domínio puras e testadas), `application` (serviços/casos de uso), `apresentation` (controllers e DTOs), `common` (segurança, erros, estado, contexto).
- **Sem ternários e com comentário em cada método**, por requisito do projeto. No front, o operador ternário foi substituído por `Show`/`choose` nas telas novas; os arquivos de template MUI (`DashboardSidebar`, `DashboardHeader`) ainda contêm ternários herdados.

## Multi-tenant
- **Isolamento por filtro de aplicação + chaves estrangeiras compostas `(id, tenant_id)`**. O banco recusa associações entre tenants mesmo com bug na API (testado por inserção direta). **Não usamos Row-Level Security**: seria uma segunda barreira, mas exigiria sessão de banco por requisição; ficou como evolução.
- O `tenant_id` vem da sessão (JWT → recarregado do banco a cada requisição). Qualquer `tenantId` em corpo/query é rejeitado (400). IDs de outro tenant respondem **404** (igual a inexistente).
- Toda pessoa pertence a um tenant. O administrador da plataforma vive em um tenant “plataforma” sem organização.
- **Suporte da plataforma não lê dados de negócio.** Acesso só por solicitação → aprovação da organização → sessão temporária (≤ 8 h), somente leitura, e-mails mascarados, revogável, tudo auditado.

## Identidade e acesso
- JWT curto; `IdentityLoader` recarrega usuário/vínculos a cada requisição, então bloqueio, fim de vigência, suspensão do tenant e revogação de suporte valem **imediatamente**.
- RBAC por papel (permissão = ação) + vínculo (escopo organização/unidade + vigência). Menor privilégio por padrão.
- **MFA TOTP (RFC 6238)** implementado à mão e validado com os vetores da RFC; segredo cifrado com AES-256-GCM. Ações críticas (`membership:manage`, `org:status`, `user:manage`) exigem `x-mfa-code` quando o ator tem MFA ativo. O front pede o código e repete a ação.
- Bloqueio por 5 falhas de login. Sem outro *rate limiting* (limitação).
- **Convites:** token aleatório de 256 bits, guardado só como hash, uso único, com validade. Sem provedor de e-mail, o token é devolvido **uma vez** ao administrador para envio manual.
- **SSO:** apenas um *adapter* OIDC que responde “não configurado”/501. **Nada foi simulado** e nenhum provedor foi homologado.

## CNPJ
- Guardado como **texto** (14 caracteres), com DV pelo algoritmo alfanumérico (numérico é caso particular).
- “Matematicamente válido” ≠ “encontrado externamente”: a consulta (`/organization/cnpj-lookup/:cnpj`) devolve `FOUND`, `NOT_FOUND`, `PROVIDER_UNAVAILABLE` ou `INVALID`; indisponibilidade do provedor **não bloqueia** o cadastro manual e nada é preenchido sozinho.
- **Unicidade por CNPJ completo do estabelecimento** (14 caracteres) **(pendente de validação)**: matriz e filiais com raízes iguais são permitidas. CNPJ por unidade não foi implementado.

## Dados e histórico
- Estados por *state machine* explícita (organização, unidade, usuário, vínculo, recurso, versão de catálogo); transições inválidas → 422 com mensagem; mudanças críticas pedem motivo.
- **Concorrência otimista** com `row_version` (409 em versão antiga).
- **Idempotência** em criações via `Idempotency-Key`. **Outbox** de eventos de domínio com `tenant_id` e `correlation_id` (sem *worker* consumindo ainda).
- **Auditoria append-only no banco** (trigger recusa UPDATE/DELETE em `audit_event` e `status_history`). `actor_id` nulo só para `SYSTEM`/`BOOTSTRAP`. Sem segredos nos registros (testado).
- Catálogo versionado: Rascunho → Aprovada → Publicada → Substituída; versão publicada não aceita novos preços (cria-se nova versão). Preço em centavos (inteiro).
- Datas em UTC no banco; exibidas no fuso da organização (unidade pode ter fuso próprio, indicado como “próprio”).
- Estado inicial da organização: `DRAFT` **(pendente de validação)**.

## Front
- React + MUI com a identidade **Prism Flow** (azul `#152DFF`, turquesa, laranja, navy; fonte Outfit). Navegação e rotas dependem das permissões efetivas calculadas no servidor; o servidor valida de novo em toda chamada.
- Token em `sessionStorage` (some ao fechar a aba). Risco de XSS aceito pelo escopo; evolução natural: cookie HttpOnly.
- Corrigido um defeito de acessibilidade herdado do template: o menu móvel (modal) ficava aberto no desktop e escondia o conteúdo de leitores de tela (`aria-hidden`).
