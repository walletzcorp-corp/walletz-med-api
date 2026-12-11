# 01 — Visão de Produto, Estratégia, Personas e Jornadas Ponta a Ponta

> **Fontes consolidadas:** `Walletz_Med_Documentacao_Requisitos_e_Telas.pdf` (v2.1, 25/08/2026) e `Walletz_Med_Caderno_Mestre_de_Negocio_e_Refinamento.pdf` (v1.0, 26/08/2026).

---

## 1. Declaração de Produto e Proposta de Valor

O **Walletz Med** é um **Sistema Operacional de Saúde Ambulatorial** (*Health Operating System*) projetado para **consultórios, clínicas, redes ambulatoriais e centros de procedimentos** no Brasil (com expansão internacional planejada para F3).

Ele conecta, em uma **única trilha auditável**, toda a operação clínica e administrativa:
`Aquisição (CRM) → Agenda → Salas e Fluxo Físico → Atendimento e Prontuário → Prescrição e Documentos → Segurança Medicamentosa e Procedimentos → Estoque/Lote → Cobrança, Financeiro, Fiscal e Repasses → TISS → Qualidade e Ativos → Portal e Relacionamento`.

### Diferencial Central (Núcleo do Produto)
> Não se trata apenas de "agenda + prontuário + financeiro". O núcleo de diferenciação é o **ciclo fechado do atendimento**:
> **pessoa correta + recurso correto + protocolo correto + lote efetivamente consumido correto + registro clínico assinado + efeito financeiro reconciliado**.

### Resultados de Negócio Esperados
1. Reduzir retrabalho, duplicidade cadastral e transcrição manual entre recepção, clínica, estoque e financeiro.
2. Aumentar ocupação de agenda e salas físicas sem comprometer segurança assistencial ou experiência.
3. Rastrear ponta a ponta lote, administração medicamentosa, documento emitido, evento financeiro e ator responsável.
4. Permitir crescimento multiunidade com segregação lógica estrita, herança/override de configuração e indicadores consistentes.
5. Fornecer plataforma integrável (REST, webhooks, FHIR R4, RNDS, TISS) e configurável (Studio No-Code e IA governados).

---

## 2. Tese de Categoria e Posicionamento Competitivo

| Camada | Compromisso Walletz Med |
|---|---|
| **Paridade** | Agenda, PEP, documentos digitais, telemedicina, estoque, financeiro, TISS, CRM, portal do paciente e relatórios. |
| **Diferenciação** | Comando de salas em tempo real, procedimento seguro com barreiras, circuito fechado de lote e margem por procedimento, Studio No-Code governado e IA supervisionada (CFM 2.454/2026). |
| **Defensibilidade** | Modelo de dados canônico (FHIR R4), APIs/webhooks idempotentes, migração industrializada com reconciliação, configuração versionada e evidências regulatórias por design. |

### Síntese do Benchmark Competitivo (Referência 25/08/2026)
- **Concorrentes ambulatoriais analisados:** Support Health (benchmark em injetáveis, salas/poltronas, lote/validade, PDF/biomarcadores, Pix/DRE), Feegow Clinic (amplitude ambulatorial, TISS, filas/chamada), Amplimed (TISS, IA, pagamentos), iClinic, Ninsaúde (CRM, assinatura, migração, internacional) e Doctoralia Pro (aquisição e reputação).
- **Referências enterprise:** Tasy (profundidade vertical, circuito fechado), SOUL MV (comando operacional de salas/equipamentos) e Pixeon (arquitetura aberta RIS/PACS).
- **Oportunidade identificada:** Unir profundidade operacional de procedimentos e comando de salas com experiência moderna, mantendo **segregação estrita entre CRM comercial e prontuário clínico** (evitando vazamento de dados sensíveis).

---

## 3. Segmentos Prioritários e Não-Objetivos

### Segmentos Alvo
| Segmento | Dor Principal | Oferta Inicial |
|---|---|---|
| **Consultório (1–2 profissionais)** | Simplicidade, agenda, prontuário e recebimento | Plano Essencial com ativação guiada |
| **Clínica (3–20 profissionais)** | Operação integrada, repasses e estoque | Plano Gestão com CRM e financeiro |
| **Centro de procedimentos / injetáveis** *(Beachhead recomendado)* | Sala/poltrona, protocolo, lote, segurança medicamentosa, giro e margem | Plano Procedimentos |
| **Rede / Multiunidade** | Comando operacional, qualidade, escala, BI, SSO e integrações | Plano Enterprise |
| **Operação internacional / fronteira** | Idioma, fuso, moeda e regras regulatórias locais | Fase futura (F3), por país |

### Não-Objetivos Iniciais (Fora de Escopo do Produto Ambulatorial / MVP)
- Internação/ADT hospitalar, gestão de leitos, centro cirúrgico complexo, UTI, farmácia hospitalar de alta complexidade e banco de sangue.
- RIS/PACS nativo armazenando/processando imagens internamente (entra por integração especializada DICOM/PACS).
- Prontuário offline integral (estratégia offline apenas limitada e explícita).
- Automatização de decisão clínica, diagnóstico, prescrição ou assinatura por IA.
- Homologação simultânea de todas as operadoras TISS, municípios NFS-e, laboratórios e PACS no primeiro ciclo.
- Personalizações exclusivas por cliente que quebrem o núcleo comum ou a segurança.

---

## 4. Personas e Necessidades Centrais

| Persona | Necessidade Central | Restrição Principal de Acesso |
|---|---|---|
| **Paciente / Responsável** | Agendar, pagar, consentir, preencher pré-atendimento e receber documentos no portal | Visualiza apenas próprios dados e dependentes vinculados |
| **Recepção** | Localizar sem duplicar, agendar, confirmar, check-in, fila e cobrar | Conteúdo clínico restrito (exceto alertas operacionais necessários) |
| **Médico / Prescritor** | Contexto clínico rápido, SOAP, diagnóstico, prescrição, assinatura e supervisão de IA | Sem acesso financeiro amplo por padrão |
| **Enfermagem / Procedimentos** | Triagem, sala, preparo, dois identificadores, dupla checagem, lote, monitoramento e intercorrência | Prescrição/assinatura conforme competência legal |
| **Coordenação Operacional / Salas** | Ocupação, preparo, higienização, atrasos, escalas, bloqueios e giro em tempo real | Visão operacional sem edição de conteúdo clínico assinado |
| **Financeiro / Faturamento** | Recebimentos, conciliação, Pix/cartão, NFS-e, repasses, TISS e glosas | Sem conteúdo clínico além do mínimo exigido para faturamento |
| **Estoque / Compras** | Lote, validade, FEFO/FIFO, reserva, consumo real, inventário, fornecedor e cadeia fria | Sem acesso a prontuário |
| **Gestão / Qualidade / RT** | Margem, produtividade, incidentes, causa raiz, protocolos, ativos, calibração e evidências | Dados identificáveis apenas quando necessário |
| **Comercial / SDR / Marketing** | Captação de leads, funil, propostas, conversão e campanhas consentidas | Proibido acessar prontuário ou segmentar por dado clínico indevido |
| **Administrador / DPO / Suporte** | Organização, unidades, RBAC/MFA, inventário LGPD, solicitações de titular, auditoria e suporte temporário | Suporte sem acesso clínico permanente; sessão aprovada, mascarada e expirável |

---

## 5. Fluxogramas das Jornadas Ponta a Ponta

### 5.1 Visão Macro da Jornada Operacional (10 Etapas)

```mermaid
flowchart LR
    E1["1. Aquisição<br/>Lead entra e é deduplicado"] --> E2["2. Comercial<br/>Qualificação, proposta e aceite"]
    E2 --> E3["3. Agendamento<br/>Valida profissional, sala, equip. e sinal"]
    E3 --> E4["4. Recepção<br/>Check-in, docs e fila presencial"]
    E4 --> E5["5. Fluxo Físico<br/>Triagem, preparo e alocação de sala"]
    E5 --> E6["6. Atendimento<br/>PEP SOAP, copiloto IA e assinatura"]
    E6 --> E7["7. Procedimento<br/>2 identificadores, dupla checagem, lote"]
    E7 --> E8["8. Financeiro<br/>Baixa estoque, título, NFS-e e repasse"]
    E8 --> E9["9. Qualidade<br/>Desvio, incidente ou auditoria"]
    E9 --> E10["10. Pós-cuidado<br/>Orientações, NPS, retorno e portal"]
```

### 5.2 Jornada 1 — `Lead-to-Care` (Aquisição até o Primeiro Atendimento)

```mermaid
flowchart TD
    L1["Captação de Lead<br/>(WhatsApp / Form / API)"] --> L2["Registrar Origem, Campanha<br/>e Consentimento Comercial"]
    L2 --> L3["Funil Comercial<br/>Qualificação e Oportunidade"]
    L3 --> L4{"Proposta / Orçamento<br/>Aceito?"}
    L4 -- Não --> L5["Registrar Motivo de Perda<br/>e Fluxo de Reativação"]
    L4 -- Sim --> L6["Converter Lead em Paciente<br/>(Preservar Origem)"]
    L6 --> L7{"Possível Duplicidade<br/>(CPF/Tel/Nome)?"}
    L7 -- Sim --> L8["Alertar Candidatos<br/>(Sem fusão automática em conflito)"]
    L7 -- Não --> L9["Criar/Vincular Cadastro Único"]
    L8 --> L9
    L9 --> L10["Agendar Atendimento<br/>e Enviar Pré-Atendimento"]
    L10 --> L11["Check-in e Atendimento Clínico"]
```

### 5.3 Jornada 2 — `Appointment-to-Cash` (Agendamento até Repasse)

```mermaid
flowchart TD
    A1["Consultar Disponibilidade<br/>(Profissional + Sala/Poltrona + Equip.)"] --> A2{"Conflito de<br/>Horário/Recurso?"}
    A2 -- Sim --> A3["Bloquear Reserva Transacional<br/>(ou Exceção Auditada se permitida)"]
    A2 -- Não --> A4["Reservar Horário + Insumos<br/>e Cobrar Sinal (se configurado)"]
    A4 --> A5["Confirmação Automática<br/>(WhatsApp/SMS/E-mail + Link Seguro)"]
    A5 --> A6{"Paciente Confirma?"}
    A6 -- Cancelado --> A7["Liberar Vaga e Acionar<br/>Lista de Espera (Idempotente)"]
    A6 -- Confirmado --> A8["Check-in, Fila e Atendimento"]
    A8 --> A9["Realização / Procedimento"]
    A9 --> A10["Gerar Título Financeiro<br/>(Liquidação Pix/Cartão/Boleto)"]
    A10 --> A11["Conciliação + NFS-e<br/>+ Cálculo de Repasse por Competência"]
    A11 --> A12["Aprovação de Repasse e DRE/Margem"]
```

### 5.4 Jornada 3 — `Procedimento Fechado` (Evento de Maior Valor)

> **Regra de Ouro (`RN-004`, `RN-005`, `RN-019`):** Ao concluir um procedimento, o sistema deve confirmar de forma atômica ou compensável: registro clínico, lote efetivamente consumido, baixa de estoque, cobrança e repasse. Se qualquer etapa falhar, o usuário vê o estado pendente e a compensação necessária.

```mermaid
flowchart TD
    P1["Prescrição / Protocolo Vigente"] --> P2["Confirmar Paciente com<br/>2 Identificadores (RN-019)"]
    P2 --> P3["Checar Alergias, Contraindicações<br/>e Validade do Equipamento (RN-017)"]
    P3 --> P4["Checar Lote: Não Vencido, Não Recolhido<br/>e Cadeia Fria OK (RN-018)"]
    P4 --> P5{"Barreira Crítica<br/>Violada?"}
    P5 -- Sim --> P6["BLOQUEAR AVANÇO<br/>Registrar Barreira/Desvio"]
    P5 -- Não --> P7["Preparo + Estabilidade"]
    P7 --> P8{"Exige Dupla<br/>Checagem (RN-020)?"}
    P8 -- Sim --> P9["2º Profissional Distinto<br/>Confere Dose, Via, Lote e Paciente"]
    P8 -- Não --> P10["Administração / Execução na Sala"]
    P9 --> P10
    P10 --> P11["Monitoramento (Sinais Vitais e Intervalos)"]
    P11 --> P12{"Intercorrência /<br/>Reação Adversa?"}
    P12 -- Sim --> P13["Acionar Protocolo de Emergência<br/>e Registrar Incidente (RN-021)"]
    P12 -- Não --> P14["Registrar Lote Efetivamente Consumido,<br/>Sobra, Devolução ou Descarte"]
    P13 --> P14
    P14 --> P15["Transação / Saga de Fechamento:<br/>1. PEP Assinado<br/>2. Baixa de Estoque por Lote<br/>3. Evento Financeiro e Repasse"]
```

### 5.5 Jornada 4 — `Documento Verificável` (Emissão, Assinatura e Validação)

```mermaid
flowchart LR
    D1["Selecionar Modelo Versionado<br/>(Receita, Atestado, Laudo, Pedido)"] --> D2["Preencher Campos Obrigatórios<br/>e Validar Competência"]
    D2 --> D3["Assinatura Digital Aplicável<br/>+ Carimbo de Tempo<br/>(Separada de Aceite Contratual)"]
    D3 --> D4["Gerar QR Code / URL<br/>de Autenticidade"]
    D4 --> D5["Entregar por Canal Consentido<br/>(Portal / E-mail / WhatsApp)"]
    D5 --> D6{"Correção ou<br/>Cancelamento?"}
    D6 -- Revogar --> D7["Marcar como REVOGADO<br/>(Mantém histórico, RN-013)"]
    D6 -- Reemitir --> D8["Gerar Nova Versão Vinculada"]
    D4 --> D9["Validador Público:<br/>Expõe apenas dados mínimos"]
```

### 5.6 Jornada 5 — `Convênio-to-Payment` (TISS/TUSS e Glosas)

```mermaid
flowchart LR
    T1["Validar Elegibilidade e<br/>Tabela Negociada por Vigência (RN-014)"] --> T2["Solicitar e Vincular<br/>Autorização ao Procedimento"]
    T2 --> T3["Gerar Guia TISS<br/>(Consulta, SP/SADT, Honorários)"]
    T3 --> T4{"Validação Pré-Lote<br/>Sem Inconsistência?"}
    T4 -- Não --> T5["Bloquear Fechamento<br/>Explicar Pendência"]
    T4 -- Sim --> T6["Gerar XML TISS na Versão Vigente<br/>e Fechar Lote"]
    T6 --> T7["Enviar e Registrar Protocolo"]
    T7 --> T8["Processar Retorno e Conciliar Pagamento"]
    T8 --> T9{"Houve Glosa?"}
    T9 -- Sim --> T10["Registrar Glosa por Item, Motivo e Prazo<br/>Preparar Recurso com Anexos"]
    T9 -- Não --> T11["Encerrar Faturamento da Guia"]
```

### 5.7 Jornada 6 — `Incidente-to-Learning` (Qualidade e Segurança do Paciente)

```mermaid
flowchart LR
    Q1["Registrar Relato Original<br/>(Incidente / Quase Falha / Evento Adverso)"] --> Q2["Preservar Relato Original Imutável<br/>Restringir Acesso por Governança (RN-021)"]
    Q2 --> Q3["Classificar Gravidade,<br/>Probabilidade e Prioridade"]
    Q3 --> Q4["Investigar Causa Raiz"]
    Q4 --> Q5["Definir Plano de Ação<br/>(Responsável, Prazo e Evidência)"]
    Q5 --> Q6["Verificar Efetividade<br/>Antes de Encerrar"]
    Q6 --> Q7["Registrar Lição Aprendida<br/>Atualizar Protocolo Versionado"]
```
