# 06 — Protótipos de Tela, Arquitetura de Informação e Identidade Visual (Prism Flow)

> **Fontes consolidadas:** `Walletz_Med_Documentacao_Requisitos_e_Telas.pdf` (Seção 5 — 14 protótipos originais) e `Walletz_Med_Identidade_Visual_Escolhida.pdf` (*Prism Flow*).

---

## 1. Identidade Visual Escolhida — **Prism Flow**

A identidade visual oficial do Walletz Med é **Prism Flow**, caracterizada por um símbolo em fita contínua prismática (cruz/laço fluido) combinando azul elétrico, turquesa, laranja coral e branco sobre fundo claro ou azul-marinho escuro.

### 1.1 Paleta de Cores Oficial
| Cor | Código Hex | Uso Principal |
|---|---|---|
| **Azul Primário (Electric Blue)** | `#152DFF` | Ações principais, destaques da marca, ícones de app e elementos de foco |
| **Turquesa (Teal Flow)** | `#00B7A8` | Estados positivos, confirmações, saúde/cuidado, gráficos de receita e CTA primário em telas operacionais |
| **Laranja Coral (Prism Accent)** | `#FF784F` | Alertas de atenção, oportunidades quentes, destaques visuais e equilíbrio de contraste |
| **Fundo Claro (Soft Ice)** | `#F2F6FA` | Superfície de fundo padrão das telas operacionais e cards claros |
| **Navy Escuro (Deep Navy)** | *(~`#0A1329` observado no logotipo e sidebar)* | Tipografia principal, sidebar de navegação lateral e painéis de copiloto/governança |

### 1.2 Tipografia e Diretrizes de UI
- **Fonte:** Família geométrica sans-serif moderna (**Outfit** aplicada no front React + MUI conforme `docs/DECISOES-TECNICAS.md`).
- **Acessibilidade (`RNF-013`):** Referência **W3C WCAG 2.2 AA** (contraste adequado, navegação por teclado, leitor de tela sem `aria-hidden` bloqueando conteúdo).
- **Menu Lateral Padrão (Observado nos 14 Protótipos):**
  `Visão geral` | `Agenda` | `Salas & recursos` | `Pacientes` | `Prontuário` | `CRM` | `Estoque` | `Financeiro` | `Qualidade` | `Integrações` + Seletor de Organização e Unidade no rodapé da barra lateral (ex.: *Clínica Integrada — Unidade Centro*).
  *(No código real atual, a exibição de itens no menu é controlada dinamicamente pelas permissões efetivas retornadas pelo servidor.)*

---

## 2. Arquitetura de Navegação Entre Telas

```mermaid
flowchart TB
    T01["Tela 1: Dashboard Executivo & Operacional<br/>(KPIs, Receita x Margem, Jornada de Hoje, Copiloto)"]
    T02["Tela 2: Agenda Multidisciplinar<br/>(Profissionais + Salas + Poltronas)"]
    T03["Tela 3: Central de Salas e Recursos<br/>(Tempo Real + Fluxo Assistido)"]
    T04["Tela 4: Paciente & Linha do Tempo Unificada<br/>(Alertas, Consentimentos, Eventos Filtrados)"]
    T05["Tela 5: Prontuário SOAP + Copiloto IA<br/>(Resumo Longitudinal, Pendências, Fontes)"]
    T06["Tela 6: Execução Segura de Procedimento<br/>(2 Identificadores, Dupla Checagem, Lote, Sinais)"]
    T07["Tela 7: CRM Médico & Funil de Tratamentos<br/>(Kanban sem Exposição Clínica)"]
    T08["Tela 8: Estoque Clínico Rastreável<br/>(Lotes, Validades, Reservas, Sugestões)"]
    T09["Tela 9: Resultado Financeiro & Margem<br/>(Fluxo Projetado, DRE, Pendências)"]
    T10["Tela 10: Teleconsulta Segura<br/>(Vídeo, Notas, Transcrição, Gravação Off)"]
    T11["Tela 11: Portal do Paciente<br/>(Pré-Atendimento, Confirmação, Continuidade)"]
    T12["Tela 12: Qualidade, Segurança & Ativos<br/>(Incidentes, Calibração, Cadeia Fria)"]
    T13["Tela 13: Studio No-Code Governado<br/>(Construtor, Simulação, Aprovação, Vigência)"]
    T14["Tela 14: Central de Integrações<br/>(Conectores, Saúde, Retry, DLQ)"]

    T01 --> T02
    T01 --> T03
    T01 --> T09
    T02 --> T03
    T02 --> T04
    T03 --> T06
    T04 --> T05
    T05 --> T06
    T05 --> T10
    T06 --> T08
    T06 --> T09
    T06 --> T12
    T07 --> T04
    T11 --> T02
    T11 --> T04
    T13 --> T05
    T13 --> T06
    T14 --> T07
    T14 --> T09
```

---

## 3. Especificação dos 14 Protótipos Originais de Tela

> **Nota:** Os mockups demonstram arquitetura da informação, prioridade visual e conexão entre módulos. Devem ser validados com usuários antes do design system definitivo.

| # | Tela | Objetivo e Componentes Principais | Regras Críticas Visíveis na UI |
|---|---|---|---|
| **1** | **Dashboard Executivo e Operacional** | Visão consolidada por unidade: cards (*Atendimentos hoje*, *Receita prevista*, *Oportunidades quentes*, *Itens críticos*), gráfico *Receita e margem por mês*, *Jornada de hoje* com status em tempo real e bloco *Copiloto operacional* (encaixes, cobranças, lotes críticos) com botão *Revisar recomendações*. | Contexto explícito de unidade; recomendações exigem revisão humana. |
| **2** | **Agenda Multidisciplinar e Recursos** | Visão `Hoje / Semana / Mês` por unidade e filtro de profissional; colunas mistas para profissionais e recursos físicos (ex.: *Dra. Camila*, *Dr. Rafael*, *Enf. Júlia*, *Sala Infusão 1*) mostrando status (*confirmada*, *check-in*, *lote reservado*, *Protocolo IV • 2h*). | Impede conflito simultâneo de profissional, sala, poltrona e equipamento. |
| **3** | **Central de Salas e Recursos** | KPIs no topo (*Salas em uso*, *Ocupação hoje*, *Giro médio*, *Bloqueios ativos*); cards por sala/posição exibindo estado colorido (`EM ATENDIMENTO`, `EM PROCEDIMENTO`, `HIGIENIZAÇÃO`, `PREPARADA`, `LIVRE`, `BLOQUEADA`), checklist (ex.: `Checklist 3/5`), lote conferido ou motivo do bloqueio (*Calibração até 14:30*); barra inferior com fluxo assistido (`Check-in → triagem → sala → procedimento → recuperação → higienização → liberação`). | Sala não libera com pendência crítica; bloqueio mostra motivo e janela; atualização em tempo real. |
| **4** | **Paciente e Linha do Tempo Unificada** | Cabeçalho com identificação mínima (*idade*, *CPF mascarado final*, *convênio/particular*), badge de *Consentimentos OK* e badge de *alertas*. Coluna esquerda: *Resumo do paciente* (contatos, alergia, condição, último/próximo atendimento, saldo financeiro). Coluna direita: *Linha do tempo clínica e administrativa* combinando eventos (consulta, exames, procedimento com lote/validade, Pix conciliado, consentimento, conversão de lead). | Cabeçalho exibe alertas/consentimentos sem vazar conteúdo clínico a perfis não autorizados; linha do tempo filtra eventos por permissão. |
| **5** | **Prontuário com Copiloto Clínico** | Abas `Resumo | SOAP | Exames | Prescrição | Documentos`; editor central em estrutura **SOAP** (`S • Subjetivo`, `O • Objetivo`, `A • Avaliação`, `P • Plano`); painel lateral direito *Copiloto clínico* com *Resumo longitudinal* (links para consultas/exames/protocolos e alergias), *Pendências detectadas* e botões `Aplicar rascunho revisado` e `Ver fontes no prontuário`. | Aviso explícito: *"IA não assina nem fecha o atendimento"*; ações exigem validação profissional. |
| **6** | **Execução Segura do Procedimento** | Coluna esquerda (*Checklist de segurança*): paciente confirmado com 2 identificadores, alergias/alertas revisados, protocolo/prescrição vigentes, dose/via/velocidade conferidas, **Dupla checagem da enfermagem**, kit de emergência disponível; bloco *Administração* com medicamento, dose, via, duração, lote e validade; botão `Confirmar dupla checagem`. Coluna direita (*Monitoramento*): PA, FC, SpO₂, Temp., alerta de próximo registro (ex.: 15 min) e botão vermelho `Registrar intercorrência`. | Barreiras críticas bloqueiam avanço; dupla checagem exige dois usuários distintos; lote efetivo vinculado. |
| **7** | **CRM Médico e Funil de Tratamentos** | Kanban com colunas (`NOVO LEAD`, `AVALIAÇÃO`, `ORÇAMENTO`, `NEGOCIAÇÃO`, `FECHADO`), totais de oportunidades e valor potencial; cards com nome, serviço de interesse, valor e próxima ação; botão `+ oportunidade`. | Separação estrita entre oportunidade comercial e dados clínicos do prontuário. |
| **8** | **Estoque Clínico Rastreável** | KPIs (*Valor em estoque*, *Itens críticos*, *Validades próximas*, *Rastreabilidade %*); tabela por `ITEM | LOTE | VALIDADE | SALDO | RESERV. | LOCAL | STATUS` (`Normal`, `Validade`, `Atenção`, `Crítico`); rodapé com alerta de compras sugeridas automaticamente. | Rastreio por lote, validade, localização e saldo reservado vs. disponível; bloqueio de lote vencido/recolhido. |
| **9** | **Resultado Financeiro e Margem** | KPIs (*Receita realizada*, *Custos e despesas*, *Margem operacional*, *A receber*); gráfico *Fluxo de caixa projetado*; card *DRE resumida* (Receita bruta, Deduções, Custos diretos, Despesas, Resultado); card *Pendências prioritárias* (cobranças vencidas, repasses a aprovar, Pix conciliados, NFS-e pendentes). | Margem por procedimento/unidade; memória de cálculo auditável; conciliação explícita. |
| **10** | **Teleconsulta Integrada** | Área principal de vídeo com controles (`Mic`, `Cam`, `Chat`, `Encerrar`) e status de conexão; painel lateral *Painel clínico* (`Resumo | Notas | Arquivos`) com transcrição assistida em andamento e botões `Emitir documento assinado` e `Compartilhar arquivo`; barra inferior *Privacidade*: *"Gravação desativada • acesso autenticado • eventos registrados no prontuário"*. | Gravação desativada por padrão (`RN-011`); consentimento registrado; sessão não substitui prontuário assinado. |
| **11** | **Portal do Paciente** | Saudação e card *Próximo atendimento* com ações `Confirmar`, `Reagendar`, `Documentos`, `Plano de cuidado`, `Pagamentos`, `Mensagens`; bloco *Jornada pré-atendimento* (1. Cadastro, 2. Termos, 3. Formulário clínico, 4. Pagamento do sinal); bloco *Continuidade do cuidado* (orientações pós-procedimento, registrar sintomas, exames de controle, avaliar atendimento). | Acesso restrito ao paciente e dependentes autorizados; termos e consentimentos versionados. |
| **12** | **Qualidade, Segurança e Ativos** | KPIs (*Incidentes abertos*, *Ações em andamento*, *Checklists conformes %*, *Calibrações próximas*); bloco *Incidentes e ações* (`INC-0042 Quase falha...`, `Análise`, `Plano ativo`, `Monitorar`, `Concluído`) com meta de segurança; bloco *Ativos e manutenção* (Bomba de infusão, Monitor, Autoclave, Câmara termolábeis com alerta de temperatura `8,7 °C`) e aviso de *Bloqueio automático* para equipamento vencido. | Relato original preservado; bloqueio automático impede reserva de equipamento vencido; alerta de excursão em cadeia fria. |
| **13** | **Studio No-Code Governado** | 3 colunas: *Componentes* (Texto curto, Data e hora, Lista, Sinais vitais, Escala clínica, Assinatura, Anexo, Regra condicional), *Protocolo de infusão* (etapas ordenáveis de 1 a 6) e painel *Governança* (Versão `v3.4 - rascunho`, Responsável, Validação `2 aprovações`, Vigência, Uso atual `execuções`, botões `Enviar para aprovação` e `Simular jornada`). | Exige simulação, aprovação e vigência; não remove controles centrais de segurança (`RN-025`). |
| **14** | **Central de Integrações** | Grid de conectores com status explícito (*WhatsApp Business*, *RD Station*, *HubSpot*, *Salesforce Health*, *Google Calendar*, *NFS-e*, *TISS / Operadoras*, *RNDS*); painel inferior *Saúde dos conectores* (eventos processados hoje, % de sucesso, *Fila de retentativa*, *Dead-letter queue*). | Conectores desacoplados com estado explícito, retry e DLQ visíveis ao administrador (`RN-030`). |
