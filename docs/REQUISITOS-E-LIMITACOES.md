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

## Resultados reais (última execução, 2026-12-04, rodada de ajustes)
- API: `jest --runInBand` → 19 suítes, **141 testes passando** (unitários + integração com PostgreSQL real). `tsc --noEmit`, `nest build` e `prettier --check` ok. `prisma migrate status`: 13 migrações, banco atualizado.
- Front: `tsc --noEmit` e `vite build` ok; ESLint sem erros nos arquivos alterados (restam erros **herdados do template** em tema/`useDialogs` e a regra `import/prefer-default-export` não definida — o mesmo número de problemas existia antes).
- Playwright: 5 testes passando (jornada ADM → organização → unidade → recurso → usuários; esqueci minha senha; redefinição sem token; login inválido; responsivo) contra API + PostgreSQL locais (banco `walletzmed_ui`).

## Ajustes desta rodada
- **Códigos automáticos e imutáveis:** organização `ORG-XXXXXXXX`, unidade `UN-0001`, recurso `REC-0001`, item de catálogo `CAT-0001`, especialidade `ESP-0001` (sequências atômicas por organização; o cliente não envia `code` — enviar é 400).
- **Painel ADM:** organizações com unidades, histórico de estados e logs administrativos (somente `tenant:provision`); removidos do cliente.
- **Criação de organização via CNPJ:** razão social e endereço oficiais (somente leitura); fallback manual quando a fonte está fora do ar/não encontra. Administrador inicial: nome com inicial maiúscula e sem números, e-mail estrito, telefone opcional normalizado.
- **Recuperação de senha:** `POST /auth/password/forgot` e `/auth/password/reset`; token aleatório de uso único (guardado como hash), 1 h, intervalo mínimo de 60 s; sessões antigas são invalidadas (`tokensValidAfter`). Sem `SMTP_HOST`, o e-mail é registrado no log da API.
- **Unidade:** só o nome é obrigatório; fuso por lista de 12 fusos brasileiros; telefone com máscara/normalização.
- **Catálogo por unidade** (`UnitCatalogItem`), **recursos compartilhados** (`ResourceUnitShare`), profissional com vínculo a usuário e a várias unidades, validação de registro em conselho (UF + número) no front e no back.
- **Promover a administrador:** `POST /users/:id/promote-admin` (motivo obrigatório, auditoria `USER_PROMOTED_TO_ADMIN`).
- **Seeds de demonstração:** não existem (o único seed cria o administrador da plataforma e as configurações regionais); nada a atualizar.

## Limitações conhecidas
1. **E-mail:** convites continuam entregues como link na tela do administrador; a recuperação de senha usa o adaptador de e-mail (log local sem SMTP). O envio via SMTP (nodemailer) **não foi testado contra um servidor real**.
2. **SSO não integrado**; **CNPJ** externo depende de rede e do provedor.
3. **Sem RLS** no PostgreSQL; isolamento por aplicação + FKs compostas.
4. **Rate limiting** apenas no bloqueio por falhas de login.
5. Marca e domínio próprio foram removidos da tela do cliente (colunas legadas permanecem no banco, sem uso).
6. MFA: o segredo é exibido como texto/URI; **não há QR code** na tela.
7. Eventos de domínio ficam na *outbox*; **não há consumidor**.
8. Sem *deploy*, sem URL pública e sem testes de carga/segurança dinâmica (pentest).
9. Logs administrativos (ADM) são consulta paginada simples (filtros por ação e período; sem exportação). O cliente não tem mais tela de auditoria/histórico.
10. ESLint não configurado na API (usa-se `tsc` + Prettier).
