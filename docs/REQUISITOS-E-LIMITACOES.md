# Requisitos × implementação × evidência, e limitações reais

Legenda: ✅ implementado e coberto por teste automatizado · 🟡 implementado, evidência parcial · ⛔ não implementado / dependente de terceiros.

| Requisito | Status | Onde / evidência |
|---|---|---|
| Organização (CNPJ, dados fiscais, contato, ciclo de vida) | ✅ | `organization.service`, `provisioning.e2e-spec`, `cnpj.spec` |
| Validação de CNPJ alfanumérico; consulta externa configurável | ✅ / 🟡 | `entities/cnpj.ts`; consulta BrasilAPI **não testada contra a rede real** (testes usam provedor falso) |
| Branding, domínio próprio, idioma/fuso/moeda | 🟡 | Campos e exibição prontos; **sem verificação de DNS** do domínio |
| Unidades (rascunho, checklist de ativação, bloqueio, fuso próprio) | ✅ | `units.e2e-spec`, E2E de interface |
| Profissionais, credenciais, especialidades, vínculos e vigência | ✅ | `registries.e2e-spec`; rotina de vigência com `ENABLE_JOBS` |
| Salas, cadeiras, equipamentos | ✅ | `registries.e2e-spec` |
| Especialidades, serviços, procedimentos, preços versionados | ✅ | `registries.e2e-spec` |
| Usuários, convites, bloqueio, histórico | ✅ | `access.e2e-spec`, E2E de interface |
| Papéis, permissões e escopo por unidade | ✅ | `authorization.spec`, `access.e2e-spec`, `units.e2e-spec` |
| Isolamento multi-tenant | ✅ | `isolation.e2e-spec` (A tenta ler/alterar/associar dados de B; FK composta no banco) |
| Auditoria (campos mínimos, imutável, sem segredos) | ✅ | `audit.e2e-spec` |
| MFA (TOTP) em ações críticas | ✅ | `totp.spec`, `access.e2e-spec`; fluxo de código no front **não coberto** por E2E |
| SSO | ⛔ | Apenas *adapter* “não configurado”; **nenhum provedor integrado/homologado** |
| Suporte temporário da plataforma | ✅ | `support.e2e-spec` |
| Interface web do módulo | 🟡 | Todas as telas existem; E2E de interface cobre a jornada principal (provisionar → convite → ativar → unidade → usuário → permissões no menu) e login inválido/responsivo. **Não há E2E** para profissionais, recursos, catálogo, auditoria, MFA e suporte (apenas compilação/lint) |

## Resultados reais (última execução, 2026-12-02)
- API: `jest --runInBand` → 14 suítes, **121 testes passando** (unitários + integração com PostgreSQL real). `typecheck`, `build` e `format:check` ok. Migrações aplicadas em banco limpo a cada execução.
- Front: `tsc -b` e `vite build` ok; ESLint sem erros nos arquivos novos (restam avisos/erros **herdados do template** em `useDialogs`, `DialogsProvider`, tema e regra `import/prefer-default-export` não definida).
- Playwright: 3 testes passando (jornada principal, login inválido, responsivo 375 px) contra API + PostgreSQL locais.

## Limitações conhecidas
1. **Sem e-mail:** convites são entregues como link na tela do administrador.
2. **SSO não integrado**; **CNPJ** externo depende de rede e do provedor.
3. **Sem RLS** no PostgreSQL; isolamento por aplicação + FKs compostas.
4. **Rate limiting** apenas no bloqueio por falhas de login.
5. **Sem verificação de DNS** do domínio próprio; logo por URL (sem upload).
6. MFA: o segredo é exibido como texto/URI; **não há QR code** na tela.
7. Eventos de domínio ficam na *outbox*; **não há consumidor**.
8. Sem *deploy*, sem URL pública e sem testes de carga/segurança dinâmica (pentest).
9. Auditoria no front é consulta paginada simples (filtros por ação e período; sem exportação).
10. ESLint não configurado na API (usa-se `tsc` + Prettier).
