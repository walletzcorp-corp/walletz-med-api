# 03 — Catálogo Completo dos 21 Módulos, 312 Requisitos Funcionais e 18 Histórias de Usuário

> **Fontes consolidadas:** `Walletz_Med_Caderno_Mestre_de_Negocio_e_Refinamento.pdf` (Seções 3 a 24) e `Walletz_Med_Documentacao_Requisitos_e_Telas.pdf` (Seções 6 e 9).

---

## 1. Mapa Consolidado de Capacidades (21 Módulos = 312 Requisitos)

| # | Módulo (Seção no Caderno Mestre) | Prefixo | Total | MVP | F2 | F3 |
|---|---|---|---|---|---|---|
| 01 | Organização, unidades e acesso *(Seção 4)* | `RF-ORG` | 10 | 7 | 2 | 1 |
| 02 | Pacientes e consentimentos *(Seção 5)* | `RF-PAC` | 18 | 13 | 4 | 1 |
| 03 | Agenda e jornada operacional *(Seção 6)* | `RF-AGE` | 17 | 12 | 5 | 0 |
| 04 | Prontuário eletrônico *(Seção 7)* | `RF-PEP` | 24 | 15 | 9 | 0 |
| 05 | Documentos e prescrição *(Seção 8)* | `RF-DOC` | 10 | 9 | 1 | 0 |
| 06 | Telemedicina *(Seção 9)* | `RF-TEL` | 9 | 0 | 7 | 2 |
| 07 | Estoque, compras e rastreabilidade *(Seção 10)* | `RF-EST` | 17 | 12 | 4 | 1 |
| 08 | Financeiro, fiscal e repasses *(Seção 11)* | `RF-FIN` | 20 | 10 | 10 | 0 |
| 09 | Convênios, TISS e glosas *(Seção 12)* | `RF-TIS` | 10 | 0 | 0 | 10 |
| 10 | CRM e comunicação *(Seção 13)* | `RF-CRM` | 19 | 10 | 8 | 1 |
| 11 | Inteligência artificial *(Seção 14)* | `RF-IA` | 20 | 3 | 17 | 0 |
| 12 | Integrações e portal do paciente *(Seção 15)* | `RF-INT` | 20 | 6 | 9 | 5 |
| 13 | Salas, poltronas, equipamentos e fluxo físico *(Seção 16)* | `RF-SAL` | 20 | 15 | 4 | 1 |
| 14 | Procedimentos e segurança medicamentosa *(Seção 17)* | `RF-MED` | 18 | 15 | 2 | 1 |
| 15 | Qualidade e segurança do paciente *(Seção 18)* | `RF-QUA` | 13 | 0 | 11 | 2 |
| 16 | Ativos, manutenção, esterilização e cadeia fria *(Seção 19)* | `RF-ATI` | 13 | 4 | 7 | 2 |
| 17 | Equipe, escalas e credenciais *(Seção 20)* | `RF-EQP` | 10 | 1 | 9 | 0 |
| 18 | Engajamento, referência e reputação *(Seção 21)* | `RF-ENG` | 12 | 0 | 10 | 2 |
| 19 | Laboratório e diagnóstico por imagem *(Seção 22)* | `RF-DIA` | 12 | 0 | 2 | 10 |
| 20 | Studio no-code e automação *(Seção 23)* | `RF-NCD` | 10 | 0 | 10 | 0 |
| 21 | Migração, onboarding e suporte *(Seção 24)* | `RF-MIG` | 10 | 8 | 2 | 0 |
| **Total** | **21 Módulos** | — | **312** | **140** | **133** | **39** |

> **Critério de Prioridade:** `MVP` = núcleo operacional e de confiança; `F2` = expansão competitiva, automação e escala; `F3` = capacidades enterprise, especializadas ou dependentes de homologação externa. A fase não elimina requisitos de segurança e arquitetura desde o início.

---

## 2. Especificação Completa dos 21 Módulos

### Módulo 01 — Organização, unidades e acesso (`10 RFs`: 7 MVP, 2 F2, 1 F3)
> *Ver detalhamento executável completo em [04-modulo-01-especificacao-completa.md](./04-modulo-01-especificacao-completa.md).*
- **Objetivo:** Estabelecer a estrutura multiempresa e multiunidade que separa dados, configurações, profissionais, recursos e responsabilidades.
- **Atores:** Administrador da organização, Gestor de unidade, Responsável técnico, Profissional, Auditoria e suporte autorizado.
- **Objetos:** Organização/tenant, Unidade, Usuário, Papel e permissão, Profissional, Serviço, Recurso agendável.
- **Fluxo principal:** Criar tenant e organização → Cadastrar unidades e configurações regionais → Cadastrar usuários e profissionais → Aplicar papéis, vínculos e vigências → Publicar serviços e recursos.
- **Regras locais:** Toda consulta e gravação carrega tenant; vínculo e permissão respeitam unidade e vigência; bloqueio encerra novas sessões e preserva histórico; preço/configuração publicados possuem versão e vigência; ações críticas exigem auditoria.
- **Exceções:** CNPJ/documento duplicado; profissional sem credencial ou vínculo vigente; tentativa de acesso a unidade não autorizada.
- **Indicadores:** Tempo de configuração de nova unidade, usuários ativos por papel, falhas de autorização, tempo de onboarding administrativo.
- **Dependências:** Identidade e autenticação, Auditoria, Catálogo de serviços, Agenda, Financeiro.
- **Decisões de refinamento:** Compartilhamento de cadastros entre unidades; herança da matriz; papéis padrão no MVP.

| ID | Requisito | Fase |
|---|---|---|
| `RF-ORG-001` | Cadastrar organização, CNPJ, dados fiscais, marca e configurações regionais. | MVP |
| `RF-ORG-002` | Operar múltiplas unidades com agendas, estoques, caixas e regras próprias. | MVP |
| `RF-ORG-003` | Vincular profissionais a uma ou várias unidades, com vigência. | MVP |
| `RF-ORG-004` | Cadastrar salas, poltronas, equipamentos e demais recursos agendáveis. | MVP |
| `RF-ORG-005` | Configurar especialidades, serviços, procedimentos, duração e preços. | MVP |
| `RF-ORG-006` | Administrar perfis e permissões por função, unidade e contexto. | MVP |
| `RF-ORG-007` | Permitir SSO/SAML/OIDC e MFA para clientes enterprise. | F2 |
| `RF-ORG-008` | Manter histórico de ativação, bloqueio e alteração de usuários. | MVP |
| `RF-ORG-009` | Oferecer configuração white label de domínio, cores e logotipo. | F2 |
| `RF-ORG-010` | Suportar português, espanhol, fuso horário e moeda por operação. | F3 |

---

### Módulo 02 — Pacientes e consentimentos (`18 RFs`: 13 MVP, 4 F2, 1 F3)
- **Objetivo:** Manter identidade única do paciente e controlar vínculos, documentos, alertas, preferências e consentimentos ao longo da jornada.
- **Atores:** Paciente, Responsável legal, Recepção, Profissional assistencial, DPO/privacidade.
- **Objetos:** Paciente, Responsável/dependente, Documento, Consentimento, Preferência, Alerta clínico, Solicitação do titular.
- **Fluxo principal:** Pesquisar identidade existente → Cadastrar ou atualizar dados → Vincular responsáveis e dependentes → Capturar consentimentos e preferências → Disponibilizar linha do tempo e direitos do titular.
- **Regras locais:** CPF, CNS, telefone e nome/data apoiam deduplicação, sem fusão automática em conflito; consentimento é versionado por finalidade, canal e validade; bloqueio de marketing não bloqueia comunicação assistencial; alerta clínico relevante aparece no contexto assistencial autorizado; exportação exige perfil, finalidade e auditoria.
- **Exceções:** Homônimos ou documentos divergentes; menor sem responsável válido; consentimento ausente, revogado ou vencido.
- **Indicadores:** Taxa de duplicidade, cadastros completos, consentimentos válidos, prazo de solicitações LGPD.
- **Dependências:** Organização e acesso, Prontuário, Portal, CRM, Documentos.
- **Decisões de refinamento:** Campos obrigatórios por jornada; documentos com autoatualização; política de fusão e desfusão.

| ID | Requisito | Fase |
|---|---|---|
| `RF-PAC-001` | Cadastrar paciente, nome social, documentos, contatos e endereço. | MVP |
| `RF-PAC-002` | Registrar responsável legal, parentesco e contato de emergência. | MVP |
| `RF-PAC-003` | Cadastrar CPF, CNS, convênios, planos e carteirinhas. | MVP |
| `RF-PAC-004` | Identificar possíveis duplicidades antes de criar novo cadastro. | MVP |
| `RF-PAC-005` | Fundir duplicidades mediante permissão e trilha de auditoria. | F2 |
| `RF-PAC-006` | Registrar alergias, alertas e condições relevantes no cabeçalho clínico. | MVP |
| `RF-PAC-007` | Anexar documentos e classificá-los por tipo e data. | MVP |
| `RF-PAC-008` | Gerenciar consentimentos por finalidade, versão, canal e validade. | MVP |
| `RF-PAC-009` | Disponibilizar linha do tempo clínica, financeira e de comunicação. | MVP |
| `RF-PAC-010` | Exportar dados e documentos conforme perfil e base legal aplicável. | MVP |
| `RF-PAC-011` | Permitir bloqueio de marketing sem bloquear comunicação assistencial. | MVP |
| `RF-PAC-012` | Registrar solicitações de titular e respectivos prazos/status. | F2 |
| `RF-PAC-013` | Gerenciar dependentes, responsáveis, acompanhantes e autorizações por vínculo. | MVP |
| `RF-PAC-014` | Permitir formulários pré-atendimento com validação e versionamento. | MVP |
| `RF-PAC-015` | Registrar preferências de acessibilidade, comunicação e acolhimento. | MVP |
| `RF-PAC-016` | Manter plano de cuidado compartilhável com metas, tarefas e responsáveis. | F2 |
| `RF-PAC-017` | Registrar dispositivo, medição e relato informado pelo paciente. | F3 |
| `RF-PAC-018` | Controlar procurações e autorizações temporárias de acesso/retirada. | F2 |

---

### Módulo 03 — Agenda e jornada operacional (`17 RFs`: 12 MVP, 5 F2, 0 F3)
- **Objetivo:** Orquestrar disponibilidade, reservas, comunicação, chegada e deslocamento do paciente sem conflito entre profissional, sala, poltrona ou equipamento.
- **Atores:** Recepção, Paciente, Profissional, Coordenador de operação, Financeiro.
- **Objetos:** Agenda, Disponibilidade, Agendamento, Recurso, Fila, Check-in, Lista de espera.
- **Fluxo principal:** Publicar disponibilidade → Selecionar serviço e recursos compatíveis → Validar conflito e reservar → Confirmar ou reagendar → Executar check-in, fila, atendimento e check-out.
- **Regras locais:** Reserva deve ser transacional para evitar dupla ocupação; conflitos consideram profissional, sala, posição e equipamento; mudança em série preserva ocorrências não alteradas; prioridade legal configurável e auditável; reprogramação em massa dispara comunicação idempotente.
- **Exceções:** Recurso indisponível após reserva; paciente atrasado/no-show; cancelamento com pagamento ou pacote consumido.
- **Indicadores:** Ocupação, no-show, tempo de espera, atraso médio, reocupação de cancelamentos.
- **Dependências:** Organização, Pacientes, Salas, Equipe, Comunicação, Pagamento.
- **Decisões de refinamento:** Janela de confirmação/cancelamento; regras de encaixe/prioridade; momento da reserva de insumo e cobrança de sinal.

| ID | Requisito | Fase |
|---|---|---|
| `RF-AGE-001` | Exibir agendas diária, semanal e mensal por profissional e unidade. | MVP |
| `RF-AGE-002` | Agendar consulta, retorno, sessão, procedimento ou teleconsulta. | MVP |
| `RF-AGE-003` | Verificar conflito de profissional, sala, poltrona e equipamento. | MVP |
| `RF-AGE-004` | Configurar recorrência, pacotes e sequências de sessões. | MVP |
| `RF-AGE-005` | Disponibilizar agendamento online com regras de disponibilidade. | MVP |
| `RF-AGE-006` | Executar confirmação automática por WhatsApp, SMS e e-mail. | MVP |
| `RF-AGE-007` | Permitir confirmação, cancelamento e reagendamento por link seguro. | MVP |
| `RF-AGE-008` | Gerenciar lista de espera e sugerir ocupação de cancelamentos. | MVP |
| `RF-AGE-009` | Registrar check-in, espera, início, finalização e check-out. | MVP |
| `RF-AGE-010` | Cobrar sinal ou pagamento integral durante o agendamento. | F2 |
| `RF-AGE-011` | Sincronizar agendas autorizadas com Google e Microsoft. | F2 |
| `RF-AGE-012` | Exibir taxa de ocupação, atraso, espera e no-show. | MVP |
| `RF-AGE-013` | Prever risco de falta e recomendar ações sem discriminação indevida. | F2 |
| `RF-AGE-014` | Otimizar encaixes considerando duração, prioridade, recurso e deslocamento. | F2 |
| `RF-AGE-015` | Gerenciar fila presencial, senhas, chamada em painel e prioridade legal. | MVP |
| `RF-AGE-016` | Permitir encaminhamento interno entre triagem, consulta, procedimento e alta. | MVP |
| `RF-AGE-017` | Reprogramar em massa preservando comunicação, recursos e trilha de auditoria. | F2 |

---

### Módulo 04 — Prontuário eletrônico (`24 RFs`: 15 MVP, 9 F2, 0 F3)
- **Objetivo:** Registrar o cuidado longitudinal de forma íntegra, autorizada, assinável e auditável, com visão cronológica e orientada por problemas.
- **Atores:** Médico, Enfermagem, Outros profissionais assistenciais, Paciente autorizado, Auditoria clínica.
- **Objetos:** Prontuário, Atendimento/encounter, Evolução, Problema, Diagnóstico, Sinal/observação, Plano de cuidado, Adendo.
- **Fluxo principal:** Abrir atendimento no contexto correto → Selecionar modelo clínico → Registrar dados e problemas → Validar e assinar → Compartilhar/exportar conforme autorização e registrar adendos.
- **Regras locais:** Registro assinado não é apagado nem sobrescrito; correção ocorre por adendo vinculado com autor, data e motivo; acesso depende de papel, unidade e relação assistencial; cópia de conteúdo deve indicar origem; toda leitura, impressão, exportação e assinatura relevante é auditável.
- **Exceções:** Atendimento aberto para paciente errado; profissional sem relação assistencial; falha de assinatura ou certificado.
- **Indicadores:** Tempo de documentação, registros incompletos, adendos por atendimento, alertas reconhecidos.
- **Dependências:** Pacientes, Agenda, Identidade, Documentos, Procedimentos, Interoperabilidade.
- **Decisões de refinamento:** Modelos por especialidade no MVP; política de fechamento e adendo; terminologias e escalas licenciadas.

| ID | Requisito | Fase |
|---|---|---|
| `RF-PEP-001` | Manter prontuário longitudinal vinculado unicamente ao paciente. | MVP |
| `RF-PEP-002` | Criar modelos de anamnese e evolução por especialidade. | MVP |
| `RF-PEP-003` | Registrar estrutura SOAP e campos clínicos configuráveis. | MVP |
| `RF-PEP-004` | Registrar sinais vitais, exame físico, escalas e questionários. | MVP |
| `RF-PEP-005` | Registrar alergias, medicamentos, antecedentes e diagnósticos. | MVP |
| `RF-PEP-006` | Manter CID-10 e preparar atualização/versionamento terminológico. | MVP |
| `RF-PEP-007` | Anexar exames, imagens, laudos e documentos ao atendimento. | MVP |
| `RF-PEP-008` | Criar gráficos de evolução de sinais, medidas e biomarcadores. | F2 |
| `RF-PEP-009` | Assinar registros com certificado aplicável e carimbo de tempo. | MVP |
| `RF-PEP-010` | Impedir sobrescrita silenciosa de conteúdo assinado. | MVP |
| `RF-PEP-011` | Permitir retificação exclusivamente por adendo rastreável. | MVP |
| `RF-PEP-012` | Auditar inclusão, leitura, impressão, exportação e assinatura. | MVP |
| `RF-PEP-013` | Restringir acesso por papel, unidade, equipe e relação assistencial. | MVP |
| `RF-PEP-014` | Exportar prontuário legível e documentos assinados. | MVP |
| `RF-PEP-015` | Disponibilizar alertas clínicos com severidade e justificativa. | F2 |
| `RF-PEP-016` | Registrar protocolos e plano terapêutico com metas e revisões. | F2 |
| `RF-PEP-017` | Vincular procedimento a lote, profissional, local e evento financeiro. | MVP |
| `RF-PEP-018` | Executar reconciliação de medicamentos, alergias e problemas ativos. | F2 |
| `RF-PEP-019` | Manter CarePlan, CareTeam, metas e tarefas clínicas longitudinalmente. | F2 |
| `RF-PEP-020` | Configurar protocolos por especialidade com critérios de inclusão e exclusão. | F2 |
| `RF-PEP-021` | Registrar referência, contrarreferência e resposta do profissional destinatário. | F2 |
| `RF-PEP-022` | Aplicar controle de cópia/cola e indicar proveniência de conteúdo reutilizado. | MVP |
| `RF-PEP-023` | Disponibilizar visão cronológica e visão orientada por problemas. | F2 |
| `RF-PEP-024` | Suportar fotos clínicas com consentimento, metadados e comparação autorizada. | F2 |

---

### Módulo 05 — Documentos e prescrição (`10 RFs`: 9 MVP, 1 F2, 0 F3)
- **Objetivo:** Produzir documentos clínicos e prescrições autênticos, verificáveis, versionados e entregues por canal autorizado.
- **Atores:** Profissional prescritor, Paciente, Recepção, Farmácia/validador, Auditoria.
- **Objetos:** Modelo documental, Receita, Atestado, Pedido, Laudo, Assinatura, Validador.
- **Fluxo principal:** Selecionar tipo e modelo → Preencher campos obrigatórios → Validar conteúdo e competência → Assinar e gerar autenticidade → Entregar, revogar ou reemitir.
- **Regras locais:** Campos obrigatórios variam por tipo documental; aceite contratual não substitui assinatura clínica; documento revogado permanece auditável e marcado como inválido; nova emissão não apaga versão anterior; validação pública expõe apenas dados mínimos.
- **Exceções:** Assinatura indisponível; documento revogado apresentado; canal de entrega sem consentimento.
- **Indicadores:** Tempo de emissão, falhas de assinatura, documentos validados, reemitidos/revogados.
- **Dependências:** Prontuário, Identidade, Catálogo de medicamentos, Comunicação.
- **Decisões de refinamento:** Documentos e assinaturas no MVP; provedor de assinatura; período e forma de validação externa.

| ID | Requisito | Fase |
|---|---|---|
| `RF-DOC-001` | Gerar receitas, atestados, declarações, pedidos, laudos e relatórios. | MVP |
| `RF-DOC-002` | Aplicar campos obrigatórios conforme tipo documental. | MVP |
| `RF-DOC-003` | Assinar digitalmente no padrão definido para o caso de uso. | MVP |
| `RF-DOC-004` | Gerar QR Code ou URL para validação de autenticidade. | MVP |
| `RF-DOC-005` | Enviar documento ao paciente por canal autorizado. | MVP |
| `RF-DOC-006` | Manter catálogo versionado de medicamentos e apresentações. | MVP |
| `RF-DOC-007` | Salvar modelos pessoais e institucionais com controle de acesso. | MVP |
| `RF-DOC-008` | Registrar revogação, cancelamento e nova emissão. | F2 |
| `RF-DOC-009` | Exportar documento assinado sem perda de verificabilidade. | MVP |
| `RF-DOC-010` | Separar assinatura de documento clínico e aceite contratual. | MVP |

---

### Módulo 06 — Telemedicina (`9 RFs`: 0 MVP, 7 F2, 2 F3)
- **Objetivo:** Permitir atendimento remoto seguro, integrado ao prontuário e com contingência explícita para falhas de conexão.
- **Atores:** Paciente, Profissional, Acompanhante autorizado, Suporte técnico.
- **Objetos:** Sala virtual, Sessão, Participante, Consentimento, Chat, Arquivo, Evento de conexão.
- **Fluxo principal:** Criar sala vinculada ao atendimento → Autenticar e testar dispositivos → Capturar consentimento → Executar atendimento integrado → Finalizar, registrar eventos e aplicar contingência.
- **Regras locais:** Sala possui janela de acesso e participantes autorizados; gravação desativada por padrão; consentimento e versão ficam vinculados ao prontuário; falha de fornecedor gera estado explícito e alternativa segura; sessão não substitui o registro clínico assinado.
- **Exceções:** Conectividade insuficiente; participante não autorizado; queda durante etapa clínica crítica.
- **Indicadores:** Sessões concluídas, falhas de conexão, tempo para entrar, uso da contingência.
- **Dependências:** Agenda, Prontuário, Consentimentos, Documentos, Fornecedor de vídeo.
- **Decisões de refinamento:** Provedor e política de gravação; contingência clínica e de suporte; modalidades remotas habilitadas.

| ID | Requisito | Fase |
|---|---|---|
| `RF-TEL-001` | Criar sala de vídeo por atendimento, sem instalação pelo paciente. | F2 |
| `RF-TEL-002` | Autenticar participantes e limitar acesso ao período autorizado. | F2 |
| `RF-TEL-003` | Realizar teste prévio de câmera, microfone e conectividade. | F2 |
| `RF-TEL-004` | Capturar consentimento e registrar sua versão no prontuário. | F2 |
| `RF-TEL-005` | Integrar vídeo, chat, arquivos, prontuário e documentos. | F2 |
| `RF-TEL-006` | Registrar início, fim, participantes e eventos relevantes. | F2 |
| `RF-TEL-007` | Permitir gravação somente quando configurada e autorizada. | F3 |
| `RF-TEL-008` | Oferecer fluxo de contingência para falha de conexão. | F2 |
| `RF-TEL-009` | Suportar teleconsulta, teleinterconsulta e telemonitoramento. | F3 |

---

### Módulo 07 — Estoque, compras e rastreabilidade (`17 RFs`: 12 MVP, 4 F2, 1 F3)
- **Objetivo:** Controlar materiais e medicamentos por unidade, localização, lote e validade, conectando compra, reserva, consumo real e custo.
- **Atores:** Estoquista, Compras, Enfermagem, Farmacêutico/responsável, Gestor financeiro.
- **Objetos:** Item, Lote, Localização, Movimento, Reserva, Kit, Inventário, Pedido de compra.
- **Fluxo principal:** Cadastrar item e conversões → Receber e localizar lotes → Reservar por agenda/procedimento → Baixar, devolver ou descartar consumo real → Inventariar e repor.
- **Regras locais:** Saldo negativo bloqueado por padrão; movimento manual exige perfil e justificativa; lote vencido ou recolhido não pode ser usado; reserva e baixa devem ser idempotentes; custo real usa o item e lote efetivamente consumidos.
- **Exceções:** Divergência de recebimento; substituição de lote reservado; ruptura ou excursão de temperatura.
- **Indicadores:** Ruptura, perda por validade, acurácia do inventário, giro, custo por procedimento.
- **Dependências:** Agenda, Procedimentos, Financeiro, Ativos/cadeia fria.
- **Decisões de refinamento:** Método de custo e FEFO/FIFO; unidades e conversões padrão; momento da reserva de insumos.

| ID | Requisito | Fase |
|---|---|---|
| `RF-EST-001` | Cadastrar item, apresentação, fabricante, unidade e conversões. | MVP |
| `RF-EST-002` | Controlar lotes, validade, localização e fornecedor. | MVP |
| `RF-EST-003` | Registrar entradas, saídas, ajustes, perdas e descartes. | MVP |
| `RF-EST-004` | Exigir justificativa e auditoria em ajustes manuais. | MVP |
| `RF-EST-005` | Gerenciar estoque por unidade e transferências entre unidades. | MVP |
| `RF-EST-006` | Definir estoque mínimo, máximo e ponto de reposição. | MVP |
| `RF-EST-007` | Alertar sobre ruptura, validade e excesso de estoque. | MVP |
| `RF-EST-008` | Reservar insumos para procedimento agendado. | MVP |
| `RF-EST-009` | Criar kits/fichas técnicas com consumo previsto. | MVP |
| `RF-EST-010` | Baixar automaticamente itens pelo procedimento realizado. | MVP |
| `RF-EST-011` | Registrar lote efetivamente aplicado no paciente. | MVP |
| `RF-EST-012` | Calcular custo médio e custo real do procedimento. | MVP |
| `RF-EST-013` | Executar inventário total, rotativo e por localização. | F2 |
| `RF-EST-014` | Gerenciar fornecedores, cotações e pedidos de compra. | F2 |
| `RF-EST-015` | Receber pedido total ou parcialmente com divergências. | F2 |
| `RF-EST-016` | Sugerir compras com base em consumo, agenda e prazo de entrega. | F2 |
| `RF-EST-017` | Registrar temperatura/cadeia fria quando aplicável. | F3 |

---

### Módulo 08 — Financeiro, fiscal e repasses (`20 RFs`: 10 MVP, 10 F2, 0 F3)
- **Objetivo:** Conectar venda, atendimento, recebimento, repasse, conciliação e resultado gerencial com memória de cálculo auditável.
- **Atores:** Caixa, Financeiro, Gestor, Profissional com repasse, Contabilidade.
- **Objetos:** Título, Pagamento, Caixa, Contrato/pacote, Repasse, Conciliação, Nota fiscal, Centro de custo.
- **Fluxo principal:** Criar orçamento/contrato → Gerar lançamento a partir da jornada → Receber ou registrar pendência → Conciliar e aprovar repasse → Apurar caixa, DRE e margem.
- **Regras locais:** Evento clínico cancelado não apaga pagamento liquidado; estorno, crédito e chargeback têm fluxos próprios; regra de repasse versionada e aplicada por competência; desconto, estorno e aprovação respeitam alçada; memória de cálculo permite reconciliação.
- **Exceções:** Pagamento duplicado; conciliação divergente; pacote sem saldo ou contrato vencido.
- **Indicadores:** Inadimplência, conciliação automática, margem por serviço, prazo de repasse, receita por unidade.
- **Dependências:** Agenda, Procedimentos, Estoque, CRM, Pagamentos, Fiscal.
- **Decisões de refinamento:** Meios de pagamento no MVP; regra de competência e repasse; municípios de NFS-e prioritários.

| ID | Requisito | Fase |
|---|---|---|
| `RF-FIN-001` | Gerenciar contas a pagar, receber, caixas, bancos e categorias. | MVP |
| `RF-FIN-002` | Gerar lançamentos a partir de agendamento/procedimento. | MVP |
| `RF-FIN-003` | Receber Pix, cartão, boleto e links de pagamento. | F2 |
| `RF-FIN-004` | Controlar parcelamentos, antecipações, estornos e chargebacks. | F2 |
| `RF-FIN-005` | Executar conciliação automática e conciliação assistida. | F2 |
| `RF-FIN-006` | Emitir NFS-e por conectores municipais homologados. | F2 |
| `RF-FIN-007` | Controlar inadimplência e régua de cobrança. | MVP |
| `RF-FIN-008` | Criar orçamentos, planos, contratos e pacotes. | MVP |
| `RF-FIN-009` | Calcular repasses por profissional, procedimento e regra vigente. | MVP |
| `RF-FIN-010` | Exigir aprovação e registrar memória de cálculo do repasse. | MVP |
| `RF-FIN-011` | Disponibilizar fluxo de caixa realizado e projetado. | MVP |
| `RF-FIN-012` | Produzir DRE gerencial por unidade e centro de custo. | F2 |
| `RF-FIN-013` | Apurar receita, custo e margem por serviço/procedimento. | MVP |
| `RF-FIN-014` | Exportar lançamentos em formato contábil configurável. | F2 |
| `RF-FIN-015` | Segregar permissões de caixa, desconto, estorno e aprovação. | MVP |
| `RF-FIN-016` | Gerenciar assinaturas, mensalidades, memberships e cobrança recorrente. | F2 |
| `RF-FIN-017` | Controlar créditos, vouchers, gift cards e saldo de pacotes. | F2 |
| `RF-FIN-018` | Versionar contratos, tabelas, descontos e alçadas de aprovação. | MVP |
| `RF-FIN-019` | Calcular rentabilidade por sala, profissional, equipamento e canal. | F2 |
| `RF-FIN-020` | Integrar contas a pagar/receber com ERP ou contabilidade autorizada. | F2 |

---

### Módulo 09 — Convênios, TISS e glosas (`10 RFs`: 0 MVP, 0 F2, 10 F3)
- **Objetivo:** Executar o ciclo de faturamento de convênios, da elegibilidade e autorização até lote, retorno, pagamento e recurso de glosa.
- **Atores:** Faturista, Recepção, Auditoria de contas, Operadora, Financeiro.
- **Objetos:** Operadora/plano, Tabela negociada, Autorização, Guia, Lote, XML, Glosa, Recurso.
- **Fluxo principal:** Validar elegibilidade e cobertura → Solicitar/registrar autorização → Gerar guia com regra vigente → Fechar e transmitir lote → Processar retorno, pagamento, glosa e recurso.
- **Regras locais:** TISS/TUSS respeitam versão e vigência do evento e transmissão; lote não fecha com inconsistência crítica; autorização vinculada ao procedimento faturado; glosa preserva item, motivo, prazo e responsável; recurso mantém anexos e protocolo.
- **Exceções:** Operadora indisponível; mudança de versão; procedimento parcialmente autorizado.
- **Indicadores:** Glosa inicial e recuperada, prazo de faturamento, contas pendentes, recebimento por operadora.
- **Dependências:** Pacientes/convênios, Agenda, Prontuário, Documentos, Financeiro.
- **Decisões de refinamento:** Operadoras e versões homologadas; tipos de guia prioritários; tratamento de regras contratuais específicas.

| ID | Requisito | Fase |
|---|---|---|
| `RF-TIS-001` | Cadastrar operadoras, planos, contratos e tabelas negociadas. | F3 |
| `RF-TIS-002` | Manter terminologias TUSS versionadas e por vigência. | F3 |
| `RF-TIS-003` | Criar guias de consulta, SP/SADT, internação e honorários. | F3 |
| `RF-TIS-004` | Controlar solicitações, elegibilidade e autorizações. | F3 |
| `RF-TIS-005` | Validar campos e regras antes do fechamento do lote. | F3 |
| `RF-TIS-006` | Gerar e importar mensagens XML na versão aplicável. | F3 |
| `RF-TIS-007` | Controlar lote, protocolo, envio, retorno e pagamento. | F3 |
| `RF-TIS-008` | Registrar glosa por item, motivo, prazo e responsável. | F3 |
| `RF-TIS-009` | Preparar recurso de glosa e anexar documentos comprobatórios. | F3 |
| `RF-TIS-010` | Exibir indicadores de glosa e prazo por operadora. | F3 |

---

### Módulo 10 — CRM e comunicação (`19 RFs`: 10 MVP, 8 F2, 1 F3)
- **Objetivo:** Transformar leads em pacientes e manter comunicação assistencial e comercial separada, consentida, mensurável e omnichannel.
- **Atores:** SDR/vendas, Recepção, Marketing, Paciente/lead, Gestor de atendimento.
- **Objetos:** Lead, Contato, Oportunidade, Funil, Tarefa, Mensagem, Campanha, Ticket.
- **Fluxo principal:** Captar e identificar origem → Qualificar e criar oportunidade → Executar tarefas e proposta → Converter em paciente sem duplicidade → Reativar, atender e medir.
- **Regras locais:** Dados clínicos não entram em segmentação comercial indevida; finalidades assistencial e comercial são separadas; descadastro e supressão valem por canal e finalidade; conversão preserva origem e histórico; automação limita frequência e permite transferência humana.
- **Exceções:** Lead duplicado de paciente existente; canal sem consentimento; falha de entrega ou reputação baixa.
- **Indicadores:** Conversão, tempo de resposta, CAC/LTV, motivos de perda, resolução no primeiro contato.
- **Dependências:** Pacientes, Agenda, Financeiro, Integrações, Consentimentos.
- **Decisões de refinamento:** Funis e etapas padrão; canais/provedores; dados permitidos na segmentação.

| ID | Requisito | Fase |
|---|---|---|
| `RF-CRM-001` | Captar leads de formulários, WhatsApp, API e importação. | MVP |
| `RF-CRM-002` | Registrar origem, campanha, interesse, consentimento e responsável. | MVP |
| `RF-CRM-003` | Configurar múltiplos funis, etapas e regras de passagem. | MVP |
| `RF-CRM-004` | Criar oportunidade com serviço, valor, probabilidade e previsão. | MVP |
| `RF-CRM-005` | Registrar tarefas, mensagens, ligações e follow-ups. | MVP |
| `RF-CRM-006` | Gerar proposta/orçamento e registrar aceite. | MVP |
| `RF-CRM-007` | Converter lead em paciente preservando a origem. | MVP |
| `RF-CRM-008` | Classificar motivos de perda e automatizar reativação. | F2 |
| `RF-CRM-009` | Segmentar pacientes sem expor dados clínicos indevidos. | MVP |
| `RF-CRM-010` | Gerenciar templates aprovados por canal e finalidade. | MVP |
| `RF-CRM-011` | Medir conversão, ciclo, CAC, LTV e receita por origem. | F2 |
| `RF-CRM-012` | Executar NPS/CSAT e jornada pós-atendimento. | F2 |
| `RF-CRM-013` | Manter caixa de entrada omnichannel com transferência humana. | F2 |
| `RF-CRM-014` | Sincronizar contatos e negócios com CRMs externos autorizados. | F2 |
| `RF-CRM-015` | Gerenciar telefonia, filas, gravação autorizada e vínculo com contato. | F3 |
| `RF-CRM-016` | Abrir tickets de atendimento com SLA, categoria e escalonamento. | F2 |
| `RF-CRM-017` | Executar jornadas automatizadas por evento operacional autorizado. | F2 |
| `RF-CRM-018` | Controlar frequência, supressão, descadastro e reputação de canal. | MVP |
| `RF-CRM-019` | Medir atendimento por canal, tempo de resposta e resolução no primeiro contato. | F2 |

---

### Módulo 11 — Inteligência artificial (`20 RFs`: 3 MVP, 17 F2, 0 F3)
- **Objetivo:** Aplicar IA como assistência supervisionada, explicável, desligável e monitorada, sem delegar decisão clínica ou assinatura à máquina.
- **Atores:** Profissional de saúde, Paciente informado, Gestor clínico, DPO/segurança, Responsável por modelo.
- **Objetos:** Caso de uso, Modelo, Prompt, Rascunho, Fonte, Avaliação/eval, Incidente, Versão.
- **Fluxo principal:** Registrar finalidade e risco → Validar população e evidência → Executar com dados autorizados → Exigir revisão humana → Monitorar qualidade, viés, drift e rollback.
- **Regras locais:** IA não assina, prescreve ou finaliza autonomamente; usuário e paciente são informados quando aplicável; saída mostra origem e versão; uso fora de finalidade/população validada é bloqueado; médico pode editar, rejeitar ou desligar sem penalização.
- **Exceções:** Modelo indisponível; resposta sem fonte ou baixa confiança; mudança de versão sem aprovação.
- **Indicadores:** Taxa de aceitação/edit/rejeição, omissões, drift, incidentes, tempo economizado.
- **Dependências:** Prontuário, Governança de dados, Auditoria, Consentimento, Observabilidade.
- **Decisões de refinamento:** Casos de uso iniciais; métricas e limites de segurança; residência de dados (saída ou não do ambiente do cliente).

| ID | Requisito | Fase |
|---|---|---|
| `RF-IA-001` | Transcrever consulta mediante ciência e configuração aplicável. | F2 |
| `RF-IA-002` | Estruturar rascunho em seções clínicas configuráveis. | F2 |
| `RF-IA-003` | Exigir revisão explícita antes de salvar conteúdo clínico. | F2 |
| `RF-IA-004` | Gerar resumo longitudinal com links para registros de origem. | F2 |
| `RF-IA-005` | Responder perguntas apenas com dados autorizados do paciente. | F2 |
| `RF-IA-006` | Identificar campos ausentes, inconsistências e alertas potenciais. | F2 |
| `RF-IA-007` | Extrair dados de exames e exigir validação antes de persistir. | F2 |
| `RF-IA-008` | Explicar a origem e registrar versão do modelo/prompt. | F2 |
| `RF-IA-009` | Impedir que IA assine, finalize ou prescreva autonomamente. | F2 |
| `RF-IA-010` | Prever no-show, demanda e estoque com monitoramento de qualidade. | F2 |
| `RF-IA-011` | Qualificar leads sem utilizar dado clínico incompatível. | F2 |
| `RF-IA-012` | Permitir desativação por organização, módulo e profissional. | F2 |
| `RF-IA-013` | Classificar cada caso de IA em baixo, médio, alto ou risco inaceitável. | MVP |
| `RF-IA-014` | Informar usuário e paciente quando IA participar da jornada aplicável. | MVP |
| `RF-IA-015` | Permitir ao médico rejeitar, editar ou desligar a IA sem penalização. | MVP |
| `RF-IA-016` | Registrar evidência científica, finalidade, limitações e população validada. | F2 |
| `RF-IA-017` | Monitorar acurácia, omissão, viés, drift e incidentes por versão. | F2 |
| `RF-IA-018` | Produzir relatório de auditoria e monitoramento por aplicação de IA. | F2 |
| `RF-IA-019` | Aplicar aprovação reforçada e rollback para mudança de modelo ou prompt clínico. | F2 |
| `RF-IA-020` | Bloquear uso fora da finalidade, especialidade ou população aprovada. | F2 |

---

### Módulo 12 — Integrações e portal do paciente (`20 RFs`: 6 MVP, 9 F2, 5 F3)
- **Objetivo:** Conectar o Walletz Med ao ecossistema e oferecer autosserviço seguro ao paciente com APIs, webhooks, portal e padrões de interoperabilidade.
- **Atores:** Paciente, Responsável/dependente, Administrador de integração, Parceiro, Suporte.
- **Objetos:** API, Webhook, Conector, Credencial OAuth, Mapeamento, Mensagem/fila, Conta de portal.
- **Fluxo principal:** Autorizar integração → Mapear e versionar dados → Enviar/receber com idempotência → Reconciliar falhas → Expor jornada autorizada no portal.
- **Regras locais:** Webhooks são assinados, idempotentes e reprocessáveis; conectores não recebem dados fora do escopo; fila e dead-letter preservam evidência de falha; consentimento de compartilhamento granular; mapeamento possui versão e reconciliação.
- **Exceções:** Rate limit externo; mensagem duplicada ou fora de ordem; revogação de autorização.
- **Indicadores:** Taxa de sucesso, latência, reprocessamentos, erros de reconciliação, adoção do portal.
- **Dependências:** Todos os domínios, Identidade, Consentimentos, FHIR/RNDS, Observabilidade.
- **Decisões de refinamento:** Conectores prioritários; escopo inicial do portal; modelo canônico e política de versionamento.

| ID | Requisito | Fase |
|---|---|---|
| `RF-INT-001` | Expor API REST versionada e documentada. | MVP |
| `RF-INT-002` | Publicar webhooks assinados, idempotentes e reprocessáveis. | MVP |
| `RF-INT-003` | Autorizar integrações via OAuth 2.0 quando aplicável. | MVP |
| `RF-INT-004` | Manter conectores desacoplados e monitorar limites externos. | MVP |
| `RF-INT-005` | Sincronizar HubSpot e RD Station com mapeamento configurável. | F2 |
| `RF-INT-006` | Integrar Salesforce Health Cloud via recursos FHIR. | F3 |
| `RF-INT-007` | Preparar recursos FHIR R4: Patient, Practitioner, Encounter, Observation e DocumentReference. | F2 |
| `RF-INT-008` | Suportar padrões DICOM/PACS em módulo especializado. | F3 |
| `RF-INT-009` | Manter fila, retentativa exponencial e dead-letter queue. | MVP |
| `RF-INT-010` | Oferecer portal com agendamento, pagamentos e documentos. | F2 |
| `RF-INT-011` | Permitir ao paciente atualizar cadastro e preferências. | F2 |
| `RF-INT-012` | Exibir histórico compartilhável dentro das regras de acesso. | F3 |
| `RF-INT-013` | Oferecer aplicativo/portal responsivo para paciente e dependentes. | F2 |
| `RF-INT-014` | Exibir plano de cuidado, tarefas, orientações e progresso autorizado. | F2 |
| `RF-INT-015` | Receber PROs, sintomas, medidas domiciliares e anexos com triagem. | F3 |
| `RF-INT-016` | Permitir mensagens seguras com prazo, equipe e escalonamento definidos. | F2 |
| `RF-INT-017` | Publicar catálogo/marketplace de conectores com escopos e status. | F2 |
| `RF-INT-018` | Suportar SCIM para provisionamento enterprise e ciclo de identidade. | F3 |
| `RF-INT-019` | Versionar mapeamentos e executar reconciliação de integração. | MVP |
| `RF-INT-020` | Implementar consentimento granular de compartilhamento por integração. | F2 |

---

### Módulo 13 — Salas, poltronas, equipamentos e fluxo físico (`20 RFs`: 15 MVP, 4 F2, 1 F3)
- **Objetivo:** Controlar salas de atendimento, poltronas, macas e equipamentos como recursos operacionais, incluindo preparo, ocupação, higienização, bloqueio e liberação.
- **Atores:** Recepção, Enfermagem, Coordenador de salas, Higienização, Manutenção.
- **Objetos:** Sala, Poltrona/maca, Equipamento, Reserva, Estado, Checklist, Transferência, Bloqueio.
- **Fluxo principal:** Cadastrar capacidade e restrições → Reservar recurso compatível → Preparar e executar checklist → Mover paciente por espera, sala e recuperação → Higienizar, resolver pendências e liberar.
- **Regras locais:** Sala só é liberada após checklist e resolução de pendências críticas; transições de estado seguem máquina configurada (`Livre → Reservada → Preparada → Ocupada → Higienização → Livre` / `Bloqueada`); procedimento valida compatibilidade de sala, equipe e equipamento; transferência preserva localização, responsável e horário; bloqueio impede nova reserva e mostra impacto na agenda.
- **Exceções:** Contaminação ou emergência; equipamento incompatível/indisponível; paciente transferido sem conclusão da etapa anterior.
- **Indicadores:** Ocupação, ociosidade, giro, tempo de higienização, atraso por recurso.
- **Dependências:** Agenda, Procedimentos, Equipe, Ativos, Estoque.
- **Decisões de refinamento:** Estados e transições por tipo de sala; checklists críticos; operação de painel/TV/kiosk.

| ID | Requisito | Fase |
|---|---|---|
| `RF-SAL-001` | Cadastrar tipo, capacidade, localização, recursos e restrições de cada sala. | MVP |
| `RF-SAL-002` | Cadastrar poltronas, macas e posições internas como sub-recursos. | MVP |
| `RF-SAL-003` | Exibir painel em tempo real com estado de cada sala e posição. | MVP |
| `RF-SAL-004` | Controlar estados livre, reservada, preparada, ocupada, higienização e bloqueada. | MVP |
| `RF-SAL-005` | Validar compatibilidade entre procedimento, sala, equipe e equipamento. | MVP |
| `RF-SAL-006` | Alocar automaticamente o melhor recurso conforme regras e prioridade. | F2 |
| `RF-SAL-007` | Transferir paciente entre espera, triagem, sala, recuperação e alta. | MVP |
| `RF-SAL-008` | Registrar tempos reais de entrada, início, pausa, fim, giro e liberação. | MVP |
| `RF-SAL-009` | Executar checklist de preparo, higienização e liberação por tipo de uso. | MVP |
| `RF-SAL-010` | Exigir resolução de pendências críticas antes de liberar a sala. | MVP |
| `RF-SAL-011` | Bloquear sala por manutenção, incidente, contaminação ou indisponibilidade. | MVP |
| `RF-SAL-012` | Integrar chamada por TV, kiosk, aplicativo e dispositivo autorizado. | F2 |
| `RF-SAL-013` | Controlar acompanhante, privacidade, isolamento e acessibilidade. | MVP |
| `RF-SAL-014` | Vincular kit, lote, equipamento e equipe ao uso efetivo da sala. | MVP |
| `RF-SAL-015` | Registrar condições ambientais quando exigidas pelo procedimento. | F2 |
| `RF-SAL-016` | Registrar intercorrência e acionar fluxo de emergência na sala. | MVP |
| `RF-SAL-017` | Medir ocupação, ociosidade, atraso, giro e produtividade por recurso. | MVP |
| `RF-SAL-018` | Calcular receita, custo e margem por sala, posição e hora disponível. | F2 |
| `RF-SAL-019` | Simular capacidade e impacto de agenda antes de publicar alterações. | F3 |
| `RF-SAL-020` | Auditar reserva, entrada, transferência, bloqueio, limpeza e liberação. | MVP |

---

### Módulo 14 — Procedimentos e segurança medicamentosa (`18 RFs`: 15 MVP, 2 F2, 1 F3)
- **Objetivo:** Executar procedimentos e administração de medicamentos com barreiras de segurança, rastreabilidade de lote e reconciliação clínica, operacional, financeira e de estoque.
- **Atores:** Médico prescritor, Enfermagem, Farmácia/estoque, Responsável técnico, Paciente.
- **Objetos:** Prescrição, Protocolo, Dose, Preparo, Administração, Lote, Dupla checagem, Intercorrência.
- **Fluxo principal:** Validar paciente, prescrição e alergias → Separar item/lote e preparar → Executar dupla checagem → Administrar e monitorar → Reconciliar consumo, prontuário, estoque e financeiro.
- **Regras locais:** Usar dois identificadores antes da administração; lote vencido, recolhido ou fora de condição é bloqueado; dupla checagem exige usuários distintos quando configurada; administração registra dose, via, lote, profissional, sala e horário reais; desvio, pausa, omissão e reação adversa exigem motivo e fluxo.
- **Exceções:** Recusa ou omissão; reação adversa; divergência entre reservado, preparado, administrado e baixado.
- **Indicadores:** Adesão às barreiras, divergências de consumo, intercorrências, tempo por etapa, recall localizado.
- **Dependências:** Prontuário, Salas, Estoque, Equipe, Financeiro, Qualidade.
- **Decisões de refinamento:** Protocolos e medicamentos prioritários; regras de dupla checagem; dispositivos de código de barras/QR.

| ID | Requisito | Fase |
|---|---|---|
| `RF-MED-001` | Confirmar paciente com dois identificadores antes da administração. | MVP |
| `RF-MED-002` | Verificar alergias, contraindicações e alertas antes do preparo. | MVP |
| `RF-MED-003` | Validar prescrição, protocolo, dose, via, diluição e velocidade. | MVP |
| `RF-MED-004` | Calcular dose com variáveis clínicas e exigir conferência profissional. | F2 |
| `RF-MED-005` | Executar dupla checagem configurável por risco e medicamento. | MVP |
| `RF-MED-006` | Usar código de barras/QR para paciente, item, lote e administração. | F2 |
| `RF-MED-007` | Registrar preparo, responsável, horário e estabilidade aplicável. | MVP |
| `RF-MED-008` | Registrar administração, recusa, omissão, atraso, pausa e cancelamento. | MVP |
| `RF-MED-009` | Controlar início, velocidade, intervalos e término de infusão. | MVP |
| `RF-MED-010` | Solicitar sinais vitais e avaliações nos intervalos do protocolo. | MVP |
| `RF-MED-011` | Registrar reação adversa e acionar protocolo de intercorrência. | MVP |
| `RF-MED-012` | Controlar devolução, sobra, perda e descarte com justificativa. | MVP |
| `RF-MED-013` | Manter registro eletrônico de administração vinculado ao prontuário. | MVP |
| `RF-MED-014` | Permitir reconciliação entre reservado, preparado, administrado e baixado. | MVP |
| `RF-MED-015` | Localizar pacientes e procedimentos afetados por recall de lote. | MVP |
| `RF-MED-016` | Aplicar controles reforçados a medicamentos sujeitos a controle especial. | F3 |
| `RF-MED-017` | Bloquear lote vencido, recolhido, incompatível ou fora de condição. | MVP |
| `RF-MED-018` | Gerar trilha fechada da prescrição ao resultado clínico e financeiro. | MVP |

---

### Módulo 15 — Qualidade e segurança do paciente (`13 RFs`: 0 MVP, 11 F2, 2 F3)
- **Objetivo:** Gerenciar incidentes, quase falhas, auditorias, políticas e ações corretivas sem perder o relato original ou comprometer a confidencialidade.
- **Atores:** Qualidade, Responsável técnico, Profissional notificador, Gestor de unidade, Comitê de segurança.
- **Objetos:** Incidente, Classificação, Causa, Plano de ação, Evidência, Auditoria, Protocolo/política.
- **Fluxo principal:** Registrar relato original → Classificar e priorizar → Investigar causa → Executar ação corretiva/preventiva → Verificar efetividade e compartilhar lição.
- **Regras locais:** Relato original é preservado; acesso respeita governança e necessidade; ação possui responsável, prazo e evidência; protocolo publicado é versionado e tem vigência; notificação externa não ocorre automaticamente sem validação.
- **Exceções:** Evento grave com comunicação urgente; relato anônimo ou incompleto; ação vencida ou sem efetividade.
- **Indicadores:** Incidentes por severidade, recorrência, tempo de investigação, ações vencidas, efetividade.
- **Dependências:** Prontuário, Procedimentos, Ativos, Equipe, Governança.
- **Decisões de refinamento:** Taxonomia de incidente; quem acessa cada severidade; notificações e prazos aplicáveis ao serviço.

| ID | Requisito | Fase |
|---|---|---|
| `RF-QUA-001` | Registrar incidente, quase falha, evento adverso e condição insegura. | F2 |
| `RF-QUA-002` | Classificar gravidade, probabilidade, evitabilidade e prioridade. | F2 |
| `RF-QUA-003` | Preservar relato original e restringir acesso conforme governança. | F2 |
| `RF-QUA-004` | Conduzir análise de causa e plano de ação corretiva/preventiva. | F2 |
| `RF-QUA-005` | Controlar responsáveis, prazos, evidências e efetividade das ações. | F2 |
| `RF-QUA-006` | Gerenciar protocolos, políticas e checklists com versão e vigência. | F2 |
| `RF-QUA-007` | Executar auditorias internas e planos de adequação por unidade. | F2 |
| `RF-QUA-008` | Monitorar adesão a metas e barreiras de segurança do paciente. | F2 |
| `RF-QUA-009` | Gerenciar controle de infecção aplicável ao perfil da unidade. | F3 |
| `RF-QUA-010` | Preparar notificações obrigatórias sem envio automático indevido. | F3 |
| `RF-QUA-011` | Vincular reclamação, manifestação e desfecho ao fluxo de qualidade. | F2 |
| `RF-QUA-012` | Disponibilizar dashboard de incidentes, tendência, recorrência e ação. | F2 |
| `RF-QUA-013` | Registrar lições aprendidas e comunicar mudanças a públicos definidos. | F2 |

---

### Módulo 16 — Ativos, manutenção, esterilização e cadeia fria (`13 RFs`: 4 MVP, 7 F2, 2 F3)
- **Objetivo:** Assegurar disponibilidade, conformidade e rastreabilidade de equipamentos, manutenção, calibração, esterilização e condições ambientais.
- **Atores:** Engenharia clínica/manutenção, Responsável técnico, Enfermagem, Esterilização, Compras.
- **Objetos:** Ativo, Ordem de serviço, Manutenção, Calibração, Ciclo de esterilização, Sensor, Alarme, Excursão.
- **Fluxo principal:** Cadastrar e localizar ativo → Planejar manutenção/calibração → Bloquear uso vencido → Executar serviço/ciclo e registrar evidência → Liberar e medir disponibilidade/custo.
- **Regras locais:** Ativo vencido ou em manutenção não pode ser reservado; liberação exige evidência e responsável; uso efetivo fica ligado ao procedimento; ciclo de esterilização preserva carga, indicador e operador; excursão de temperatura exige avaliação e contingência.
- **Exceções:** Falha durante procedimento; sensor offline; ciclo reprovado ou calibração vencida.
- **Indicadores:** Disponibilidade, manutenção vencida, tempo de reparo, custo total, excursões.
- **Dependências:** Salas, Agenda, Procedimentos, Estoque/cadeia fria.
- **Decisões de refinamento:** Ativos com rastreabilidade individual; integração com sensores; ciclos de esterilização aplicáveis.

| ID | Requisito | Fase |
|---|---|---|
| `RF-ATI-001` | Cadastrar ativo, fabricante, modelo, série, patrimônio e registro aplicável. | F2 |
| `RF-ATI-002` | Controlar localização, responsável, condição, garantia e fornecedor. | F2 |
| `RF-ATI-003` | Planejar manutenção preventiva, calibração e qualificação. | F2 |
| `RF-ATI-004` | Abrir ordem corretiva com prioridade, SLA, custo e evidências. | F2 |
| `RF-ATI-005` | Bloquear reserva/uso quando manutenção ou calibração estiver vencida. | MVP |
| `RF-ATI-006` | Registrar empréstimo, movimentação e inventário de equipamentos. | F2 |
| `RF-ATI-007` | Vincular equipamento efetivamente utilizado ao procedimento. | MVP |
| `RF-ATI-008` | Controlar ciclo de limpeza, desinfecção ou esterilização aplicável. | F3 |
| `RF-ATI-009` | Rastrear carga/ciclo, indicador, operador, item e paciente quando aplicável. | F3 |
| `RF-ATI-010` | Monitorar temperatura, umidade e alarmes de cadeia fria. | MVP |
| `RF-ATI-011` | Registrar contingência e avaliação de excursão de temperatura. | MVP |
| `RF-ATI-012` | Medir utilização, indisponibilidade, custo total e substituição do ativo. | F2 |
| `RF-ATI-013` | Emitir alertas e relatórios de conformidade por unidade e equipamento. | F2 |

---

### Módulo 17 — Equipe, escalas e credenciais (`10 RFs`: 1 MVP, 9 F2, 0 F3)
- **Objetivo:** Garantir que escalas, credenciais, competências e privilégios clínicos estejam válidos para cada ato, sala e protocolo.
- **Atores:** RH/credenciamento, Gestor de escala, Responsável técnico, Profissional, Auditoria.
- **Objetos:** Profissional, Credencial, Competência, Escala, Turno, Ausência, Privilégio, Treinamento.
- **Fluxo principal:** Cadastrar vínculo e conselho → Validar documentos e competências → Publicar escala → Confirmar cobertura → Bloquear ato crítico e auditar alterações.
- **Regras locais:** Credencial inválida bloqueia apenas atos dependentes; cobertura mínima validada por sala/procedimento; competência define quais protocolos podem ser executados; alteração de escala e privilégio é auditável; produtividade não deve incentivar conduta clínica inadequada.
- **Exceções:** Substituição de plantão; credencial vence durante agenda publicada; equipe mínima não atendida.
- **Indicadores:** Credenciais a vencer, cobertura de escala, substituições, treinamentos pendentes.
- **Dependências:** Organização, Agenda, Salas, Procedimentos.
- **Decisões de refinamento:** Credenciais exigidas por ato; regras de cobertura mínima; contingência e substituição.

| ID | Requisito | Fase |
|---|---|---|
| `RF-EQP-001` | Cadastrar conselho, especialidade, função, vínculo e escopo profissional. | MVP |
| `RF-EQP-002` | Controlar validade de licenças, certificados, treinamentos e documentos. | F2 |
| `RF-EQP-003` | Bloquear função crítica quando credencial obrigatória estiver inválida. | F2 |
| `RF-EQP-004` | Planejar escala, turno, plantão, ausência e substituição. | F2 |
| `RF-EQP-005` | Validar cobertura mínima de equipe por sala e procedimento. | F2 |
| `RF-EQP-006` | Gerenciar competências e autorizações para executar protocolos. | F2 |
| `RF-EQP-007` | Controlar onboarding, treinamento obrigatório e aceite de políticas. | F2 |
| `RF-EQP-008` | Registrar produtividade sem incentivar conduta clínica inadequada. | F2 |
| `RF-EQP-009` | Gerenciar comunicação de escala e confirmação pelo profissional. | F2 |
| `RF-EQP-010` | Auditar alterações de escala, credencial e privilégio clínico. | F2 |

---

### Módulo 18 — Engajamento, referência e reputação (`12 RFs`: 0 MVP, 10 F2, 2 F3)
- **Objetivo:** Ampliar acesso, referência e fidelização com reputação, pesquisas e conteúdo éticos, sem indução clínica ou exposição de dados de saúde.
- **Atores:** Paciente, Marketing, Experiência do paciente, Profissional referenciador, Gestor.
- **Objetos:** Perfil público, Avaliação, Pesquisa, Indicação, Referência, Diretório, Conteúdo.
- **Fluxo principal:** Publicar perfil e serviços → Solicitar experiência pós-atendimento → Responder avaliações → Gerenciar referência/contrarreferência → Medir recorrência e risco de abandono.
- **Regras locais:** Marketing não promete resultado ou induz tratamento; avaliação respeita consentimento e política; resposta pública passa por aprovação quando necessário; indicação não oferece incentivo clínico indevido; referência preserva motivo, prioridade e retorno.
- **Exceções:** Avaliação com dado sensível; conteúdo inadequado; referência recusada ou sem retorno.
- **Indicadores:** NPS/CSAT, reputação, recorrência, indicações, tempo de contrarreferência.
- **Dependências:** CRM, Agenda, Portal, Prontuário, Consentimentos.
- **Decisões de refinamento:** Canais de reputação; política de moderação/resposta; separação entre educação e publicidade.

| ID | Requisito | Fase |
|---|---|---|
| `RF-ENG-001` | Publicar perfil, serviços, profissionais e unidades em página agendável. | F2 |
| `RF-ENG-002` | Solicitar avaliação pós-atendimento conforme política e consentimento. | F2 |
| `RF-ENG-003` | Centralizar avaliações e permitir resposta com fluxo de aprovação. | F2 |
| `RF-ENG-004` | Medir reputação, satisfação, recorrência e indicação. | F2 |
| `RF-ENG-005` | Gerenciar programa de indicação sem incentivo clínico indevido. | F3 |
| `RF-ENG-006` | Criar encaminhamento com motivo, prioridade, anexos e aceite. | F2 |
| `RF-ENG-007` | Acompanhar referência, contrarreferência e tempo até atendimento. | F2 |
| `RF-ENG-008` | Manter diretório autorizado de profissionais e serviços parceiros. | F2 |
| `RF-ENG-009` | Executar campanhas educativas separadas de publicidade comercial. | F2 |
| `RF-ENG-010` | Gerenciar pesquisa de experiência por etapa da jornada. | F2 |
| `RF-ENG-011` | Identificar risco de abandono e sugerir contato não coercitivo. | F2 |
| `RF-ENG-012` | Oferecer conteúdo e orientações personalizadas por plano autorizado. | F3 |

---

### Módulo 19 — Laboratório e diagnóstico por imagem (`12 RFs`: 0 MVP, 2 F2, 10 F3)
- **Objetivo:** Orquestrar pedidos, amostras, resultados e imagens diagnósticas, integrando parceiros e comunicando valores críticos com rastreabilidade.
- **Atores:** Médico solicitante, Coleta/laboratório, Radiologia, Paciente, Faturamento.
- **Objetos:** Pedido, Preparo, Amostra, Resultado, Laudo, Imagem/estudo, Valor crítico, Worklist.
- **Fluxo principal:** Solicitar e agendar exame → Preparar e coletar → Rastrear processamento → Receber/validar resultado ou imagem → Comunicar crítico e entregar com auditoria.
- **Regras locais:** Amostra possui etiqueta e cadeia de rastreio; resultado retificado preserva versão anterior; valor crítico exige comunicação e ciência; imagem não deve ser replicada sem necessidade; pedido, autorização e faturamento permanecem vinculados.
- **Exceções:** Amostra rejeitada/recoleta; resultado sem identificação; PACS/laboratório indisponível.
- **Indicadores:** Turnaround time, recoleta, retificação, críticos comunicados, produtividade.
- **Dependências:** Prontuário, Agenda, TISS, Financeiro, DICOM/PACS, Integrações.
- **Decisões de refinamento:** Laboratórios e PACS prioritários; padrões/códigos canônicos; quem pode liberar e retificar laudos.

| ID | Requisito | Fase |
|---|---|---|
| `RF-DIA-001` | Registrar pedido, preparo, autorização e agendamento de exames. | F3 |
| `RF-DIA-002` | Gerenciar coleta, etiqueta, amostra, rejeição e recoleta. | F3 |
| `RF-DIA-003` | Rastrear amostra e etapas de processamento até o resultado. | F3 |
| `RF-DIA-004` | Receber resultados estruturados e documentos de laboratório parceiro. | F2 |
| `RF-DIA-005` | Sinalizar valor crítico e registrar comunicação/ciência profissional. | F2 |
| `RF-DIA-006` | Versionar laudo, revisão, retificação e liberação. | F3 |
| `RF-DIA-007` | Integrar RIS/PACS por DICOM, DICOMweb e padrões aplicáveis. | F3 |
| `RF-DIA-008` | Exibir imagens por visualizador integrado sem duplicação desnecessária. | F3 |
| `RF-DIA-009` | Gerenciar lista de trabalho por profissional, equipamento e prioridade. | F3 |
| `RF-DIA-010` | Entregar resultado ao paciente e solicitante com rastreabilidade. | F3 |
| `RF-DIA-011` | Vincular exame, autorização, faturamento, custo e produção. | F3 |
| `RF-DIA-012` | Medir prazo, produtividade, recoleta, retificação e resultado crítico. | F3 |

---

### Módulo 20 — Studio no-code e automação (`10 RFs`: 0 MVP, 10 F2, 0 F3)
- **Objetivo:** Permitir que formulários, protocolos, checklists e automações evoluam com governança, simulação, aprovação, versão e limites centrais.
- **Atores:** Analista de negócio, Gestor clínico, Administrador, Aprovador, Usuário operacional.
- **Objetos:** Formulário, Campo, Regra, Protocolo, Checklist, Automação, Versão, Publicação.
- **Fluxo principal:** Criar rascunho → Configurar regras e papéis → Simular com dados fictícios → Revisar/aprovar/publicar → Medir uso, desvio e fazer rollback.
- **Regras locais:** No-code não remove controles centrais; publicação exige versão, aprovação e vigência; automação possui limite e prevenção de loop; atualização avalia atendimentos em curso; simulação não usa dados reais sem autorização.
- **Exceções:** Loop de automação; versão incompatível com caso em andamento; regra que tenta burlar segurança.
- **Indicadores:** Modelos publicados, tempo de mudança, falhas/rollback, adoção, desvios.
- **Dependências:** Todos os módulos configuráveis, Identidade, Auditoria, Motor de regras.
- **Decisões de refinamento:** Componentes configuráveis; mudanças com dupla aprovação; linguagem de regras e limite de execução.

| ID | Requisito | Fase |
|---|---|---|
| `RF-NCD-001` | Criar formulários clínicos e administrativos por componentes. | F2 |
| `RF-NCD-002` | Criar protocolos, checklists e jornadas com regras condicionais. | F2 |
| `RF-NCD-003` | Versionar rascunho, aprovação, publicação, vigência e retirada. | F2 |
| `RF-NCD-004` | Simular protocolo com dados fictícios antes da publicação. | F2 |
| `RF-NCD-005` | Definir papéis autorizados a editar, aprovar, publicar e usar. | F2 |
| `RF-NCD-006` | Criar automações por evento com limites, logs e prevenção de loop. | F2 |
| `RF-NCD-007` | Oferecer biblioteca de modelos por especialidade e processo. | F2 |
| `RF-NCD-008` | Comparar versões e avaliar impacto antes de atualizar protocolo. | F2 |
| `RF-NCD-009` | Medir uso, conclusão, desvios e resultado de cada modelo. | F2 |
| `RF-NCD-010` | Impedir que configuração no-code ultrapasse regras clínicas centrais. | F2 |

---

### Módulo 21 — Migração, onboarding e suporte (`10 RFs`: 8 MVP, 2 F2, 0 F3)
- **Objetivo:** Implantar clientes com migração reconciliada, configuração assistida, treinamento, suporte controlado e indicadores de adoção.
- **Atores:** Equipe de implantação, Cliente, Suporte, DPO/segurança, Gestor de sucesso.
- **Objetos:** Fonte de dados, Mapeamento, Carga, Rejeição, Reconciliação, Checklist, Ticket, Acesso assistido.
- **Fluxo principal:** Inventariar origem → Mapear e sanear → Executar piloto e reconciliar → Ensaiar delta/virada/rollback → Treinar, acompanhar e suportar.
- **Regras locais:** Carga preserva origem, hash, contagem e data; perdas conhecidas são documentadas e aceitas; virada exige reconciliação e rollback ensaiado; suporte temporário é aprovado, mascarado e auditado; dados originais não são alterados silenciosamente.
- **Exceções:** Arquivo corrompido; duplicidade ou dado inválido; virada excede janela ou falha reconciliação.
- **Indicadores:** Taxa de rejeição, tempo de implantação, reconciliação, adoção, SLA de tickets.
- **Dependências:** Todos os módulos de destino, Segurança, Observabilidade, Suporte.
- **Decisões de refinamento:** Sistemas/fontes prioritários; critério de aceite por domínio; janela e estratégia de coexistência.

| ID | Requisito | Fase |
|---|---|---|
| `RF-MIG-001` | Importar CSV, planilhas, documentos e formatos de parceiros priorizados. | MVP |
| `RF-MIG-002` | Mapear origem/destino com transformação e perda conhecida. | MVP |
| `RF-MIG-003` | Executar validação, deduplicação, reconciliação e relatório de rejeições. | MVP |
| `RF-MIG-004` | Manter hash, contagem, origem, data e trilha da carga. | MVP |
| `RF-MIG-005` | Executar carga piloto, delta, rollback e aceite formal. | MVP |
| `RF-MIG-006` | Oferecer assistente de configuração por porte e especialidade. | MVP |
| `RF-MIG-007` | Manter academia por papel, checklist e ambiente de treinamento. | F2 |
| `RF-MIG-008` | Calcular health score de implantação, adoção, segurança e operação. | F2 |
| `RF-MIG-009` | Gerenciar ticket, SLA, prioridade, comunicação e resolução. | MVP |
| `RF-MIG-010` | Permitir suporte temporário, aprovado, mascarado e auditado. | MVP |

---

## 3. Histórias de Usuário Prioritárias e Critérios de Aceite (`US-01` a `US-18`)

| ID | História de Usuário | Critérios de Aceite Essenciais |
|---|---|---|
| **US-01** | Como recepcionista, quero localizar ou cadastrar o paciente sem duplicá-lo. | Busca por CPF, telefone e nome/data; alerta de candidatos; criação auditada; fusão apenas autorizada. |
| **US-02** | Como recepcionista, quero agendar um procedimento considerando profissional, sala e insumos. | Valida conflitos; mostra duração/preço; reserva recursos; dispara confirmação; registra origem. |
| **US-03** | Como médico, quero registrar e assinar uma evolução com rapidez. | Modelo configurável; salvamento seguro; valida campos; assinatura; bloqueio; adendo rastreável. |
| **US-04** | Como enfermeiro, quero registrar o lote realmente aplicado. | Sugere lote FEFO; permite trocar com motivo; registra quantidade; baixa estoque; vincula ao paciente. |
| **US-05** | Como financeiro, quero receber Pix e conciliar automaticamente. | Identificador único; webhook idempotente; baixa título; registra tarifa; reconcilia; trata duplicidade. |
| **US-06** | Como gestor, quero entender margem por procedimento. | Combina receita líquida, consumo real, taxa, repasse e custo; permite detalhamento; exporta relatório. |
| **US-07** | Como vendedor, quero acompanhar o lead até se tornar paciente. | Origem preservada; histórico centralizado; tarefas; proposta; motivo de perda; conversão sem duplicidade. |
| **US-08** | Como paciente, quero receber e validar meu documento médico. | Autenticação adequada; documento íntegro; QR/URL; status de validade; canal seguro; auditoria. |
| **US-09** | Como DPO, quero localizar tratamentos e solicitações de titulares. | Inventário; finalidade/base; responsáveis; prazo; evidências; exportação; acesso restrito. |
| **US-10** | Como suporte, quero ajudar sem ver dados além do necessário. | Acesso temporário aprovado; mascaramento; motivo; gravação de ações; encerramento automático. |
| **US-11** | Como coordenador, quero acompanhar salas e poltronas em tempo real. | Estado visível; paciente autorizado; atraso; preparo; limpeza; bloqueio; responsável; ocupação e giro. |
| **US-12** | Como enfermagem, quero executar um procedimento com barreiras de segurança. | Dois identificadores; alergias; protocolo; lote; dose; dupla checagem; sinais; administração; intercorrência. |
| **US-13** | Como qualidade, quero investigar uma quase falha sem apagar o relato. | Relato preservado; classificação; causa; plano; evidência; efetividade; acesso restrito; indicadores. |
| **US-14** | Como responsável técnico, quero bloquear equipamento sem calibração válida. | Alerta prévio; bloqueio; impacto na agenda; substituição; ordem; evidência; liberação autorizada. |
| **US-15** | Como paciente, quero concluir cadastro, termos e pagamento antes de chegar. | Dependentes; acessibilidade; formulário; assinatura; pagamento; confirmação; privacidade; status claro. |
| **US-16** | Como gestor clínico, quero publicar um protocolo sem código. | Rascunho; simulação; revisão; duas aprovações; vigência; rollback; auditoria; métricas de uso. |
| **US-17** | Como médico, quero saber quando a IA foi usada e poder rejeitá-la. | Aviso; finalidade; fonte; risco; versão; editar/rejeitar; desligar; ação humana registrada. |
| **US-18** | Como faturista, quero prevenir glosa antes do envio. | Elegibilidade; autorização; regra vigente; anexos; assinatura; XML; inconsistências; protocolo e retorno. |
