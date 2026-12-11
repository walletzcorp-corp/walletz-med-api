# Contexto Consolidado — Walletz Med

> **Propósito deste diretório:** Consolidar, de forma estruturada e sem perda de requisitos, **todas as regras de negócio, requisitos funcionais e não funcionais, conformidade regulatória, arquitetura, protótipos de tela, roadmap de sprints e mapeamento do código atual** do projeto **Walletz Med** (`walletz-med-api`), para que qualquer modelo de IA ou engenheiro compreenda integralmente o domínio e o estado do sistema.

---

## 1. Visão Geral em Números

| Dimensão | Quantidade / Referência |
|---|---|
| **Módulos do Produto** | 21 módulos (numerados nas seções 4 a 24 do Caderno Mestre) |
| **Requisitos Funcionais (`RF-*`)** | 312 requisitos distribuídos em `MVP`, `F2` e `F3` |
| **Regras de Negócio Críticas Transversais (`RN-*`)** | 30 regras (`RN-001` a `RN-030`) |
| **Requisitos Não Funcionais (`RNF-*`)** | 32 requisitos (`RNF-001` a `RNF-032`) |
| **Regras de Negócio do Módulo 1 (`BR-ORG-*`)** | 20 regras (`BR-ORG-001` a `BR-ORG-020`) |
| **Histórias de Usuário de Referência (`US-*`)** | 18 histórias (`US-01` a `US-18`) |
| **Protótipos de Tela Originais** | 14 telas (Dashboard, Agenda, Salas, Paciente, Prontuário/IA, Procedimento, CRM, Estoque, Financeiro, Teleconsulta, Portal, Qualidade/Ativos, Studio No-Code, Integrações) |
| **Plano de Execução-Base (2 Devs Jr)** | 115 sprints de 15 dias (57,5 meses / 9.200 h efetivas), organizadas em 7 releases (`R0` a `R6`) |
| **Status Atual no Repositório (`walletz-med-api`)** | Módulo 1 implementado em NestJS + Prisma + PostgreSQL (`13` migrações, `19` suítes / `141` testes passando em 2026-12-04) |

---

## 2. Mapa de Arquivos em `contexto/`

| Arquivo | Conteúdo Consolidado | Fontes Originais |
|---|---|---|
| [01-visao-produto-e-jornadas.md](./01-visao-produto-e-jornadas.md) | Declaração do produto, diferencial de ciclo fechado, benchmark competitivo, segmentos, personas, não-objetivos e fluxogramas das 6 jornadas ponta a ponta | `Documentacao_Requisitos_e_Telas.pdf`, `Caderno_Mestre_de_Negocio_e_Refinamento.pdf` |
| [02-regras-de-negocio-e-conformidade.md](./02-regras-de-negocio-e-conformidade.md) | 30 Regras Críticas (`RN-001..030`), 32 RNFs (`RNF-001..032`), governança de dados e acesso, LGPD/Privacy by Design, marcos regulatórios (CFM, SBIS, TISS, RNDS, Anvisa, ANPD), segurança por camadas, modelo de ameaças e governança de IA (CFM 2.454/2026) | `Caderno_Mestre_de_Negocio_e_Refinamento.pdf`, `Documentacao_Requisitos_e_Telas.pdf` |
| [03-catalogo-21-modulos-e-requisitos.md](./03-catalogo-21-modulos-e-requisitos.md) | Especificação completa dos **21 módulos** e todos os **312 Requisitos Funcionais (`RF-*`)**, atores, objetos, fluxos, regras locais, exceções, dependências, decisões de refinamento e 18 User Stories (`US-01..18`) | `Caderno_Mestre_de_Negocio_e_Refinamento.pdf`, `Documentacao_Requisitos_e_Telas.pdf` |
| [04-modulo-01-especificacao-completa.md](./04-modulo-01-especificacao-completa.md) | Especificação executável do **Módulo 1 (Organização, Unidades e Acesso)**: `BR-ORG-001..020`, `RF-ORG-001..010` detalhados, `UC-ORG-01..07`, máquinas de estado, matriz de acesso e SoD, política de erros, eventos de domínio, recorte Sprint 1 (`ORG-AC-01..08`, `T-S1-001..012`), `DEC-ORG-001..009`, DoR/DoD | `Modulo_01_Organizacao_Unidades_Acesso.pdf`, `Descricao_Detalhada_Modulo_01.pdf` |
| [05-arquitetura-codigo-e-banco-atual.md](./05-arquitetura-codigo-e-banco-atual.md) | Arquitetura técnica recomendada vs. código real em `walletz-med-api` (`src/`, `prisma/schema.prisma`), diagrama ER do banco, endpoints REST, guardas RBAC/MFA/Tenant, regras de domínio puras (`Cnpj`, `CodeGenerator`, `UnitRules`, `state-machine`), matriz de evidências e limitações conhecidas | Código-fonte em `src/`, `prisma/schema.prisma`, `docs/*.md` |
| [06-telas-prototipos-e-design-system.md](./06-telas-prototipos-e-design-system.md) | Consolidação dos 14 protótipos de tela, arquitetura da informação, identidade visual **Prism Flow** (paleta, tipografia, aplicação) e fluxograma de navegação | `Documentacao_Requisitos_e_Telas.pdf`, `Identidade_Visual_Escolhida.pdf` |
| [07-roadmap-sprints-e-governanca.md](./07-roadmap-sprints-e-governanca.md) | Plano completo de **115 sprints (`S001..S115`)**, releases `R0..R6`, capacidade de 2 Devs Jr (80 h/sprint), Sprint 0 e pacote de refinamento da Sprint 1, estratégia de testes, migração/onboarding, riscos, decisões abertas (`DEC-001..008`) e glossário | `Plano_Completo_Sprints_2_Devs_Jr.pdf`, `Caderno_Mestre_de_Negocio_e_Refinamento.pdf`, `Documentacao_Requisitos_e_Telas.pdf` |

---

## 3. Mapa de Dependências Entre os 21 Módulos

```mermaid
flowchart TB
    subgraph NUCLEO["Núcleo Administrativo & Segurança (Fundação)"]
        M01["01. Organização, Unidades e Acesso"]
        M17["17. Equipe, Escalas e Credenciais"]
    end

    subgraph IDENTIDADE_JORNADA["Identidade do Paciente & Agenda"]
        M10["10. CRM e Comunicação"]
        M02["02. Pacientes e Consentimentos"]
        M03["03. Agenda e Jornada Operacional"]
        M12["12. Integrações e Portal do Paciente"]
    end

    subgraph CLINICO_OPERACIONAL["Cuidado Clínico, Salas & Procedimento Seguro"]
        M13["13. Salas, Poltronas e Fluxo Físico"]
        M04["04. Prontuário Eletrônico (PEP)"]
        M05["05. Documentos e Prescrição"]
        M06["06. Telemedicina"]
        M14["14. Procedimentos e Seg. Medicamentosa"]
        M11["11. Inteligência Artificial"]
    end

    subgraph RECURSOS_BACKOFFICE["Estoque, Ativos, Qualidade & Financeiro"]
        M07["07. Estoque, Compras e Rastreabilidade"]
        M16["16. Ativos, Manutenção e Cadeia Fria"]
        M15["15. Qualidade e Segurança do Paciente"]
        M08["08. Financeiro, Fiscal e Repasses"]
    end

    subgraph ENTERPRISE["Enterprise, Diagnóstico & Governança"]
        M09["09. Convênios, TISS e Glosas"]
        M19["19. Laboratório e Diagnóstico por Imagem"]
        M18["18. Engajamento, Referência e Reputação"]
        M20["20. Studio No-Code e Automação"]
        M21["21. Migração, Onboarding e Suporte"]
    end

    M01 --> M02
    M01 --> M03
    M01 --> M17
    M01 --> M07
    M01 --> M08
    M17 --> M03
    M17 --> M14

    M10 --> M02
    M02 --> M03
    M02 --> M04
    M02 --> M12
    M03 --> M13
    M03 --> M04
    M03 --> M06
    M03 --> M08

    M04 --> M05
    M04 --> M11
    M04 --> M14
    M04 --> M19
    M05 --> M14
    M06 --> M04
    M06 --> M05

    M13 --> M14
    M16 --> M13
    M16 --> M07
    M07 --> M14
    M14 --> M07
    M14 --> M08
    M14 --> M15

    M08 --> M09
    M04 --> M09
    M19 --> M04
    M19 --> M09
    M10 --> M18
    M01 --> M20
    M01 --> M21
```

---

## 4. Princípios Invariantes para Qualquer IA Trabalhando Neste Repositório

1. **Isolamento Multi-Tenant Estrito (`RN-015`, `BR-ORG-001`, `BR-ORG-007`):** Todo dado de negócio pertence a um `tenant_id`. Nunca aceitar `tenantId` enviado pelo cliente no corpo ou query; derivar sempre da sessão autenticada no servidor (`IdentityLoader` → `RequestContext`). IDs de outro tenant retornam erro seguro (`404`, sem revelar existência).
2. **Ciclo Fechado Rastreável (`RN-004`, `RN-005`, `RN-019`):** O diferencial central do produto é conectar `Prescrição/Protocolo → Sala/Recurso → Lote Efetivamente Consumido → Administração → Baixa de Estoque → Evento Financeiro/Repasse`.
3. **Imutabilidade e Append-Only (`RN-001`, `RN-013`, `RN-021`, `BR-ORG-011`, `BR-ORG-019`):** Registros clínicos assinados, documentos revogados, relatos de incidentes e trilhas de auditoria (`audit_event`, `status_history`) **nunca** são apagados ou sobrescritos silenciosamente. Correções ocorrem por adendo ou novo evento vinculado.
4. **IA Sem Autonomia Clínica (`RN-002`, `RN-026`, `RN-027`):** IA gera rascunhos/sugestões com fonte e versão explícitas; nunca diagnostica, prescreve, assina ou finaliza atendimento sem ação humana explícita, devendo ser desligável pelo médico sem penalização.
5. **Convenções de Código do Backend (`walletz-med-api`):**
   - Arquitetura modular NestJS + Prisma + PostgreSQL em camadas: `entities` (regras puras), `application` (serviços/casos de uso), `apresentation` (controllers e DTOs), `common` (contexto, erros, segurança, state machines).
   - **Sem operadores ternários (`? :`)** e **com comentário/docstring em cada método** (regra explícita documentada em `docs/DECISOES-TECNICAS.md`).
   - Controle de concorrência otimista via `rowVersion` (HTTP `409`), idempotência em criações via `Idempotency-Key` e chaves estrangeiras compostas `(id, tenant_id)` no banco.
