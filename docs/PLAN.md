# Plano de Implementação por Sprints — quicktCLI

**Premissas de estimativa:**
- 1 desenvolvedor em tempo parcial-equivalente (~20h/semana dedicadas).
- Sprints de **1 semana** (5 dias úteis) como unidade base.
- Estimativas em **dias úteis de esforço** por sprint (não calendário).
- Inclui buffer de ~15% para imprevistos por sprint.
- Total estimado: **9 sprints ≈ 9 semanas** (com folga para revisões).

---

## Visão geral

| Sprint | Tema | Duração | Esforço |
|---|---|---|---|
| 0 | Fundação e setup | 3 dias | Baixo |
| 1 | Persistência e domínio | 1 semana | Médio |
| 2 | CLI base (add/list/view) | 1 semana | Médio |
| 3 | Editor Ink multilinha | 1,5 semanas | Alto |
| 4 | Execução (stdout puro) | 1 semana | Médio |
| 5 | Clipboard em background | 1 semana | Médio |
| 6 | Update/Delete e polimento CLI | 1 semana | Médio |
| 7 | Testes E2E e hardening | 1 semana | Alto |
| 8 | Empacotamento e distribuição | 1 semana | Médio |
| 9 | Buffer / release candidate | 1 semana | Baixo |

**Total:** ~9,5 semanas de esforço (≈ 47 dias úteis).

---

## Sprint 0 — Fundação e setup (3 dias)

**Objetivo:** Repositório pronto para desenvolvimento incremental.

**Entregáveis:**
- `package.json`, `tsconfig.json`, `vitest.config.ts`.
- Estrutura de diretórios (`src/{cli,core,database,ui,utils}`).
- ESLint/Prettier (opcional, mas recomendado).
- Entry point `src/cli/index.ts` com shebang + `--version` mínimo via Commander.
- CI básico (rodar `build` + `test`).

**Critérios de aceite:**
- `npm run build` e `npm test` funcionam (mesmo sem testes reais).
- `node dist/cli/index.js --version` imprime a versão.

---

## Sprint 1 — Persistência e domínio (1 semana)

**Objetivo:** Banco e regras de negócio funcionando, testados em isolamento.

**Entregáveis:**
- `utils/paths.ts`: resolução de `XDG_DATA_HOME` / `~/.local/share/quicktcli`.
- `database/connection.ts`: abertura, criação de diretório (0700), permissões.
- Migration v1 via `PRAGMA user_version` + schema da tabela `quickts`.
- `database/quickt-repository.ts`: `create`, `getByName`, `list`, `update`, `delete`.
- `core/validators.ts` (Zod): regex de nome, reservados, comprimento.
- `core/errors.ts`: taxonomia de erros tipados.
- `core/quickt-service.ts`: regras de negócio sobre o repositório.
- Testes unitários + integração com `XDG_DATA_HOME` temporário.

**Critérios de aceite:**
- CRUD completo via serviço funciona com banco temporário.
- Conflito de nome, nome inválido e nome reservado geram erros tipados.
- Migrations idempotentes (rodar 2× não quebra).
- Cobertura ≥ 80% nos módulos `core` e `database`.

**Risco:** build nativo do `better-sqlite3` → validar cedo neste sprint.

---

## Sprint 2 — CLI base: `add`, `list`, `view` (1 semana)

**Objetivo:** Primeiro fluxo utilizável ponta a ponta (sem editor multilinha ainda; entrada via stdin).

**Entregáveis:**
- Roteamento Commander: subcomandos + comando default (`quickt <name>`).
- `cli/commands/list.ts`: saída uma por linha, ordenada.
- `cli/commands/view.ts`: saída formatada.
- `cli/commands/add.ts` (versão provisória): lê conteúdo de stdin até EOF.
- Mapa de exit codes (§8.2 do SDD) e mensagens em stderr.
- Testes de integração dos 3 comandos.

**Critérios de aceite:**
- `echo "texto" | quickt add meu-atalho` funciona.
- `quickt list | wc -l` retorna a contagem exata.
- `quickt view inexistente` → exit `3`, stderr com mensagem.
- Nenhum output em stdout fora do conteúdo esperado.

**Nota:** o `add` por stdin é provisório; será substituído pelo editor Ink no Sprint 3, mas mantido como fallback quando stdout não for TTY.

---

## Sprint 3 — Editor Ink multilinha (1,5 semanas)

**Objetivo:** Substituir a entrada por stdin por editor interativo multilinha completo.

**Entregáveis:**
- `ui/MultilineEditor.tsx` com todos os keybindings do SDD (§9.1).
- Movimento de cursor (horizontal, vertical com preservação de coluna).
- Confirmação (`Ctrl+S`/`Ctrl+D`) e cancelamento (`Esc`/`Ctrl+C`).
- Integração `add` ↔ editor (persistência só após confirmação).
- Detecção de TTY: se `stdout` não é TTY, cai no fallback stdin (Sprint 2).
- Testes de componente (renderização + simulação de teclas via `ink-testing-library`).

**Critérios de aceite:**
- É possível digitar texto com múltiplas linhas, parágrafos e tabs.
- Cancelar não persiste nada.
- Conteúdo com `\n`, espaços e unicode é preservado integralmente.
- Fallback stdin funciona em pipe.

**Risco:** editor multilinha em Ink é a maior complexidade do projeto → reservar buffer no sprint.

---

## Sprint 4 — Execução: `quickt <name>` (1 semana)

**Objetivo:** Execução com stdout puro, byte-a-byte, sem UI.

**Entregáveis:**
- `cli/commands/exec.ts`: `process.stdout.write(content)` sem transformações.
- Garantia de isolamento: exec **não** importa `ui/`.
- Exit codes: `0` sucesso, `3` não encontrado.
- Suporte a `--no-copy` (flag registrada; efeito implementado no Sprint 5).
- Testes E2E: `quickt name | wc -c`, redirecionamento, conteúdo com/sem trailing newline.
- Teste de que `exec` carrega zero módulos React/Ink.

**Critérios de aceite:**
- `quickt name > out.txt` produz bytes idênticos ao armazenado (verificado por `sha256sum`).
- `quickt inexistente` → stdout vazio, exit `3`.
- Latência < 100 ms para quickts típicos.

---

## Sprint 5 — Clipboard em background (1 semana)

**Objetivo:** Cópia silenciosa e assíncrona para o clipboard.

**Entregáveis:**
- `utils/clipboard.ts`: `copyInBackground(content)` conforme §10 do SDD.
- Resolução do backend: `QUICKT_CLIPBOARD_CMD` → `wl-copy` → `xclip` → `xsel`.
- `spawn` com `detached: true`, `stdio: ['pipe','ignore','ignore']`, `unref()`.
- Listeners de erro/exit silenciosos; logs apenas com `QUICKT_DEBUG=1`.
- Flags/env: `--no-copy`, `QUICKT_NO_COPY`.
- Cache de disponibilidade do backend por processo.
- Testes: mock de `wl-copy` (script fake no `PATH`), verificação de que recebe o conteúdo e de que nada aparece em stdout/stderr.

**Critérios de aceite:**
- Execução com `wl-copy` disponível copia o conteúdo sem atrasar a saída.
- Falha do backend não altera exit code nem emite saída.
- `--no-copy` e `QUICKT_NO_COPY=1` suprimem a cópia.
- Nenhum processo filho permanece atrelado após o fim do `quickt`.

---

## Sprint 6 — `update`, `delete` e polimento CLI (1 semana)

**Objetivo:** Completar o CRUD e refinar UX da CLI.

**Entregáveis:**
- `cli/commands/update.ts`: editor pré-preenchido; atualiza `updated_at` só se mudou.
- `ui/ConfirmPrompt.tsx`: `y/N` com default `N`.
- `cli/commands/delete.ts`: confirmação antes de remover.
- `--help` customizado com exemplos.
- Tratamento de SIGINT/SIGTERM em todos os fluxos.
- Mensagens de erro consistentes em stderr.

**Critérios de aceite:**
- Update cancela sem alterar conteúdo/`updated_at`.
- Delete cancela sem remover.
- `quickt --help` lista todos os comandos e exit `0`.
- SIGINT no editor cancela com exit `0`; SIGINT na execução → exit `130`.

---

## Sprint 7 — Testes E2E e hardening (1 semana)

**Objetivo:** Fechar a matriz de testes obrigatórios e estabilizar.

**Entregáveis:**
- Suite E2E completa (§14.4 do SDD) via spawn do binário em pseudo-TTY.
- Testes de isolamento do fluxo de execução (sem UI).
- Testes de caminhos: `XDG_DATA_HOME` definido/indefinido, diretório inexistente.
- Testes de preservação de bytes (hash) em múltiplos cenários.
- Correção de bugs encontrados.
- Relatório de cobertura.

**Critérios de aceite:**
- 100% da matriz §14.4 verde.
- Cobertura global ≥ 80%.
- Nenhum teste flaky (rodar 3× em CI).

---

## Sprint 8 — Empacotamento e distribuição (1 semana)

**Objetivo:** Pacote publicável e instalável globalmente.

**Entregáveis:**
- Configuração final de `package.json` (`bin`, `files`, `engines`, scripts).
- Build limpo em `dist/`, shebang preservado, permissões corretas.
- `README.md` com instalação, uso e variáveis de ambiente.
- `LICENSE`.
- `prepublishOnly` rodando build + testes.
- Teste em **container Linux limpo**: `npm install -g` do tarball local + smoke test.
- `npm pack` validado (conteúdo do tarball conferido).

**Critérios de aceite:**
- `npm pack` gera tarball que instala globalmente em container limpo.
- `quickt --version` funciona após instalação global.
- `better-sqlite3` compila no ambiente limpo.
- Pacote contém apenas `dist/`, `README.md`, `LICENSE`.

---

## Sprint 9 — Buffer / release candidate (1 semana)

**Objetivo:** Absorver atrasos e preparar release.

**Entregáveis:**
- Correção de pendências dos sprints anteriores.
- Revisão final do SDD vs. implementação (checklist §16).
- Teste manual em Wayland e X11.
- Tag `v1.0.0-rc.1` (se publicar em registry de teste) ou release local.
- CHANGELOG inicial.

**Critérios de aceite:**
- Todos os critérios de aceitação do SDD (§16) satisfeitos.
- Nenhum bug conhecido de severidade alta/ média aberto.
- Decisão go/no-go para publicação.

---

## Resumo de dependências e caminho crítico

```
Sprint 0 ──► Sprint 1 ──► Sprint 2 ──► Sprint 3 (crítico)
                              │              │
                              └──► Sprint 4 ◄┘
                                      │
                                      ▼
                                 Sprint 5 ──► Sprint 6 ──► Sprint 7 ──► Sprint 8 ──► Sprint 9
```

**Caminho crítico:** Sprint 3 (editor Ink) e Sprint 5 (clipboard) concentram o maior risco técnico. O Sprint 2 entrega valor cedo (fluxo `add` via stdin + `list` + `view`) e permite validar a arquitetura antes de investir no editor.

**Margem total:** ~15% distribuída como buffer dentro de cada sprint; o Sprint 9 é o buffer de projeto.

---

## Estimativa consolidada

| Métrica | Valor |
|---|---|
| Sprints | 9 (+ Sprint 0 curto) |
| Duração total (1 dev, ~20h/sem) | ~9,5 a 10 semanas |
| Esforço em dias úteis | ~47 dias |
| Maior risco | Sprint 3 (editor Ink) |
| Entrega de valor mais cedo | Fim do Sprint 2 |
| Release candidate | Fim do Sprint 9 |