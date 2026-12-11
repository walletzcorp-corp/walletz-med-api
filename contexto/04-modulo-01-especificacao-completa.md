# 04 — Módulo 1: Organização, Unidades e Acesso (Especificação Executável Completa)

> **Fontes consolidadas:** `Walletz_Med_Modulo_01_Organizacao_Unidades_Acesso.pdf` (v1.0, 26/08/2026) e `Walletz_Med_Descricao_Detalhada_Modulo_01.pdf` (26/08/2026).

---

## 1. Propósito, Escopo e Estratégia

O **Módulo 1** é o núcleo administrativo e de segurança do Walletz Med. Sem organização, unidade, identidade, escopo e auditoria, os demais módulos não devem avançar para produção.

**Princípio central:** Cada operação identifica a **organização/tenant**, a **unidade**, o **usuário** e a **autorização aplicável**.

### Estrutura Lógica
| Nível | Descrição de Negócio |
|---|---|
| **Tenant** | Fronteira lógica de isolamento; todo dado e operação de negócio devem estar associados ao tenant correto. |
| **Organização** | Cliente ou grupo que administra unidades e configurações comuns. |
| **Unidade** | Local de operação com código, endereço, status, fuso e configurações locais. |
| **Usuário e Profissional** | Pessoa com identidade e/ou vínculo profissional, papel, unidade, escopo e vigência. |
| **Recursos e Catálogo** | Salas, poltronas, equipamentos, especialidades, serviços, procedimentos, preços e regras de vigência. |

### Ordem de Desenvolvimento do Módulo
1. **Sprint 1:** `organization`, `first unit`, `tenant context`, `auditoria` → cria base executável e prova isolamento.
2. **MVP posterior:** usuários, papéis/permissões, profissionais, recursos e catálogo → habilita operação real e módulos consumidores.
3. **F2:** SSO/OIDC/SAML, MFA enterprise, white label.
4. **F3:** idiomas, moedas e regionalização ampliada.

### Fora do Escopo do Módulo 1
Agenda/atendimento, prontuário/prescrição, estoque/financeiro/TISS, gestão de sala em tempo real, administração de medicamentos, folha/RH/contabilidade completa, decisão clínica/IA/no-code e migração de dados reais (Módulo MIG).

---

## 2. Atores e Jornadas do Módulo

### Atores
| Ator | Responsabilidade de Negócio |
|---|---|
| **Administrador Walletz** | Provisiona e apoia tenants; acesso a conteúdo clínico é proibido por padrão. |
| **Administrador da organização** | Governa organização, unidades, usuários, papéis e catálogo; não aprova sua própria exceção. |
| **Gestor de unidade** | Opera configurações e recursos apenas das unidades autorizadas. |
| **Responsável técnico** | Valida profissionais, especialidades e regras clínicas aplicáveis. |
| **Profissional** | Atua apenas em unidades, funções e competências vigentes. |
| **Recepção / atendimento** | Usa cadastro e recursos operacionais mínimos. |
| **Financeiro / estoque** | Consome catálogo, preços, recursos e custos dentro do escopo. |
| **Auditor / qualidade** | Consulta histórico e evidências sem editar o fato original. |
| **Suporte temporário** | Atua em janela aprovada, com mascaramento e revogação automática. |

### Jornadas Internas
1. **Onboarding:** Provisionar tenant → criar organização → configurar base → ativar.
2. **Unidade:** Criar → preencher checklist → ativar → bloquear/inativar quando necessário.
3. **Acesso:** Convidar → vincular papel/unidade → autenticar → operar → revogar.
4. **Profissional:** Cadastrar → validar credencial → vincular → vigência → alertar vencimento.
5. **Catálogo:** Definir serviço/recurso → aprovar → versionar → publicar para Agenda/Estoque/Financeiro.
6. **Suporte:** Solicitar → aprovar → mascarar → atuar → expirar automaticamente.

---

## 3. Máquinas de Estado Obrigatórias (Diagramas Mermaid)

> **Invariante:** A aplicação **não deve inferir** transição pelo simples fato de um registro existir. Estado, motivo, ator, vigência e evidência precisam estar explícitos.

```mermaid
stateDiagram-v2
    direction LR
    state "Organização (BR-ORG-003)" as ORG {
        [*] --> Rascunho
        Rascunho --> EmValidacao: "submeter"
        Rascunho --> Encerrada: "encerrar"
        EmValidacao --> Rascunho: "devolver"
        EmValidacao --> Ativa: "aprovar"
        EmValidacao --> Encerrada: "encerrar"
        Ativa --> Suspensa: "suspender (motivo)"
        Ativa --> Encerrada: "encerrar"
        Suspensa --> Ativa: "reativar"
        Suspensa --> Encerrada: "encerrar"
        Encerrada --> [*]
    }
```

```mermaid
stateDiagram-v2
    direction LR
    state "Unidade (BR-ORG-004)" as UNIT {
        [*] --> U_Rascunho: "Rascunho"
        U_Rascunho --> U_Ativa: "ativar (checklist OK)"
        U_Rascunho --> U_Inativa: "inativar"
        U_Ativa --> U_Bloqueada: "bloquear (motivo)"
        U_Ativa --> U_Inativa: "inativar"
        U_Bloqueada --> U_Ativa: "desbloquear"
        U_Bloqueada --> U_Inativa: "inativar"
        U_Inativa --> [*]
    }
```

```mermaid
stateDiagram-v2
    direction LR
    state "Usuário (RF-ORG-008)" as USR {
        [*] --> Convidado
        Convidado --> Ativo: "aceitar convite"
        Convidado --> Encerrado: "revogar/encerrar"
        Ativo --> Bloqueado: "bloquear (motivo)"
        Ativo --> Encerrado: "encerrar"
        Bloqueado --> Ativo: "desbloquear"
        Bloqueado --> Encerrado: "encerrar"
        Encerrado --> [*]
    }
```

```mermaid
stateDiagram-v2
    direction LR
    state "Vínculo Profissional (BR-ORG-009)" as LNK {
        [*] --> Pendente
        Pendente --> Vigente: "ativar"
        Pendente --> L_Encerrado: "encerrar"
        Vigente --> Expirado: "fim vigência"
        Vigente --> Suspenso: "suspender"
        Vigente --> L_Encerrado: "encerrar"
        Suspenso --> Vigente: "reativar"
        Suspenso --> L_Encerrado: "encerrar"
        Expirado --> L_Encerrado: "encerrar"
        L_Encerrado --> [*]
    }
```

```mermaid
stateDiagram-v2
    direction LR
    state "Recurso (BR-ORG-014)" as RES {
        [*] --> R_Rascunho: "Rascunho"
        R_Rascunho --> R_Ativo: "ativar"
        R_Rascunho --> R_Inativo: "inativar"
        R_Ativo --> R_Bloqueado: "bloquear"
        R_Ativo --> R_Inativo: "inativar"
        R_Bloqueado --> R_Ativo: "liberar"
        R_Bloqueado --> R_Inativo: "inativar"
        R_Inativo --> [*]
    }
```

```mermaid
stateDiagram-v2
    direction LR
    state "Configuração / Catálogo (BR-ORG-015)" as CFG {
        [*] --> C_Rascunho: "Rascunho"
        C_Rascunho --> Aprovada: "aprovar"
        Aprovada --> C_Rascunho: "reprovar"
        Aprovada --> Publicada: "publicar"
        Publicada --> Substituida: "nova versão publicada"
        Substituida --> [*]
    }
```

---

## 4. As 20 Regras de Negócio do Módulo 1 (`BR-ORG-001` a `BR-ORG-020`)

| ID | Regra | Classificação | Aplicação Mínima |
|---|---|---|---|
| **BR-ORG-001** | Todo tenant nasce junto com sua organização em uma transação de provisionamento; não existe dado de negócio sem `tenant_id`. | Isolamento e consistência | Falhar fechado e não deixar organização parcial. |
| **BR-ORG-002** | CNPJ é armazenado normalizado apenas com dígitos/caracteres alfanuméricos, validado pelo algoritmo oficial e submetido à política de duplicidade do ambiente. | Identidade fiscal | CNPJ inválido ou duplicado é rejeitado sem revelar o cadastro conflitante. |
| **BR-ORG-003** | Organização segue `Rascunho → Em validação → Ativa → Suspensa → Encerrada`; transições exigem papel e motivo. | Ciclo de vida | Transição inválida retorna erro de negócio e não altera o estado. |
| **BR-ORG-004** | Unidade segue `Rascunho → Ativa → Bloqueada → Inativa`; unidade bloqueada não recebe nova operação, mas preserva histórico. | Ciclo operacional | Toda entrada e saída de estado é auditada. |
| **BR-ORG-005** | Código da unidade é único dentro da organização e permanece estável após ativação. | Identificação | Alteração posterior exige novo código ou decisão administrativa explícita. |
| **BR-ORG-006** | Ativação de unidade exige nome, código, endereço, município/UF, fuso horário, responsável e status de operação mínimos. *(Ver ajuste no código real em `05-arquitetura-codigo-e-banco-atual.md`)* | Prontidão | Pendências são listadas; o sistema não ativa parcialmente. |
| **BR-ORG-007** | Toda leitura, escrita, arquivo, evento assíncrono e consulta de auditoria carrega e valida `tenant_id`. | Segregação | Ausência de tenant é erro de segurança antes da consulta. |
| **BR-ORG-008** | Permissões obedecem menor privilégio e são calculadas por tenant, unidade, papel, recurso e vigência. | Autorização | A mesma API deve negar acesso mesmo que chamada fora da tela. |
| **BR-ORG-009** | Vínculo de profissional com unidade tem início, fim, papel, conselho/registro e status; atos dependentes usam a vigência do vínculo. | Responsabilidade profissional | Vínculo vencido impede apenas os atos dependentes e gera alerta. |
| **BR-ORG-010** | Ações críticas — alteração de permissão, exportação, encerramento, impersonação e override — exigem reautenticação/MFA conforme política. | Risco administrativo | Sem fator exigido, a ação não é executada. |
| **BR-ORG-011** | Criação, alteração, bloqueio, ativação, associação, exportação, negação e override geram evento de auditoria append-only lógico. | Prestação de contas | Evento contém ator, papel, tenant, unidade, objeto, resultado, timestamp e `correlation_id`. |
| **BR-ORG-012** | Atualizações concorrentes usam `row_version`/ETag; alteração baseada em versão antiga não sobrescreve a versão vigente. | Integridade | Conflito retorna HTTP `409` e solicita nova leitura. |
| **BR-ORG-013** | Suspensão de organização bloqueia novas operações de negócio conforme política, preservando consulta mínima, auditoria e exportação autorizada. | Continuidade e proteção | Motivo, início, responsável e condição de reativação são obrigatórios. |
| **BR-ORG-014** | Recurso agendável tem código único na unidade, capacidade, restrições, status e vigência. | Operação | Recurso inativo ou bloqueado não pode ser reservado por outros módulos. |
| **BR-ORG-015** | Serviço/procedimento tem versão, especialidade, duração, preço, unidade de aplicação e vigência; não se altera histórico já utilizado. | Catálogo | Nova regra cria versão ou vigência futura. |
| **BR-ORG-016** | SSO SAML/OIDC, SCIM e MFA enterprise só entram após homologação do provedor, política de recuperação e teste de bloqueio. | Identidade enterprise | Falha do provedor não concede acesso por fallback inseguro. |
| **BR-ORG-017** | Locale, idioma, fuso e moeda são configurações do contexto; timestamp é armazenado em UTC e exibido no fuso da operação. | Regionalização | Relatórios mostram período e fuso usados. |
| **BR-ORG-018** | Acesso de suporte é temporário, aprovado, mascarado quando possível e revogado automaticamente ao fim da vigência. | Suporte seguro | Toda sessão assistida tem motivo e auditoria. |
| **BR-ORG-019** | Exclusão física de organização, unidade, usuário, profissional ou recurso não ocorre como operação de rotina; usa inativação/encerramento e retenção definida. | Histórico | Referências históricas continuam resolvíveis sem permitir novas operações. |
| **BR-ORG-020** | Criação e atualização são idempotentes quando a operação declarar chave de idempotência; reenvio não duplica tenant, unidade ou evento. | Confiabilidade | Mesmo resultado lógico é devolvido para a mesma chave válida. |

### Regras Complementares
- **Isolamento:** Filtro de tenant na aplicação e persistência; ID de outro tenant retorna erro seguro sem revelar existência; jobs, filas, cache, arquivos e logs carregam `correlation_id` e `tenant_id`; analytics cross-tenant apenas agregado e autorizado.
- **Configuração:** Configuração herdada indica origem, versão e possibilidade de override; override local não altera retroativamente eventos concluídos; textos/idioma/marca não alteram código, regra clínica, valor ou autorização.
- **Suporte:** Sem privilégio permanente nem acesso clínico por conveniência; impersonação exige motivo, aprovação, janela, mascaramento e auditoria; ao fim da janela tokens/sessões são revogados.

---

## 5. Eventos de Domínio do Módulo 1

| Evento | Quando Ocorre | Consumidores Futuros |
|---|---|---|
| `organization.created` | Tenant/organização provisionados | MIG, INT, onboarding, auditoria |
| `organization.updated` | Configuração alterada | Cache, auditoria, suporte |
| `organization.status_changed` | Ativada, suspensa ou encerrada | Todos os módulos de operação |
| `unit.created` | Unidade criada | AGE, SAL, EST, FIN |
| `unit.activated` | Checklist concluído | Catálogos e agendas |
| `unit.blocked` | Indisponibilidade operacional | AGE, SAL, CRM, comunicação |
| `membership.changed` | Papel/escopo/vigência alterado | Identidade, cache, auditoria |
| `professional_link.expiring` | Vigência próxima do fim | EQP, AGE, PEP, MED |
| `resource.status_changed` | Recurso bloqueado/liberado | AGE e SAL |
| `catalog.published` | Serviço/preço publicado | AGE, FIN, EST, TIS |

---

## 6. Detalhamento dos 10 Requisitos Funcionais (`RF-ORG-001` a `RF-ORG-010`)

- **`RF-ORG-001` | MVP | Must — Organização e Tenant:**
  - *Fluxo:* Informar razão social, nome fantasia, CNPJ, contatos, marca mínima, locale, fuso e moeda → Normalizar/validar CNPJ e unicidade → Criar tenant e organização atomicamente → Emitir `organization.created` e auditar.
  - *Aceite:* UUID + `tenant_key` não previsível; falha não deixa parcial nem revela dados de terceiros; consulta retorna dados normalizados; auditoria vincula ator, tenant, objeto, resultado e `correlation_id`.
- **`RF-ORG-002` | MVP | Must — Unidades:**
  - *Fluxo:* Criar unidade (`code`, nome, endereço, fuso, status) → Definir herança/overrides → Ativar/bloquear/inativar por checklist e motivo → Disponibilizar escopo.
  - *Aceite:* Duas unidades não cruzam dados; unidade bloqueada impede novas operações mantendo histórico; configuração mostra origem/override; consultas respeitam escopo.
- **`RF-ORG-003` | MVP | Must — Vínculos Profissionais:**
  - *Fluxo:* Selecionar profissional, unidade, função, especialidade, escopo e vigência → Validar duplicidade e credencial obrigatória → Ativar e publicar escopo → Alertar vencimento/término.
  - *Aceite:* Múltiplos vínculos por unidade com vigência própria; credencial vencida bloqueia apenas atos dependentes; alteração não reescreve passado; auditoria de quem aprovou.
- **`RF-ORG-004` | MVP | Must — Recursos Físicos:**
  - *Fluxo:* Cadastrar tipo, código, localização, capacidade, restrições, status → Vincular sub-recursos/equipamentos e janelas → Bloquear/liberar → Publicar para AGE/SAL apenas quando ativo.
  - *Aceite:* Bloqueado/inativo não aparece para reserva; alteração de capacidade/restrição com agenda futura gera nova vigência; bloqueio registra motivo, autor, início/término e impacto.
- **`RF-ORG-005` | MVP | Must — Catálogo de Serviços:**
  - *Fluxo:* Cadastrar serviço/procedimento, especialidade, duração, recursos/equipe e código interno → Definir preço particular/convênio, vigência e repasse → Aprovar → Publicar versão.
  - *Aceite:* Preço/condição versionado com vigência e unidade; evento passado mantém regra da sua competência; exige recursos compatíveis; mudança registra aprovador e impacto.
- **`RF-ORG-006` | MVP | Must — Papéis e Permissões:**
  - *Fluxo:* Selecionar papel, unidade, permissões e vigência → Validar conflito de segregação e privilégio excessivo → Publicar política e invalidar sessões/cache → Auditar concessão, alteração, revogação e negação.
  - *Aceite:* Autorização aplicada em UI, API, job e arquivo; revogação impede novas ações; mostra origem de herança; exportação e ações críticas exigem permissão reforçada e justificativa.
- **`RF-ORG-007` | F2 | Should — SSO e MFA Enterprise:**
  - *Fluxo:* Cadastrar metadados do IdP e mapear claims → Testar login/logout/expiração/rotação → Habilitar MFA por perfil → Monitorar falhas sem fallback inseguro.
  - *Aceite:* Login cria sessão no menor escopo; falha de SSO/MFA nega acesso; desativação possui plano de contingência; segredos nunca aparecem em logs/auditoria.
- **`RF-ORG-008` | MVP | Must — Ciclo de Vida do Usuário:**
  - *Fluxo:* Criar convite ou usuário e atribuir vínculo/papel → Ativar/bloquear/desbloquear/encerrar com data, ator e motivo → Encerrar sessões/tokens → Consultar linha do tempo imutável.
  - *Aceite:* Cada mudança tem início/fim/ator/motivo/`correlation_id`; bloqueado não inicia sessão nem age; histórico imutável; suporte temporário expira automaticamente.
- **`RF-ORG-009` | F2 | Should — White Label:**
  - *Fluxo:* Enviar logo, cores, favicon e domínio → Validar formato, contraste, propriedade e certificado → Publicar versão com rollback e vigência → Aplicar apenas no tenant autorizado.
  - *Aceite:* Isolamento visual por tenant; restauração de versão; validação de contraste/acessibilidade; falha de domínio não remove acesso administrativo.
- **`RF-ORG-010` | F3 | Could — Regionalização:**
  - *Fluxo:* Definir idioma, fuso e moeda por organização/unidade → Exibir no contexto da operação → Persistir timestamps em UTC → Versionar textos sem alterar regra.
  - *Aceite:* Horário UTC único; relatório explicita fuso, moeda e período; tradução não altera código/regra/valor; dados históricos permanecem interpretáveis.

---

## 7. Casos de Uso, Matriz de Acesso, SoD e Política de Erros

### Casos de Uso Operacionais (`UC-ORG-01` a `UC-ORG-07`)
| ID | Caso | Ator | Resultado | Exceções Obrigatórias |
|---|---|---|---|---|
| `UC-ORG-01` | Provisionar organização | Administrador Walletz | Criar tenant e org, validar CNPJ e estado inicial | CNPJ inválido/duplicado, falha externa, retry, sem política |
| `UC-ORG-02` | Ativar primeira unidade | Administrador da organização | Checklist, validar endereço/fuso/responsável e ativar | Campo faltante, código duplicado, org suspensa, concorrência |
| `UC-ORG-03` | Conceder acesso | Administrador da organização | Convidar usuário, atribuir papel, unidade e vigência | E-mail existente, autoelevação, escopo vazio, MFA pendente |
| `UC-ORG-04` | Vincular profissional | RT / credenciamento | Validar registro, especialidade, unidade e vigência | Registro vencido, período sobreposto, unidade bloqueada |
| `UC-ORG-05` | Publicar catálogo | Gestor + RT/financeiro | Criar versão de serviço, recursos, duração e preço | Regra incompleta, vigência retroativa, impacto em agenda |
| `UC-ORG-06` | Bloquear unidade | Gestor / administrador | Informar motivo, vigência e impacto; impedir operações | Sem autorização, operação crítica em curso, apagar histórico |
| `UC-ORG-07` | Atender suporte | Suporte aprovado | Abrir sessão assistida, atuar com escopo e expirar | Janela vencida, dado mascarável, operação crítica sem aprovação |

### Segregação de Função (SoD — Seção 7.2)
- Quem solicita privilégio **não** deve ser o único aprovador.
- Quem configura suporte **não** deve aprovar sua própria impersonação.
- Quem publica regra financeira/clínica deve ter aprovação do papel responsável.
- Auditor consulta evidências e **não** corrige o fato original (correções geram novos eventos).

### Política de Erro
| Tipo | Resposta ao Usuário | Persistência |
|---|---|---|
| **Validação** | Mensagem de campo e correção sugerida | Nenhum efeito de negócio |
| **Autorização** | Negação neutra e código seguro | Tentativa auditada sem revelar escopo |
| **Concorrência** | Informar que registro mudou e exigir releitura (`409`) | Nenhuma sobrescrita |
| **Integração** | Estado pendente/degradado e próxima ação | `correlation_id`, retry e reconciliação |
| **Regra crítica** | Bloqueio com motivo e alternativa segura | Evento e evidência de override se permitido |

---

## 8. Diagramas de Sequência Críticos do Módulo 1

### 8.1 Provisionamento Atômico + Idempotência

```mermaid
sequenceDiagram
    actor Adm as Administrador Walletz
    participant API as TenantsController / Service
    participant Idemp as IdempotencyService
    participant DB as PostgreSQL (Prisma Tx)
    participant Audit as AuditService + Outbox

    Adm->>API: POST /tenants (Idempotency-Key, CNPJ, Org, Admin)
    API->>Idemp: run(tenant_platform, key, route)
    alt Chave já processada
        Idemp-->>Adm: 201/200 (Resposta armazenada sem duplicar)
    else Nova requisição
        API->>API: Validar e normalizar CNPJ + dados mínimos
        API->>DB: BEGIN TRANSACTION
        DB->>DB: Criar Tenant (tenant_key 32B)
        DB->>DB: Criar Organization (ORG-XXXXXXXX, DRAFT)
        DB->>DB: Criar User (ORG_ADMIN, INVITED) + Invite (hash) + Membership
        DB->>Audit: Gravar AuditEvent + DomainEvent (organization.created)
        DB->>DB: COMMIT
        Idemp->>DB: Salvar resposta em idempotency_key
        API-->>Adm: 201 Created (Org + link de convite único)
    end
```

### 8.2 Acesso Temporário de Suporte (BR-ORG-018)

```mermaid
sequenceDiagram
    actor Sup as Suporte Walletz
    actor OrgAdm as Admin da Organização
    participant API as SupportController / Auth
    participant Loader as IdentityLoader

    Sup->>API: POST /support-access (tenant, motivo, janela <= 8h)
    API-->>OrgAdm: Solicitação REQUESTED (auditada)
    OrgAdm->>API: POST /support-access/:id/approve
    API->>API: Gerar aprovação (status APPROVED)
    Sup->>API: POST /support-access/:id/session
    API-->>Sup: JWT curto contendo sid=support_access_id
    Sup->>API: GET /organization (Authorization: Bearer JWT)
    API->>Loader: load(payload)
    Loader->>Loader: Verificar status=APPROVED, revokedAt=null, startsAt<=now<endsAt
    alt Janela válida
        Loader-->>API: AuthIdentity com role SUPPORT (somente leitura, e-mails mascarados)
        API-->>Sup: 200 OK (dados mascarados + auditoria)
    else Expirada ou revogada
        Loader-->>Sup: 401 Unauthorized (revogação imediata)
    end
```

---

## 9. Recorte da Sprint 1, Aceite Gherkin e Testes Obrigatórios

### Itens da Sprint 1 (68 h planejadas + 12 h reserva = 80 h efetivas)
- `S1-ENAB-001` (16 h): Base executável/CI/CD, monólito modular, homologação e rollback documentado.
- `S1-US-ORG-001` (14 h): Cadastrar organização + tenant + dados mínimos.
- `S1-US-ORG-002` (12 h): Cadastrar primeira unidade vinculada à organização.
- `S1-ENAB-002` (12 h): Isolamento multi-tenant (contexto e filtros obrigatórios).
- `S1-ENAB-003` (8 h): Auditoria administrativa mínima (`create/update/status/denied`).
- `S1-QA-001` (6 h): Testes, massa sintética, docs e roteiro de demo.

### Critérios de Aceite em Gherkin (`ORG-AC-01` a `ORG-AC-08`)
- `ORG-AC-01`: Dado administrador autorizado e dados válidos, quando criar organização, então `organization` e `tenant` são criados uma única vez e evento é auditado.
- `ORG-AC-02`: Dado CNPJ inválido ou duplicado, quando tentar criar, então falha sem registro parcial e sem revelar outro cliente.
- `ORG-AC-03`: Dado organização ativa, quando criar unidade com dados mínimos, então `unit` nasce vinculada ao tenant correto e em estado definido.
- `ORG-AC-04`: Dado unidade incompleta, quando ativar, então o sistema lista pendências e mantém estado anterior.
- `ORG-AC-05`: Dado tenant A, quando usar ID de organization/unit de B pela API, então leitura e alteração são negadas.
- `ORG-AC-06`: Dado requisição sem tenant context, quando atingir o domínio, então falha antes da consulta ao banco.
- `ORG-AC-07`: Dado criação/alteração/negação, quando a transação terminar, então `AuditEvent` possui ator, objeto, resultado, timestamp e `correlation_id`.
- `ORG-AC-08`: Dado reenvio com mesma `idempotency key`, quando repetir a operação, então não há duplicidade e o resultado lógico é o mesmo.

### 12 Testes Obrigatórios (`T-S1-001` a `T-S1-012`)
`T-S1-001` CNPJ válido (`201`, IDs, audit) | `T-S1-002` CNPJ inválido (`400`, sem parcial) | `T-S1-003` Duplicidade (`409` seguro) | `T-S1-004` Unidade válida (vínculo e code) | `T-S1-005` Ativação incompleta (`422` e pendências) | `T-S1-006` Tenant A acessa B (negação UI/API/job) | `T-S1-007` Sem tenant (falha fechada) | `T-S1-008` `row_version` antiga (`409` sem sobrescrever) | `T-S1-009` Idempotência (sem duplicidade) | `T-S1-010` Auditoria segura (sem token/segredo) | `T-S1-011` Pipeline falha (deploy bloqueado) | `T-S1-012` Rollback homologação (versão anterior disponível).

---

## 10. Decisões Obrigatórias do Módulo 1 (`DEC-ORG-001` a `DEC-ORG-009`)

| ID | Pergunta | Dono | Prazo Sugerido |
|---|---|---|---|
| `DEC-ORG-001` | CNPJ é único globalmente no ambiente ou pode existir em tenants separados? | PO + jurídico | Sprint 0 |
| `DEC-ORG-002` | O tenant é uma organização jurídica, uma marca ou um cliente contratual? | Patrocinador + PO | Sprint 0 |
| `DEC-ORG-003` | Quais campos tornam a unidade Ativa no piloto? | Operação | Refinamento Sprint 1 |
| `DEC-ORG-004` | Quem provisiona o primeiro administrador e como ocorre o convite? | Segurança + PO | Sprint 1 |
| `DEC-ORG-005` | Qual IdP e política de MFA serão usados no piloto? | Tech Lead + segurança | Sprint 1 / F2 |
| `DEC-ORG-006` | Qual retenção e quais papéis consultam auditoria? | DPO + auditoria | Sprint 1 |
| `DEC-ORG-007` | Quais regras podem ser herdadas e quais exigem override de unidade? | PO + operação | Sprint 2 |
| `DEC-ORG-008` | CNES e responsável técnico serão obrigatórios na ativação do piloto? | RT + negócio | Sprint 0 |
| `DEC-ORG-009` | Qual fornecedor de domínio/white label e qual nível de acessibilidade? | Produto + UX | F2 |
