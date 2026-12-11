# Módulo 2 — Pacientes e consentimentos

Implementa o recorte de API das sprints S010–S015 do roadmap (`contexto/07`). Mesmo padrão do Módulo 1:
`entities` (regras puras, testadas) → `application` (casos de uso) → `apresentation` (controllers/DTOs).
Sem ternários e com comentário em cada método.

## O que foi entregue (e o que ficou de fora)

| Requisito | Situação | Onde |
|---|---|---|
| RF-PAC-001 Cadastro, nome social, contatos, endereço | Feito | `PatientService`, `PatientRules` |
| RF-PAC-002 Responsável legal e contato de emergência | Feito | `PatientRelativeService`, `RelativeRules` |
| RF-PAC-003 CPF, CNS, convênio, plano e carteirinha | Feito (texto livre, sem operadora) | `Cpf`, `Cns`, `PatientInsuranceService` |
| RF-PAC-004 Duplicidade antes de criar | Feito | `DuplicateDetector`, `GET /patients/duplicates` |
| RF-PAC-006 Alergias e alertas no cabeçalho | Feito | `ClinicalAlertService` |
| RF-PAC-008 Consentimento por finalidade, versão, canal e validade | Feito | `ConsentService`, `ConsentRules` |
| RF-PAC-009 Linha do tempo | **Parcial**: só eventos cadastrais (vem da auditoria). Clínico/financeiro/comunicação dependem dos módulos 3, 4, 8 e 10 | `PatientService.timeline` |
| RF-PAC-010 Exportação | Feito para **um** paciente, com finalidade obrigatória | `PatientService.exportData` |
| RF-PAC-011 Bloqueio de marketing ≠ bloqueio assistencial | Feito | `ContactPolicy`, `block-marketing` |
| RF-PAC-013 Dependentes/acompanhantes e autorizações por vínculo | Feito (flags por vínculo) | `PatientRelativeService` |
| RF-PAC-015 Preferências | Feito | `PatientPreferenceService` |
| RF-PAC-007 Anexar documentos | **Não feito**: não há storage de objetos (limitação do Módulo 1) | — |
| RF-PAC-014 Formulário pré-atendimento versionado | **Não feito**: precisa do construtor de formulários (Módulo 20) ou escopo próprio | — |
| RF-PAC-005/012/016/017/018 (F2/F3) | Fora de escopo | — |

## Decisões de negócio (pendentes de validação com o PO)

1. **Paciente é da organização, não da unidade.** Qualquer usuário com `patient:read` vê todos os pacientes do tenant (a unidade do vínculo não filtra). Se o negócio exigir separação por unidade, falta um vínculo paciente↔unidade.
2. **Menor de 18 anos exige responsável legal já no cadastro** (`guardian` no corpo). O último responsável legal de um menor não pode ser encerrado. Menor só consente via responsável legal com `canConsent`.
3. **Duplicidade nunca é resolvida sozinha (RN-009).** CPF/CNS iguais → 409 sem saída. Mesmo nome+nascimento → 409 até enviar `confirmDuplicate=true`. Fusão é F2 e não existe.
4. **Marketing é opt-in por canal.** Sem consentimento válido, não pode. Comunicação assistencial nunca depende de consentimento de marketing.
5. **Revogar consentimento nunca é bloqueado** (nem com paciente inativo ou organização suspensa): é direito do titular.
6. **Nada é apagado.** Paciente é inativado; consentimento é revogado/substituído; alerta é resolvido; vínculo é encerrado. O banco recusa `DELETE` nessas tabelas (trigger).
7. **Alergia/alerta é ato assistencial**: permissão própria (`patient:alert`), que a recepção não tem.

## Permissões

| Permissão | Papéis |
|---|---|
| `patient:read` | ORG_ADMIN, UNIT_MANAGER, TECH_RESPONSIBLE, PROFESSIONAL, RECEPTION |
| `patient:write` | ORG_ADMIN, UNIT_MANAGER, RECEPTION |
| `patient:consent` | ORG_ADMIN, UNIT_MANAGER, RECEPTION |
| `patient:alert` | ORG_ADMIN, TECH_RESPONSIBLE, PROFESSIONAL |
| `patient:export` | ORG_ADMIN |

Ficam **sem** acesso: PLATFORM_ADMIN, SUPPORT, AUDITOR e FINANCE_STOCK (minimização de dado de saúde).

## Rotas

`GET/POST /patients` · `GET /patients/duplicates` · `GET/PATCH /patients/:id` · `POST /patients/:id/status` ·
`GET /patients/:id/timeline` · `POST /patients/:id/export` · `GET/PUT /patients/:id/preferences` ·
`GET/POST /patients/:id/relatives` · `PATCH /patients/:id/relatives/:rid` · `POST …/relatives/:rid/end` ·
`GET/POST /patients/:id/insurances` · `PATCH …/insurances/:iid` ·
`GET/POST /patients/:id/alerts` · `POST …/alerts/:aid/resolve` ·
`GET/POST /patients/:id/consents` · `POST …/consents/block-marketing` · `POST …/consents/:cid/revoke` ·
`GET /patients/:id/contact-permission?kind=CARE|MARKETING&channel=…`

## Análise de falhas e gargalos

### Falhas encontradas no que já existia (e como o Módulo 2 se protege)

| # | Problema | Risco | Tratamento no Módulo 2 | Ainda aberto |
|---|---|---|---|---|
| 1 | `sanitizeForAudit` só mascara chaves de segredo; **CPF, nome, telefone passariam** para `audit_event`, que é append-only por trigger | Dado pessoal de saúde preso para sempre numa tabela que não pode ser corrigida (conflito com direito de eliminação da LGPD) | Auditoria do módulo grava **só nomes dos campos alterados**, ids e códigos, nunca valores pessoais (testado) | Decidir política de retenção/anonimização da auditoria |
| 2 | `IdempotencyService` guarda a **resposta inteira** em `idempotency_key` | Cadastro de paciente (CPF, endereço) copiado para outra tabela, sem expurgo | Criação de paciente guarda **apenas o id** e relê o paciente (testado) | Não há expurgo de chaves antigas para nenhum módulo |
| 3 | `IdempotencyService` faz "consulta, executa, grava" sem trava | Duas requisições simultâneas com a mesma chave executam duas vezes | CPF/CNS têm unicidade no banco; sem CPF/CNS ainda pode duplicar (a checagem de duplicidade reduz, não elimina) | Corrigir com `INSERT … ON CONFLICT` reservando a chave antes de executar |
| 4 | Sem rate limit (só bloqueio de login) | Usuário/credencial vazada enumera pacientes por CPF/nome | Listagem mascara CPF/CNS; detalhe e exportação são auditados | Rate limit por usuário/IP nas rotas `/patients` |
| 5 | `domain_event` (outbox) sem consumidor e sem expurgo | Tabela cresce sem limite; consentimento alterado não chega a quem precisa | Eventos do módulo carregam só ids (sem PII) | Worker + expurgo — **bloqueia** Agenda/CRM de reagirem a revogação |
| 6 | `LinkLifecycleService` usa `setInterval` por instância, sem trava distribuída | Com 2+ instâncias e `ENABLE_JOBS=true`, a rotina roda em duplicidade | Não se aplica ao módulo | Advisory lock do Postgres ou scheduler único |
| 7 | Sem RLS | Um bug de filtro vaza paciente entre tenants | Todas as tabelas novas têm FK composta `(id, tenant_id)` (testado por inserção cruzada) e o `tenantId` vem sempre da sessão | RLS como segunda barreira |

### Riscos de segurança/privacidade próprios do módulo

- **Leitura de dado de saúde é auditada** (`PATIENT_VIEWED`) no detalhe, não na listagem. Cada detalhe gera uma escrita: aceitável agora, mas é a tabela que mais cresce (ver gargalo 3).
- **Mensagem de duplicidade revela o código** do paciente existente (`PAC-0007`) a quem tem `patient:write` no tenant. Aceito: é dentro do tenant e necessário para o operador decidir.
- **Exportação individual** exige finalidade e `patient:export`. Exportação **em massa** (RN-010) não existe e, quando existir, precisa de permissão reforçada + MFA + justificativa.
- **Consentimento sem prova de coleta**: guarda versão do termo, quem coletou e (para menor) o responsável, mas **não guarda o texto do termo nem a assinatura/aceite**. Para defesa em auditoria da ANPD isso precisa de um cadastro de termos versionados.

### Gargalos de desempenho

| # | Gargalo | Quando aparece | Mitigação aplicada | Próximo passo |
|---|---|---|---|---|
| 1 | Busca por nome é `contains` (`LIKE '%x%'`) em `search_name` | Dezenas de milhares de pacientes por tenant | Coluna normalizada (sem acento/caixa) com índice `(tenant_id, search_name)` — o índice só ajuda a restringir ao tenant | `pg_trgm` + índice GIN em `search_name` |
| 2 | Código `PAC-xxxx` incrementa a linha da **organização** (`patient_sequence`) | Cadastros simultâneos no mesmo tenant ficam em fila (trava de linha); também disputa com criação de unidade/recurso | Transação curta; mesmo padrão do Módulo 1 | Sequência própria por tenant (tabela dedicada ou `SEQUENCE`) |
| 3 | Linha do tempo lê `audit_event` filtrando por `object` | Tabela de auditoria é a que mais cresce | Índice novo `(tenant_id, object)` | Particionar `audit_event` por mês; ou tabela de eventos do paciente |
| 4 | `IdentityLoader` recarrega usuário, vínculos e tenant **a cada requisição** | Qualquer pico de tráfego (agenda de recepção) multiplica consultas | — | Cache curto (Redis/memória) com invalidação por `tokensValidAfter` |
| 5 | Paginação `skip/take` | Páginas muito fundas | Limite de 100 por página | Paginação por cursor (`search_name`, `id`) |
| 6 | Checagem de duplicidade faz uma consulta com `OR` a cada cadastro/edição de identidade | Importação em lote (Módulo 21) | Índices `(tenant,birth_date)`, `(tenant,phone)`, únicos de CPF/CNS; só roda se a identidade mudou | Rotina em lote própria para migração |

## Como aplicar (a executar por você)

```bash
npx prisma generate            # regenera o client com os modelos do módulo
npx prisma migrate deploy      # aplica prisma/migrations/20261209100000_modulo2_pacientes_consentimentos
npm test                       # unitários
npm run test:e2e               # integração (precisa do PostgreSQL de teste no ar: npm run db:up com Docker, ou npm run db:local)
```

A migração foi gerada por `prisma migrate diff` e acrescenta os triggers que impedem `DELETE`. As tabelas
`patient`, `patient_relative`, `patient_insurance`, `clinical_alert`, `patient_consent` e `patient_preference`
são novas; `organization` ganha `patient_sequence` e `audit_event` ganha o índice `(tenant_id, object)`.

## Limitações conhecidas

1. Sem anexos de documentos (RF-PAC-007) e sem formulários pré-atendimento (RF-PAC-014).
2. Linha do tempo só cadastral.
3. Convênio é texto livre; quando o Módulo 9 criar operadoras/planos, a carteirinha deve apontar para elas.
4. `socialName` aparece junto de `name` em listagem e detalhe; o uso do nome social em telas/documentos é regra de front.
5. Front (`walletz-med-front`) ainda não consome o módulo; as novas permissões precisam entrar na navegação por papel.
