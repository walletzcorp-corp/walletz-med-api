# 07 — Roadmap, Plano Completo das 115 Sprints, Qualidade, Migração, Riscos e Glossário

> **Fontes consolidadas:** `Walletz_Med_Plano_Completo_Sprints_2_Devs_Jr.pdf` (18 págs, 25/08/2026), `Walletz_Med_Caderno_Mestre_de_Negocio_e_Refinamento.pdf` (Seções 28–32) e `Walletz_Med_Documentacao_Requisitos_e_Telas.pdf` (Seções 16–24).

---

## 1. Premissas Executivas e Capacidade (Plano 2 Desenvolvedores Júnior)

### 1.1 Capacidade Efetiva por Sprint (15 dias / 10 dias úteis)
| Componente | Horas / Sprint | Premissa |
|---|---|---|
| Capacidade contratual bruta | `160 h` | 2 devs × 10 dias úteis × 8 h |
| Cerimônias, documentação e alinhamentos | `-24 h` | Refinamento, planning, daily, review, retro, docs |
| Aprendizado, mentoria e rework júnior | `-32 h` | Curva de domínio, code review e correções |
| Testes, correções e interrupções | `-24 h` | Automação, regressão, bugs e suporte de homologação |
| **Capacidade efetiva planejada** | **`80 h`** | Base conservadora em todo o cronograma (`9.200 h` totais em 115 sprints) |

### 1.2 Apoios Mínimos Obrigatórios para o Prazo Permanecer Válido
| Papel | Dedicação Mínima | Responsabilidade |
|---|---|---|
| **Tech Lead / Arquiteto sênior** | 8–12 h/semana | ADRs, revisão de código, segurança e mentoria |
| **QA** | 20 h/semana (a partir da S003) | Estratégia, automação, regressão e evidências |
| **PO / Analista de negócio** | 10–16 h/semana | Refinamento, aceite e decisão de escopo |
| **UX / UI** | 8 h/semana | Fluxos, protótipos e usabilidade |
| **Especialista clínico** | 4–8 h/semana | Regras, barreiras e validação assistencial |
| **Segurança / DevOps / DPO** | Por marco | Infra, LGPD, pentest e conformidade |

> **Nota de Realinhamento (Rebaseline no Caderno Mestre):** Originalmente o plano previa S001-S004 como *Fundação, discovery e engenharia* (4 sprints) dentro das 115 sprints. No Caderno Mestre, a **Sprint 0** (10 dias úteis) substitui o discovery inicial e cria o backlog, mantendo `115` ciclos quinzenais (`Sprint 0 + Sprints 1 a 114`). Para compromisso externo com 2 juniores + apoios mínimos, a reserva recomendada é de **58 a 66 meses** (linha de base interna: `57,5 meses`; sem apoio sênior, o horizonte ultrapassa `72 meses`). Com equipe multidisciplinar completa (18–24 pessoas, 24–40 mil horas), a plataforma competitiva é estimada em **18–26 meses** após discovery.

---

## 2. Mapa de Releases (`R0` a `R6`) e Timeline

```mermaid
flowchart LR
    R0["R0: Fundação<br/>S001–S004 (0–2m)<br/>Base executável, CI/CD, Auth/Audit"] --> R1["R1: Núcleo Clínico<br/>S005–S034 (2–17m)<br/>Org, Paciente, Agenda, PEP, Docs"]
    R1 --> R2["R2: Operação Segura<br/>S035–S047 (17–23,5m)<br/>Salas e Procedimentos"]
    R2 --> R3["R3: MVP Comercial<br/>S048–S060 (24–30m)<br/>Estoque e Financeiro"]
    R3 --> R4["R4: Experiência & Escala<br/>S061–S093 (30,5–46,5m)<br/>CRM, Portal, Telemed, Qualidade, Ativos, Equipe, No-Code"]
    R4 --> R5["R5: Inteligência & Enterprise<br/>S094–S110 (47–55m)<br/>IA, TISS, Lab/DICOM, Migração"]
    R5 --> R6["R6: Produção<br/>S111–S115 (55,5–57,5m)<br/>Hardening, Conformidade, Piloto, Go-Live"]
```

### Prazo Estimado por Módulo (Cronograma Sequencial 2 Devs Jr)
| Módulo | Req. | Sprints | Faixa | Meses | Horas Efetivas |
|---|---|---|---|---|---|
| Fundação, discovery e engenharia | Transversal | 4 | S001–S004 | 2,0 | 320 h |
| 01. Organização, unidades e acesso | 10 | 5 | S005–S009 | 2,5 | 400 h |
| 02. Pacientes e consentimentos | 18 | 6 | S010–S015 | 3,0 | 480 h |
| 03. Agenda e jornada operacional | 17 | 6 | S016–S021 | 3,0 | 480 h |
| 04. Prontuário eletrônico | 24 | 9 | S022–S030 | 4,5 | 720 h |
| 05. Documentos e prescrição | 10 | 4 | S031–S034 | 2,0 | 320 h |
| 13. Salas, poltronas, equipamentos e fluxo físico | 20 | 6 | S035–S040 | 3,0 | 480 h |
| 14. Procedimentos e segurança medicamentosa | 18 | 7 | S041–S047 | 3,5 | 560 h |
| 07. Estoque, compras e rastreabilidade | 17 | 6 | S048–S053 | 3,0 | 480 h |
| 08. Financeiro, fiscal e repasses | 20 | 7 | S054–S060 | 3,5 | 560 h |
| 10. CRM e comunicação | 19 | 5 | S061–S065 | 2,5 | 400 h |
| 12. Integrações e portal do paciente | 20 | 7 | S066–S072 | 3,5 | 560 h |
| 06. Telemedicina | 9 | 3 | S073–S075 | 1,5 | 240 h |
| 15. Qualidade e segurança do paciente | 13 | 4 | S076–S079 | 2,0 | 320 h |
| 16. Ativos, manutenção, esterilização e cadeia fria | 13 | 4 | S080–S083 | 2,0 | 320 h |
| 17. Equipe, escalas e credenciais | 10 | 3 | S084–S086 | 1,5 | 240 h |
| 18. Engajamento, referência e reputação | 12 | 3 | S087–S089 | 1,5 | 240 h |
| 20. Studio no-code e automação | 10 | 4 | S090–S093 | 2,0 | 320 h |
| 11. Inteligência artificial | 20 | 6 | S094–S099 | 3,0 | 480 h |
| 09. Convênios, TISS e glosas | 10 | 4 | S100–S103 | 2,0 | 320 h |
| 19. Laboratório e diagnóstico por imagem | 12 | 4 | S104–S107 | 2,0 | 320 h |
| 21. Migração, onboarding e suporte | 10 | 3 | S108–S110 | 1,5 | 240 h |
| Hardening, conformidade, pilotos e go-live | Transversal | 5 | S111–S115 | 2,5 | 400 h |

---

## 3. Definition of Ready (DoR) e Definition of Done (DoD)

### Definition of Ready (DoR)
1. Objetivo e valor de negócio claros.
2. Ator, contexto, fluxo e exceções definidos.
3. Critérios de aceite testáveis, incluindo autorização e cenário negativo.
4. Protótipo, contrato ou exemplo disponível quando necessário.
5. Dados, integração, auditoria e impacto regulatório identificados.
6. Dependências desbloqueadas ou plano de spike aprovado.
7. Item estimado, pequeno para a sprint e com dono do aceite nomeado.

### Definition of Done (DoD Regulada)
| Porta | Condição Obrigatória |
|---|---|
| **Critério funcional** | História atende regra e cenário de exceção aceitos pelo PO e, quando aplicável, pelo especialista clínico. |
| **Código revisado** | Pull request revisado; padrões, dependências, migrations e feature flags documentados. |
| **Testes** | Testes unitários e de integração essenciais; regressão do fluxo impactado; evidência anexada. |
| **Segurança e privacidade** | Autorização, auditoria, minimização e tratamento de dado sensível validados; sem segredos em logs. |
| **Homologação** | Incremento implantado em homologação, demonstrável e sem defeito crítico aberto. |
| **Operação** | Logs, métricas, alerta e rollback/contingência definidos conforme criticidade. |
| **Documentação** | Contrato de API, ADR, regra, runbook ou manual atualizado na mesma sprint; matriz regulatória CFM/SBIS/TISS/LGPD vinculada quando aplicável. |

> **Regra de entrega:** Uma sprint não é considerada entregue apenas porque o código foi concluído; precisa estar em homologação, demonstrada, testada, documentada e aceita.

---

## 4. Plano Detalhado Sprint a Sprint (`S001` a `S115`)

### R0 — Fundação (`S001`–`S004`)
| Sprint | Objetivo | Entregável Demonstrável | Critério de Aceite |
|---|---|---|---|
| **S001** | Discovery e recorte operacional | Mapa de jornadas, personas, riscos, hipóteses e backlog inicial priorizado | Jornadas de agenda, sala, procedimento, estoque e financeiro aprovadas por PO e especialista clínico + DoD |
| **S002** | Arquitetura executável e repositórios | Monólito modular inicial, ADRs, repositórios, padrões de código e ambiente local reproduzível | Aplicação sobe por instrução única e módulos possuem fronteiras documentadas + DoD |
| **S003** | CI/CD, homologação e observabilidade | Pipeline com build, testes, análise estática, deploy em homologação, logs e métricas básicas | Commit aprovado chega à homologação com rastreabilidade e rollback demonstrado + DoD |
| **S004** | Identidade, auditoria e DoD | Login base, sessões, trilha de auditoria, design system, estratégia de testes e DoD regulada | Acesso, alteração e falha relevante ficam auditáveis; primeiro incremento demonstrado + DoD |

### R1 — Núcleo Clínico (`S005`–`S034`)
| Sprint | Módulo / Objetivo | Entregável Demonstrável | Critério de Aceite |
|---|---|---|---|
| **S005** | Organização: Organização e unidades | Cadastro de organização, CNPJ, marca, unidade, endereço, fuso e configuração regional | Criar, editar, ativar e consultar organização e unidades com auditoria |
| **S006** | Organização: Usuários, papéis e permissões | RBAC por função e unidade, convites, bloqueio, expiração de sessão e histórico de usuário | Matriz de acesso impede ações não autorizadas e registra tentativas críticas |
| **S007** | Organização: Profissionais e vínculos | Cadastro de profissionais, especialidades, documentos e vínculo com múltiplas unidades | Vigência e unidade controlam corretamente disponibilidade e acesso |
| **S008** | Organização: Serviços, preços e recursos | Catálogo de serviços, procedimentos, duração, preços e recursos agendáveis | Serviço publicado pode ser usado pela agenda e mantém versão de preço |
| **S009** | Organização: Configuração multiunidade | Regras por unidade, identidade visual básica, segregação de dados e painel administrativo | Duas unidades operam com regras próprias sem vazamento de dados |
| **S010** | Pacientes: Cadastro e identificação | Cadastro do paciente, nome social, documentos, contatos, endereço, CNS e convênios | Campos obrigatórios e validações evitam cadastro inconsistente |
| **S011** | Pacientes: Responsáveis e dependentes | Responsável legal, dependentes, contato de emergência, acompanhantes e autorizações por vínculo | Vínculos determinam quem pode visualizar, consentir e retirar documentos |
| **S012** | Pacientes: Deduplicação e identidade única | Busca fonética, candidatos a duplicidade e fluxo autorizado de fusão com trilha | Duplicidade provável é sinalizada antes da criação e fusão é reversível por evidência |
| **S013** | Pacientes: Alertas e consentimentos | Alergias e alertas no cabeçalho; consentimento por finalidade, versão, canal e validade | Consentimento vencido ou ausente bloqueia apenas o uso correspondente |
| **S014** | Pacientes: Documentos e pré-atendimento | Anexos, formulários versionados, acessibilidade e preferências de comunicação | Paciente envia formulário e equipe valida sem sobrescrever versão anterior |
| **S015** | Pacientes: Linha do tempo e direitos LGPD | Linha do tempo integrada, exportação autorizada, bloqueio de marketing e solicitações do titular | Exportação respeita perfil e gera registro de finalidade e responsável |
| **S016** | Agenda: Calendário e disponibilidade | Agenda diária, semanal e mensal por profissional, unidade e recurso | Disponibilidade publicada respeita escala, bloqueio, feriado e duração |
| **S017** | Agenda: Agendamento e conflitos | Consulta, retorno, sessão e procedimento com validação de profissional, sala e equipamento | Conflito simultâneo é impedido e exceção autorizada fica auditada |
| **S018** | Agenda: Recorrência, pacotes e sequências | Agendamentos recorrentes e séries de sessões com alteração individual ou em lote | Editar uma ocorrência não corrompe as demais e mantém comunicação coerente |
| **S019** | Agenda: Autoagendamento e regras | Agenda online com disponibilidade, elegibilidade, instruções e regras de antecedência | Paciente agenda somente opções válidas e recebe instruções versionadas |
| **S020** | Agenda: Confirmação, espera e reocupação | Confirmação por link, cancelamento, reagendamento, lista de espera e sugestão de encaixe | Vaga cancelada pode ser oferecida sem duplicar reserva ou mensagem |
| **S021** | Agenda: Check-in, fila e indicadores | Check-in, espera, chamada, início, finalização, check-out, no-show, atraso e ocupação | Cada mudança de estado tem horário, ator e indicador verificável |
| **S022** | PEP: Atendimento e estrutura clínica | Encounter clínico vinculado ao paciente, profissional, unidade, agenda e motivo | Atendimento só abre para contexto autorizado e não cria prontuário paralelo |
| **S023** | PEP: Modelos, SOAP e campos | Modelos por especialidade, SOAP e campos configuráveis com obrigatoriedade | Modelo versionado gera registro consistente sem alterar históricos |
| **S024** | PEP: Sinais, escalas e exame físico | Sinais vitais, exame físico, escalas e questionários clínicos | Valores inválidos são sinalizados e evolução permanece cronológica |
| **S025** | PEP: Problemas, alergias e terminologias | Alergias, medicamentos, antecedentes, diagnósticos e CID-10 versionado | Itens ativos aparecem no contexto correto e mudanças são rastreáveis |
| **S026** | PEP: Exames, imagens e anexos | Anexação, classificação, visualização e vínculo de exames, laudos, fotos e documentos | Arquivo mantém integridade, metadados, permissão e vínculo com atendimento |
| **S027** | PEP: Versionamento, adendo e auditoria | Bloqueio de sobrescrita silenciosa, retificação por adendo e auditoria de leitura/exportação | Registro assinado não é alterado; adendo preserva autor, data e motivo |
| **S028** | PEP: Autorização clínica contextual | Acesso por papel, unidade, equipe e relação assistencial com justificativa de exceção | Usuário sem relação assistencial não acessa conteúdo clínico protegido |
| **S029** | PEP: Assinatura e exportação | Assinatura aplicável, carimbo de tempo, impressão e exportação legível e verificável | Documento exportado permite validar autoria e integridade |
| **S030** | PEP: Plano de cuidado e procedimento | Protocolos, metas, tarefas, encaminhamento e vínculo com lote e evento financeiro | Conclusão clínica propaga contexto sem duplicar o registro principal |
| **S031** | Documentos: Modelos documentais | Receitas, atestados, declarações, pedidos, laudos e relatórios com campos obrigatórios | Documento inválido não é emitido e modelo possui versão e responsável |
| **S032** | Documentos: Catálogo e prescrição | Catálogo de medicamentos e apresentações, favoritos e modelos pessoais/institucionais | Prescrição identifica apresentação, posologia e orientações sem texto ambíguo |
| **S033** | Documentos: Assinatura e autenticidade | Assinatura digital aplicável, QR Code/URL de validação e separação de aceite contratual | Validador confirma autenticidade sem expor dados além do necessário |
| **S034** | Documentos: Entrega, revogação e exportação | Envio por canal autorizado, cancelamento, nova emissão e exportação verificável | Revogação é visível e nova emissão não apaga documento anterior |

### R2 — Operação Segura (`S035`–`S047`)
| Sprint | Módulo / Objetivo | Entregável Demonstrável | Critério de Aceite |
|---|---|---|---|
| **S035** | Salas: Modelo de sala e sub-recursos | Tipos de sala, capacidade, localização, restrições, poltronas, macas e posições | Recurso é reservável e suas restrições são validadas pela agenda |
| **S036** | Salas: Máquina de estados da sala | Estados livre, reservada, preparada, ocupada, higienização e bloqueada | Transições inválidas são impedidas e toda mudança é auditada |
| **S037** | Salas: Compatibilidade e alocação | Validação entre procedimento, sala, equipe, equipamento e prioridade | Sistema recusa combinação incompatível e explica a regra aplicada |
| **S038** | Salas: Fluxo físico e tempos | Espera, triagem, sala, recuperação e alta com entrada, pausa, término e liberação | Painel reflete em tempo real o estado e o tempo de cada etapa |
| **S039** | Salas: Checklists, bloqueios e emergência | Preparo, higienização, liberação, pendências críticas, bloqueio e intercorrência | Sala não é liberada com pendência crítica não resolvida |
| **S040** | Salas: Comando operacional e indicadores | Painel de ocupação, ociosidade, giro, produtividade, custo e auditoria do recurso | Indicadores são derivados dos eventos reais e reconciliáveis |
| **S041** | Procedimentos: Protocolo e prescrição executável | Protocolo, dose, via, diluição, velocidade, critérios e prescrição vigente | Procedimento não inicia com prescrição inválida ou protocolo incompatível |
| **S042** | Procedimentos: Identificação e barreiras iniciais | Dois identificadores, alergias, contraindicações e alertas antes do preparo | Barreira crítica bloqueia avanço e registra responsável pela resolução |
| **S043** | Procedimentos: Preparo e administração | Registro de preparo, responsável, horário, estabilidade, administração e motivo de desvio | Cada administração mantém paciente, item, lote, profissional e horário |
| **S044** | Procedimentos: Dupla checagem e monitoramento | Dupla checagem por risco, sinais vitais, intervalos, pausa, velocidade e término | Etapas obrigatórias não podem ser puladas sem regra e justificativa autorizada |
| **S045** | Procedimentos: Lote, consumo e recall | Reserva, baixa, devolução, sobra, descarte e localização de pacientes afetados por lote | Recall localiza todos os pacientes e procedimentos relacionados |
| **S046** | Procedimentos: Intercorrência e reconciliação | Reação adversa, emergência e reconciliação entre reservado, preparado, administrado e baixado | Divergência gera pendência e não desaparece sem resolução auditada |
| **S047** | Procedimentos: Ciclo fechado do procedimento | Trilha da prescrição ao resultado clínico, estoque, financeiro e prontuário | Demo ponta a ponta produz efeitos idempotentes e evidências consistentes |

### R3 — MVP Comercial (`S048`–`S060`)
| Sprint | Módulo / Objetivo | Entregável Demonstrável | Critério de Aceite |
|---|---|---|---|
| **S048** | Estoque: Catálogo, lote e validade | Itens, apresentações, fabricantes, unidades, conversões, lotes, validade e localização | Saldo é rastreado por lote e localização sem permitir estoque negativo indevido |
| **S049** | Estoque: Movimentações e ajustes | Entradas, saídas, perdas, descartes e ajustes com justificativa e auditoria | Movimento altera saldo de forma transacional e possui origem verificável |
| **S050** | Estoque: Multiunidade e transferências | Estoque por unidade, transferência, recebimento e divergência entre origem e destino | Transferência preserva cadeia de custódia e concilia quantidades |
| **S051** | Estoque: Política e reserva | Mínimo, máximo, reposição, alertas de validade/ruptura e reserva para agenda | Reserva evita uso concorrente e é liberada por cancelamento |
| **S052** | Estoque: Kits, consumo e custo | Kits/fichas técnicas, baixa automática, lote aplicado, custo médio e custo real | Procedimento concluído baixa itens e calcula custo reconciliável |
| **S053** | Estoque: Inventário, compras e cadeia fria | Inventário, fornecedores, cotação, pedido, recebimento e temperatura aplicável | Inventário gera ajustes aprovados e cadeia fria gera alerta de desvio |
| **S054** | Financeiro: Contas, caixas e categorias | Contas a pagar/receber, caixas, bancos, categorias e centros de custo | Lançamento fecha em período e unidade corretos com segregação de acesso |
| **S055** | Financeiro: Lançamento por evento assistencial | Geração de receita a partir de agenda, procedimento e consumo realizado | Evento repetido não duplica cobrança e estorno mantém trilha |
| **S056** | Financeiro: Orçamentos, contratos e pacotes | Orçamentos, planos, contratos, tabelas, descontos, pacotes e créditos | Aceite e versão comercial usados na cobrança ficam preservados |
| **S057** | Financeiro: Recebimento e inadimplência | Recebimentos, parcelamento interno, baixa, inadimplência e régua de cobrança | Saldo do paciente e contas a receber permanecem conciliados |
| **S058** | Financeiro: Repasses e aprovações | Regras de repasse por profissional/procedimento, memória de cálculo e aprovação | Recalcular não altera período fechado e divergência é explicável |
| **S059** | Financeiro: Fluxo de caixa, DRE e margem | Fluxo realizado/projetado, DRE gerencial, custo e margem por serviço e unidade | Indicador reconcilia com lançamentos e filtros respeitam unidade |
| **S060** | Financeiro: Pagamentos, fiscal e conciliação | Conectores para Pix/cartão/boleto, NFS-e, conciliação e exportação contábil | Conector opera com idempotência, retorno de falha e reconciliação assistida |

### R4 — Experiência e Escala (`S061`–`S093`)
| Sprint | Módulo / Objetivo | Entregável Demonstrável | Critério de Aceite |
|---|---|---|---|
| **S061** | CRM: Leads, origem e consentimento | Captação via formulário/API/importação, origem, campanha, interesse e consentimento | Lead registra fonte e finalidade sem expor dado clínico indevido |
| **S062** | CRM: Funis, oportunidades e propostas | Múltiplos funis, etapas, oportunidade, valor, probabilidade, orçamento e aceite | Mudança de etapa segue regra e histórico não é perdido |
| **S063** | CRM: Tarefas e comunicação governada | Tarefas, mensagens, ligações, templates, frequência, supressão e descadastro | Canal respeita consentimento e limite de contato configurado |
| **S064** | CRM: Conversão e segmentação | Conversão lead-paciente, motivo de perda, reativação e segmentação autorizada | Origem é preservada e segmento não utiliza atributo proibido |
| **S065** | CRM: Omnichannel, tickets e métricas | Caixa de entrada, transferência humana, tickets/SLA, NPS/CSAT e integrações externas | Contato mantém contexto, responsável, prazo e indicador de resolução |
| **S066** | Integrações: API, OAuth e contrato versionado | API REST documentada, autenticação OAuth aplicável, escopos e versionamento | Contrato publicado possui testes, limite e política de compatibilidade |
| **S067** | Integrações: Webhooks, outbox e idempotência | Webhooks assinados, outbox, retentativa e reprocessamento seguro | Falha externa não perde evento e repetição não duplica efeito |
| **S068** | Integrações: Framework de conectores | Adaptadores desacoplados, limites, filas, dead-letter e observabilidade | Conector simulado falha, retenta, alerta e recupera sem intervenção no núcleo |
| **S069** | Integrações: FHIR R4 inicial | Patient, Practitioner, Encounter, Observation e DocumentReference com mapeamento versionado | Recursos passam validação de perfil definido e reconciliação de identidade |
| **S070** | Integrações / Portal: Identidade e cadastro | Acesso do paciente/dependente, atualização de cadastro e preferências | Responsável enxerga apenas dependentes e dados autorizados |
| **S071** | Integrações / Portal: Agenda, pagamentos e docs | Autoatendimento para agenda, instruções, pagamentos e documentos | Jornada web é responsiva e mantém os mesmos eventos do núcleo |
| **S072** | Integrações / Portal: Cuidado, msgs e marketplace | Plano de cuidado, tarefas, mensagens seguras, catálogo de conectores e reconciliação | Mensagem possui prazo/equipe e conector exibe estado e falha |
| **S073** | Telemedicina: Sala, autenticação e pré-teste | Sala por atendimento, acesso temporal e teste de câmera, microfone e rede | Link expirado não abre sala e pré-teste orienta falha |
| **S074** | Telemedicina: Atendimento integrado | Vídeo, chat, arquivos, consentimento, prontuário e documentos no mesmo atendimento | Início, fim e participantes ficam registrados e assináveis |
| **S075** | Telemedicina: Contingência e modalidades | Fluxo de falha, gravação autorizada e base para teleinterconsulta/telemonitoramento | Queda de conexão não perde registro e gravação depende de regra e consentimento |
| **S076** | Qualidade: Incidentes e classificação | Incidente, quase falha, evento adverso, gravidade, probabilidade e prioridade | Relato original é preservado e acesso segue governança |
| **S077** | Qualidade: Causa e plano de ação | Análise de causa, ação corretiva/preventiva, responsáveis, prazos e evidências | Ação só encerra após verificação de efetividade |
| **S078** | Qualidade: Protocolos e auditorias | Protocolos/políticas versionados, checklists, auditoria interna e plano de adequação | Unidade demonstra versão vigente e evidência de adesão |
| **S079** | Qualidade: Indicadores e aprendizado | Dashboard, recorrência, reclamações, notificações preparadas e lições aprendidas | Indicador é rastreável até eventos e mudança é comunicada ao público definido |
| **S080** | Ativos: Cadastro e criticidade de ativos | Ativos, fabricante, série, localização, criticidade, documentação e responsável | Ativo possui identidade única e vínculo com sala/unidade |
| **S081** | Ativos: Manutenção e calibração | Planos preventivos, ordem de serviço, calibração, fornecedor e evidência | Ativo vencido é bloqueado quando a regra exigir |
| **S082** | Ativos: Esterilização e rastreabilidade | Ciclo de esterilização, carga, indicadores, liberação e vínculo com procedimento | Material não liberado não pode ser associado ao uso |
| **S083** | Ativos: Cadeia fria e alertas | Temperatura, sensores/conectores, excursão, contingência e histórico | Desvio gera alerta, bloqueio e lista de itens potencialmente afetados |
| **S084** | Equipe: Competências e credenciais | Competências, conselhos, documentos, treinamentos, vigência e escopo | Credencial vencida impede alocação quando obrigatória |
| **S085** | Equipe: Escalas e cobertura | Turnos, disponibilidade, ausências, cobertura, troca e aprovação | Agenda considera escala publicada e conflito de jornada |
| **S086** | Equipe: Dimensionamento e indicadores | Necessidade por procedimento/sala, lacunas de cobertura e carga de trabalho | Painel mostra déficit e excesso por período sem alterar escala automaticamente |
| **S087** | Engajamento: Pesquisas e experiência | NPS/CSAT, pesquisa por evento, tratamento de baixa nota e consentimento | Pesquisa respeita frequência e resposta gera ação quando configurada |
| **S088** | Engajamento: Referência, retorno e reativação | Indicação, referência/contrarreferência, campanhas de retorno e reativação | Jornada preserva origem e não contata paciente suprimido |
| **S089** | Engajamento: Reputação e analytics | Avaliações, solicitações autorizadas, painéis de experiência e ciclo de relacionamento | Métrica separa canal/unidade e permite rastrear amostra e período |
| **S090** | No-Code: Construtor de formulários | Campos, seções, validações, condicionais, permissões e pré-visualização | Formulário publicado mantém versão e dados compatíveis |
| **S091** | No-Code: Regras e workflows | Gatilhos, condições, tarefas, aprovações, prazos e ações permitidas | Workflow de teste segue caminho esperado e impede ação não autorizada |
| **S092** | No-Code: Versionamento e publicação | Rascunho, revisão, aprovação, vigência, comparação e desativação | Mudança publicada não altera execuções em andamento sem regra explícita |
| **S093** | No-Code: Sandbox, rollback e governança | Simulação, logs, limites, rollback e catálogo de componentes aprovados | Automação problemática é suspensa sem comprometer o registro principal |

### R5 — Inteligência e Enterprise (`S094`–`S110`)
| Sprint | Módulo / Objetivo | Entregável Demonstrável | Critério de Aceite |
|---|---|---|---|
| **S094** | IA: Governança e classificação de risco | Registro de casos de uso, finalidade, população, risco, responsável, transparência e desligamento | Uso não aprovado é bloqueado e toda versão possui responsável |
| **S095** | IA: Transcrição e rascunho revisável | Transcrição consentida e rascunho em seções clínicas com revisão explícita | IA não salva, assina ou finaliza conteúdo sem ação humana |
| **S096** | IA: Resumo longitudinal e proveniência | Resumo com links para fontes, versão de modelo/prompt e limites visíveis | Cada afirmação permite voltar ao registro de origem autorizado |
| **S097** | IA: Pendências e extração assistida | Campos ausentes, inconsistências e extração de exames com validação | Dado extraído permanece rascunho até confirmação e registra correção humana |
| **S098** | IA: Previsões operacionais | No-show, demanda e estoque com métricas de qualidade e intervenção humana | Modelo pode ser comparado com baseline e desativado por unidade |
| **S099** | IA: Monitoramento, viés, drift e rollback | Painel de acurácia, omissão, viés, drift, incidente, auditoria e rollback | Mudança de modelo exige aprovação reforçada e rollback testado |
| **S100** | TISS: Operadoras, planos e TUSS | Operadoras, planos, contratos, tabelas e terminologias TUSS por vigência | Atendimento usa tabela vigente e preserva versão faturada |
| **S101** | TISS: Guias, elegibilidade e autorização | Guias aplicáveis, elegibilidade, solicitação, autorização e anexos | Guia incompleta não fecha lote e pendência é explicada |
| **S102** | TISS: XML, lotes e retornos | Geração/importação TISS, lote, protocolo, retorno e pagamento | Arquivo valida contra versão aplicável e retorno reconcilia itens |
| **S103** | TISS: Glosas, recursos e indicadores | Glosa por item, motivo, prazo, recurso, comprovantes e indicadores | Prazo e valor glosado são rastreáveis até guia e evento assistencial |
| **S104** | Diagnóstico: Catálogo e pedidos diagnósticos | Catálogo, preparo, pedido, prioridade, coleta e rastreio de status | Pedido nasce do prontuário e mantém paciente e atendimento corretos |
| **S105** | Diagnóstico: Resultados e laboratório | Recepção estruturada de resultados, laudos, anexos e reconciliação de código | Resultado é validado, vinculado e não cria duplicidade |
| **S106** | Diagnóstico: Imagem, DICOM e PACS | Conector especializado, metadados DICOM, link seguro e status de estudo | Imagem não é replicada indevidamente e acesso fica auditado |
| **S107** | Diagnóstico: Críticos, revisão e comunicação | Valores críticos, confirmação de leitura, comparação e comunicação autorizada | Crítico exige responsável, horário, destinatário e desfecho |
| **S108** | Migração: Mapeamento e importação | Inventário de origem, mapeamento, saneamento, importação incremental e relatório | Amostra reconciliada atende critérios de completude e integridade |
| **S109** | Migração: Validação e virada | Ensaios, reconciliação, freeze, plano de corte, rollback e aceite do cliente | Virada simulada cumpre tempo e permite retorno sem perda |
| **S110** | Migração: Onboarding, suporte e SLA | Trilhas de configuração, treinamento, base de conhecimento, tickets, SLA e escalonamento | Cliente piloto conclui tarefas críticas e suporte mede tempo e resolução |

### R6 — Produção (`S111`–`S115`)
| Sprint | Objetivo | Entregável Demonstrável | Critério de Aceite |
|---|---|---|---|
| **S111** | Performance, resiliência e recuperação | Testes de carga, filas, backup, restauração, RPO/RTO, falhas e capacidade | Cenários críticos passam limites definidos e restauração é demonstrada |
| **S112** | Segurança e correções | Modelagem de ameaça, varredura, pentest independente, correções e evidências | Nenhuma vulnerabilidade crítica/alta permanece sem tratamento aceito |
| **S113** | Dossiê SBIS/TISS/CFM/LGPD | Matriz requisito-evidência, políticas, logs, relatórios e lacunas para auditoria | Cada requisito aplicável possui evidência, responsável e status |
| **S114** | Piloto controlado ponta a ponta | Operação real limitada com métricas, suporte dedicado, incidentes e retrospectiva | Jornada completa funciona e critérios de segurança e negócio são medidos |
| **S115** | Go-live e trem de releases | Plano de produção, rollback, suporte, comunicação, SLOs, governança e roadmap pós-lançamento | Go-live aprovado por produto, clínica, segurança e operação com plano de reversão |

---

## 5. Estratégia de Testes, Pipeline de Migração e Riscos

### 5.1 Pirâmide de Testes e Qualidade
- **Unidade/Domínio:** Repasse, estoque, vigência, permissões e regras clínicas.
- **Integração:** Banco, fila, storage, assinatura, pagamentos, webhooks e conectores.
- **Contrato:** APIs internas/externas, FHIR, TISS e eventos.
- **E2E:** Jornadas críticas por papel (incluindo falhas e compensações).
- **Segurança & Clínica:** SAST/SCA/DAST, tenant isolation, pentest, hazards de sala/medicamento/equipamento.
- **IA:** Evals por especialidade (alucinação, omissão, viés, prompt injection, regressão).
- **Dados de Teste:** Dados sintéticos por padrão (proibido copiar produção informalmente); biblioteca de cenários com homônimos, menores, responsáveis, lotes, estornos, glosas e falhas de integração.

### 5.2 Pipeline de Migração de Dados (8 Passos)
`1. Inventário` (fontes, volumes, formatos) → `2. Mapeamento` (transformação e perda conhecida) → `3. Extração` (hash, contagem, data, origem) → `4. Validação` (erros, duplicidades, reconciliação) → `5. Carga Piloto` (aprovação clínica/adm) → `6. Carga Final` (janela, delta, rollback) → `7. Aceite Formal` → `8. Descarte de Temporários` com evidência.

### 5.3 Riscos Principais e Mitigação
| Risco | Tratamento Recomendado |
|---|---|
| Construir todos os módulos simultaneamente / escopo infinito | Fatiar por jornada de valor, capability map, change control |
| Conformidade deixada para o final | Matriz CFM/SBIS/LGPD desde o discovery e DoD |
| Somente juniores sem liderança técnica / sem QA | Tech Lead sênior recorrente + revisão obrigatória + QA desde S003 |
| Decisão clínica tardia | Conselho clínico definindo critérios antes do desenvolvimento |
| Vazamento entre clínicas (`tenant`) | Filtro obrigatório em aplicação + banco, testes negativos e pentest |
| Integrações instáveis / NFS-e / TISS | Filas, idempotência, DLQ, adaptadores, mocks e motor versionado por vigência |
| IA registrar informação incorreta / nova regulação | Rascunho com fontes, revisão humana, evals e matriz CFM 2.454/2026 |
| Falha de segurança medicamentosa | Hazard analysis, 2 identificadores, dupla checagem, código de barras |

---

## 6. Decisões Abertas do Projeto (`DEC-001` a `DEC-008`)

> **Regra de decisão:** Toda decisão relevante recebe ID, dono, data e racional; dúvida clínica ou regulatória **nunca** é resolvida por suposição técnica.

| ID | Decisão | Dono | Prazo |
|---|---|---|---|
| **DEC-001** | Qual é a primeira especialidade e tipo de clínica piloto? | Patrocinador / PO | Fechamento Sprint 0 |
| **DEC-002** | Qual é a primeira unidade real e quantos usuários participarão do piloto? | Negócio | Sprint 0 |
| **DEC-003** | Qual provedor de autenticação, assinatura e comunicação será priorizado? | Tech Lead + negócio | Sprint 0 / Sprint 1 |
| **DEC-004** | Quais dados legados existem e qual sistema de origem? | Implantação | Sprint 0 |
| **DEC-005** | O MVP comercial inclui pagamento online e emissão fiscal? | Patrocinador | Refinamento financeiro |
| **DEC-006** | Quais documentos e protocolos clínicos serão usados no piloto? | Responsável clínico | Refinamento do PEP |
| **DEC-007** | Qual escopo formal de certificação/conformidade será perseguido? | Jurídico / DPO / Tech Lead | Fim da fundação |
| **DEC-008** | Quais integrações externas são obrigatórias para o primeiro cliente? | PO | Sprint 0 |

---

## 7. Glossário Oficial

| Termo | Definição |
|---|---|
| **Tenant** | Fronteira lógica primária de uma organização cliente. |
| **Unidade** | Local ou operação subordinada ao tenant, com regras e recursos próprios. |
| **Encounter** | Evento assistencial que contextualiza registro clínico, profissionais e tempo. |
| **PEP** | Prontuário Eletrônico do Paciente. |
| **TISS / TUSS** | Padrões e terminologias usados na troca de informações e cobrança de saúde suplementar (ANS). |
| **FHIR (R4)** | Padrão HL7 de interoperabilidade para recursos e APIs de saúde. |
| **RNDS** | Rede Nacional de Dados em Saúde (Ministério da Saúde). |
| **DICOM / PACS** | Padrões e infraestrutura para imagens diagnósticas. |
| **DoR / DoD** | *Definition of Ready* (entrada na sprint) e *Definition of Done* (conclusão do incremento). |
| **Hazard log** | Registro de perigos, causas, barreiras, evidências e risco residual em segurança clínica. |
| **Idempotência** | Propriedade que evita efeitos duplicados ao repetir uma mesma operação. |
