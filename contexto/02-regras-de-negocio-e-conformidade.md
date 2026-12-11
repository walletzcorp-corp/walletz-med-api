# 02 — Regras de Negócio Críticas, Requisitos Não Funcionais, Segurança e Conformidade

> **Fontes consolidadas:** `Walletz_Med_Caderno_Mestre_de_Negocio_e_Refinamento.pdf` (Seções 25, 26, 27) e `Walletz_Med_Documentacao_Requisitos_e_Telas.pdf` (Seções 7, 8, 10, 11, 15).

---

## 1. As 30 Regras de Negócio Críticas Transversais (`RN-001` a `RN-030`)

Estas regras evitam inconsistências clínicas, financeiras, regulatórias e de estoque em todo o sistema. **Devem ser rastreadas até testes automatizados e evidências de aceite.**

| ID | Regra de Negócio | Domínio Primário |
|---|---|---|
| **RN-001** | Um registro clínico assinado não pode ser apagado ou sobrescrito; correções ocorrem por adendo vinculado. | Prontuário (PEP) |
| **RN-002** | A IA produz rascunhos e sugestões; somente profissional autorizado confirma e assina o conteúdo clínico. | IA / PEP |
| **RN-003** | Comunicações assistenciais e comerciais têm finalidades, preferências e trilhas separadas. | CRM / Pacientes |
| **RN-004** | O procedimento realizado deve gerar, de forma atômica ou compensável, evento clínico, baixa de estoque e evento financeiro. | Procedimentos / Estoque / Fin. |
| **RN-005** | O lote aplicado ao paciente deve ser o lote efetivamente consumido, não apenas o inicialmente reservado. | Procedimentos / Estoque |
| **RN-006** | Saldo negativo de estoque é bloqueado por padrão; exceções exigem perfil e justificativa. | Estoque |
| **RN-007** | Cancelamento clínico não elimina evento financeiro já liquidado; deve iniciar fluxo de estorno/crédito. | Financeiro / Agenda |
| **RN-008** | Regras de repasse são versionadas e aplicadas conforme data do atendimento/competência definida. | Financeiro |
| **RN-009** | Duplicidade de paciente não pode ser resolvida automaticamente quando houver conflito de identidade. | Pacientes |
| **RN-010** | Exportações em massa exigem permissão reforçada, justificativa e auditoria. | Segurança / LGPD |
| **RN-011** | A gravação de teleconsulta permanece desativada por padrão e depende de política e consentimento aplicáveis. | Telemedicina |
| **RN-012** | Integrações comerciais não recebem conteúdo clínico por padrão. | Integrações / CRM |
| **RN-013** | Documentos revogados permanecem auditáveis e marcados como inválidos, sem exclusão silenciosa. | Documentos |
| **RN-014** | Versões TISS/TUSS e demais terminologias devem observar vigência do evento e da transmissão. | TISS / Convênios |
| **RN-015** | O tenant é a fronteira primária de isolamento e deve existir em toda consulta, evento e arquivo. | Organização / Segurança |
| **RN-016** | Uma sala só pode ser liberada após checklist aplicável e resolução de bloqueios críticos. | Salas / Fluxo Físico |
| **RN-017** | Equipamento vencido, em manutenção ou sem qualificação aplicável não pode ser reservado ou utilizado. | Ativos / Procedimentos |
| **RN-018** | Medicamento vencido, recolhido, incompatível ou fora de condição deve ser bloqueado antes do preparo. | Procedimentos / Estoque |
| **RN-019** | A administração deve vincular paciente, prescrição, protocolo, dose, via, lote, profissional, sala e horário efetivos. | Procedimentos |
| **RN-020** | Dupla checagem não pode ser simulada pelo mesmo usuário quando a regra exigir dois profissionais. | Procedimentos |
| **RN-021** | Incidente e quase falha preservam o relato original; análise e correção são registros vinculados. | Qualidade |
| **RN-022** | Alteração de protocolo publicado exige nova versão, aprovação, vigência e análise dos atendimentos em curso. | Studio / Protocolos |
| **RN-023** | Credencial profissional inválida bloqueia apenas os atos dependentes dela e gera alerta de continuidade. | Equipe / Organização |
| **RN-024** | Valor crítico de exame exige registro de comunicação e ciência conforme protocolo configurado. | Diagnóstico / Laboratório |
| **RN-025** | Configuração no-code não pode remover controles centrais de segurança, privacidade ou auditoria. | Studio No-Code |
| **RN-026** | Uso de IA deve ser informado, classificado por risco, supervisionado e desligável pelo médico. | IA / Governança |
| **RN-027** | Resultado de IA fora da população, finalidade ou versão validada não pode ser apresentado como recomendação clínica. | IA / Governança |
| **RN-028** | Marketing, reputação e indicação não podem induzir tratamento, expor dado clínico ou prometer resultado. | Engajamento / CRM |
| **RN-029** | Transferência de paciente entre etapas preserva responsável, localização, horário e pendências de segurança. | Salas / Fluxo Físico |
| **RN-030** | A indisponibilidade de fornecedor externo deve produzir estado explícito e alternativa operacional segura. | Integrações / Resiliência |

---

## 2. Os 32 Requisitos Não Funcionais (`RNF-001` a `RNF-032`)

> **Nota de Produto:** As metas abaixo constituem a baseline do produto. SLA, RPO, RTO, retenção, volumes e certificações tornam-se compromisso contratual somente após validação de arquitetura, custo e escopo.

| ID | Categoria | Requisito / Meta | Validação Esperada |
|---|---|---|---|
| **RNF-001** | Disponibilidade | SLA inicial de 99,9% mensal no plano padrão, excluídas janelas comunicadas. | SLO / monitoramento |
| **RNF-002** | Desempenho | p95 < 2 s nas operações comuns e < 4 s em relatórios usuais. | Teste de carga |
| **RNF-003** | Escala | Escalar horizontalmente API, filas, tarefas e leitura de documentos. | Teste progressivo |
| **RNF-004** | Continuidade | RPO e RTO definidos por serviço e testados por simulado periódico. | Teste de restauração |
| **RNF-005** | Criptografia | TLS moderno em trânsito e criptografia forte em bancos, backups e arquivos. | Evidência técnica |
| **RNF-006** | Identidade | MFA obrigatório para perfis privilegiados e opção para todos. | Teste de acesso |
| **RNF-007** | Autorização | RBAC com escopo por tenant/unidade; avaliar ABAC para contexto assistencial. | Matriz e testes |
| **RNF-008** | Auditoria | Eventos de segurança e clínicos protegidos contra alteração e com horário confiável. | Ensaios SBIS |
| **RNF-009** | Segregação | Nenhuma consulta ou arquivo pode atravessar tenants sem autorização explícita. | Pentest + testes |
| **RNF-010** | Privacidade | Minimização, finalidade, retenção, consentimento e rastreabilidade por design. | RIPD / ROPA |
| **RNF-011** | Secure SDLC | SAST, DAST, SCA, secret scanning, revisão e critérios de release. | Pipeline |
| **RNF-012** | Observabilidade | Métricas, logs e traces correlacionados sem dados sensíveis desnecessários. | Dashboards |
| **RNF-013** | Acessibilidade | Adotar WCAG 2.2 AA como referência de UX e testes. | Auditoria |
| **RNF-014** | Compatibilidade | Navegadores atuais e layout responsivo; estratégia offline limitada e explícita. | Matriz de dispositivos |
| **RNF-015** | Portabilidade | Exportação legível e estruturada sem aprisionamento do cliente. | Teste de exportação |
| **RNF-016** | Manutenibilidade | Arquitetura modular, ADRs, API versionada e cobertura de testes por risco. | Quality gates |
| **RNF-017** | Interoperabilidade | FHIR R4 no modelo canônico; TISS versionado por vigência. | Validação de esquema |
| **RNF-018** | IA | Versionamento, avaliação, rastreabilidade, supervisão humana e rollback. | Evals clínicos |
| **RNF-019** | Residência | Registrar localização de armazenamento e suboperadores por cliente/plano. | Inventário |
| **RNF-020** | Suporte | Telemetria segura, impersonação controlada e aprovação para acesso assistido. | Auditoria |
| **RNF-021** | Segurança clínica | Hazard log, análise de risco e barreiras testadas para fluxos de maior dano potencial. | Safety case |
| **RNF-022** | Qualidade de dados | Completude, validade, unicidade, proveniência e reconciliação mensuradas por domínio. | Data quality SLO |
| **RNF-023** | Resiliência | Degradação controlada quando comunicação, pagamento, IA ou integração estiver indisponível. | Chaos / failover |
| **RNF-024** | Recuperação | Backups imutáveis, restauração granular e simulado de desastre com evidência. | DR exercise |
| **RNF-025** | Mobile | Fluxos críticos responsivos e estratégia PWA/app alinhada a risco e conectividade. | Teste em dispositivos |
| **RNF-026** | Configurabilidade | Configuração versionada, testável, auditável e isolada por tenant/unidade. | Teste de regressão |
| **RNF-027** | Release | Canary/feature flag, rollback, migração reversível e comunicação de impacto. | Release gate |
| **RNF-028** | Dados de IA | Proibir treino com dado do cliente sem base, contrato, minimização e governança explícitos. | Auditoria de dataset |
| **RNF-029** | Experiência | Tarefas críticas testadas com tempo, erro, sucesso e satisfação por papel. | Teste de usabilidade |
| **RNF-030** | Internacionalização | Idioma, fuso, moeda, identificadores e formatos separados das regras regulatórias locais. | Matriz regional |
| **RNF-031** | Operação | SLO por jornada, monitoramento sintético e runbooks para incidentes críticos. | Game day |
| **RNF-032** | Custo | FinOps por tenant, módulo, armazenamento, integração e execução de IA. | Unit economics |

---

## 3. Governança de Dados, Acesso e Segurança Clínica

### 3.1 Princípios Obrigatórios
- `tenant_id` e `unit_id` (quando aplicável) compõem o contexto de autorização em **toda** operação.
- Dados **clínicos**, **comerciais** e **financeiros** são estritamente separados por finalidade e privilégio.
- Acesso privilegiado usa **MFA**; suporte assistido é **temporário, aprovado, mascarado e auditado**.
- Registros assinados, eventos críticos e evidências não sofrem exclusão ou alteração silenciosa.
- Logs evitam dados sensíveis desnecessários e mantêm `correlation_id` para investigação.
- Fluxos de maior dano potencial possuem **hazard log**, barreiras e testes negativos.
- Integrações têm escopo mínimo, versionamento, idempotência, retentativa e reconciliação.

### 3.2 Matriz Base de Acesso por Papel

| Papel | Escopo Esperado | Restrição Principal |
|---|---|---|
| **Recepção** | Dados cadastrais, agenda, check-in e documentos administrativos | Conteúdo clínico restrito, salvo alertas necessários |
| **Profissional assistencial** | Prontuário e dados do atendimento sob relação assistencial | Sem acesso financeiro amplo por padrão |
| **Enfermagem** | Triagem, procedimento, lote, sala e monitoramento | Prescrição/assinatura conforme competência |
| **Financeiro** | Títulos, pagamentos, contratos, repasses e relatórios | Sem conteúdo clínico além do necessário ao faturamento |
| **Gestor** | Indicadores agregados e operação autorizada | Dados identificáveis apenas quando necessário |
| **Suporte** | Telemetria e acesso assistido aprovado | Mascaramento, tempo limitado e auditoria |

---

## 4. Conformidade Regulatória e Privacy by Design

### 4.1 Marcos Regulatórios Aplicáveis
| Referência | Implicação de Produto e Engenharia |
|---|---|
| **LGPD (Lei 13.709/2018) e ANPD** | Dados de saúde são sensíveis; exigem governança reforçada, finalidade, base legal, direitos do titular (DSAR), ROPA, RIPD e resposta a incidentes. |
| **ANPD Resolução 15/2024** | Comunicação de incidentes de segurança à ANPD/titulares com prazo de referência de **3 dias úteis** para incidentes abrangidos. |
| **Lei 13.787/2018** | Digitalização, guarda, manuseio e temporalidade de prontuários. |
| **Lei 14.063/2020** | Assinaturas eletrônicas (simples, avançada e qualificada), inclusive em saúde. |
| **Resolução CFM 1.821/2007** | Preservação e digitalização do prontuário; requisitos de segurança e NGS2. |
| **Resolução CFM 2.314/2022** | Telemedicina: padrões éticos/técnicos, consentimento, registro de atendimento e responsabilidade profissional. |
| **Resolução CFM 2.381/2024** | Emissão de documentos médicos e requisitos de identificação/validade por tipo documental. |
| **Resolução CFM 2.454/2026** | IA na medicina: transparência, autonomia médica, classificação de risco, supervisão humana, auditoria e monitoramento contínuo. |
| **Certificação S-RES SBIS v5.2** | Listas de requisitos específicas para PEP clínica/ambulatório, telessaúde, receita digital e segurança. |
| **Padrão TISS (ANS maio/julho 2026)** | Componentes organizacionais versionados (ex.: 04.03.00 / 01.06.00), terminologias TUSS por vigência e assinatura de documentos. |
| **RNDS / Ministério da Saúde** | Interoperabilidade oficial via FHIR R4; exige adesão, guias e perfis oficiais. |
| **Anvisa RDC 36/2013, 63/2011 e 222/2018** | Segurança do paciente, gestão de incidentes, boas práticas de funcionamento e resíduos de serviços de saúde. |
| **CNES** | Cadastro Nacional de Estabelecimentos de Saúde para unidades assistenciais. |
| **W3C WCAG 2.2 AA** | Acessibilidade de interface e usabilidade. |

> **Alerta Regulatório:** O software não se torna automaticamente "conforme" apenas por incluir criptografia e assinatura digital. Exige matriz requisito-evidência, escopo formal de certificação, ensaios e validação jurídica especializada.

### 4.2 Privacy by Design (Checklist Obrigatório)
1. Mapear controlador, operador, suboperadores, finalidade, base legal, compartilhamentos, retenção e descarte.
2. Separar dados clínicos, comerciais e financeiros por contexto de autorização.
3. Manter **ROPA** (inventário de tratamento) e **RIPD** (relatório de impacto) para operações de alto risco.
4. Disponibilizar portal de solicitações do titular (DSAR) e fluxo de análise, **sem apagar registros sujeitos a guarda legal**.
5. Manter e exercitar plano de resposta a incidentes (prazo ANPD de 3 dias úteis).

---

## 5. Arquitetura de Segurança e Modelo de Ameaças

### 5.1 Controles por Camada
| Camada | Controles Mínimos |
|---|---|
| **Identidade** | OIDC, MFA, proteção contra credential stuffing, sessão curta em contexto sensível, inventário de dispositivos. |
| **Autorização** | RBAC por tenant/unidade, autorização no servidor (nunca só no front), relação assistencial, exportações reforçadas. |
| **Aplicação** | Validação estrita de entrada, proteção CSRF/XSS/SSRF, upload seguro, rate limits, idempotência e secure headers. |
| **Dados** | Criptografia em trânsito (TLS) e repouso, chaves gerenciadas, segregação, mascaramento, retenção e backup protegido. |
| **Auditoria** | Evento append-only com ator, papel, tenant, unidade, paciente/objeto, ação, resultado, origem, UTC e `correlation_id`. |
| **DevSecOps** | SAST, SCA, DAST, secret scan, IaC scan, revisão obrigatória, SBOM, patches e pentest independente. |
| **Operação** | SIEM/alertas, resposta a incidentes, acesso de suporte temporário, continuidade e testes de restauração. |

### 5.2 Modelo de Ameaças Prioritário
1. Acesso indevido ao prontuário por usuário interno curioso ou comprometido.
2. Falha de filtro `tenant_id` em consulta, cache, busca, arquivo ou evento assíncrono.
3. Exportação em massa e exfiltração por integração ou credencial comprometida.
4. Upload de arquivo malicioso em exames e anexos.
5. Webhook falso ou repetido alterando pagamento ou agendamento.
6. *Prompt injection* em documentos processados por IA e vazamento por contexto inadequado.
7. Comprometimento da cadeia de dependências e segredos no pipeline de CI/CD.

---

## 6. Arquitetura e Governança de IA (CFM 2.454/2026)

### 6.1 Fluxo de Governança e Supervisão de IA

```mermaid
flowchart TD
    AI0["Solicitação de Uso de IA<br/>(Transcrição / Resumo / Extração / Previsão)"] --> AI1{"Caso de Uso Aprovado<br/>e Dentro da Finalidade/População?"}
    AI1 -- Não --> AI_BLK["BLOQUEAR EXECUÇÃO (RF-IA-020 / RN-027)"]
    AI1 -- Sim --> AI2{"Classificação de Risco<br/>CFM 2.454/2026?"}
    AI2 -- Inaceitável --> AI_BLK
    AI2 -- Baixo/Médio/Alto --> AI3["Aplicar Filtro de Autorização<br/>e Minimizar Entrada (Tenant/Paciente)"]
    AI3 --> AI4["Executar Modelo/Prompt Versionado<br/>Informar Profissional e Paciente (RN-026)"]
    AI4 --> AI5["Gerar Rascunho com Proveniência,<br/>Links para Fontes e Confiança"]
    AI5 --> AI6["Registrar Log Completo:<br/>tenant, ator, modelo/prompt, fontes, latência, custo"]
    AI6 --> AI7{"Ação Explícita do<br/>Profissional Autorizado"}
    AI7 -- Editar/Aceitar --> AI8["Aplicar no PEP<br/>(Assinatura é exclusivamente humana - RN-002)"]
    AI7 -- Rejeitar/Desligar --> AI9["Descartar ou Desativar IA<br/>sem Penalização (RF-IA-015)"]
```

### 6.2 Classificação de Risco (CFM 2.454/2026)
| Classe | Exemplos Iniciais | Controle Mínimo Obrigatório |
|---|---|---|
| **Baixo** | Agendamento, logística e apoio administrativo | Inventário, informação, revisão periódica e monitoramento. |
| **Médio** | Rascunho clínico, extração de exames e apoio não autônomo | Supervisão ativa, avaliação de desempenho/viés, auditoria e rollback. |
| **Alto** | Influência direta em decisão crítica ou paciente vulnerável | Validação rigorosa, monitoramento contínuo, governança reforçada e restrição de uso. |
| **Inaceitável** | Autonomia incompatível, dano potencial ou violação de direitos | **Uso bloqueado no produto.** |

### 6.3 Casos de Uso Priorizados e Guardrails
| Caso | Valor | Risco Principal | Guardrail Obrigatório |
|---|---|---|---|
| **Transcrição e rascunho** | Reduz digitação | Omissão / invenção | Fonte rastreável, revisão e comparação |
| **Resumo longitudinal** | Acelera contexto | Perda de nuance | Links para registros originais e data |
| **Extração de exames** | Estrutura PDFs | Leitura incorreta | Indicador de confiança + validação humana |
| **Pesquisa no prontuário** | Localiza informação | Acesso indevido | Filtro de autorização antes e depois do RAG |
| **Agendamento conversacional** | Reduz carga da recepção | Reserva errada | Confirmação explícita e handoff humano |
| **Previsão no-show / demanda** | Otimiza agenda | Viés discriminatório | Monitoramento de viés e explicabilidade |
| **Previsão glosa / estoque** | Previne perdas | Falso positivo | Sugestão assistida, nunca bloqueio cego |

### 6.4 Registro Mínimo de Cada Execução de IA
- `tenant_id`, usuário, finalidade, paciente/objeto autorizado e base de contexto.
- Modelo, versão, configuração, template/prompt e ferramentas utilizadas.
- Entrada minimizada, saída gerada, fontes citadas, confiança (quando aplicável) e ação final do usuário (aceitou, editou, rejeitou).
- Latência, custo, erros, avaliação amostral e capacidade de rollback.
- **Proibição de treino (`RNF-028`):** Proibido treinar modelos com dados de clientes sem base legal, contrato, minimização e governança explícitos.
