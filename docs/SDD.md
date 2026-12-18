# SDD — quicktCLI (Software Design Document)

**Versão:** 1.0
**Status:** Aprovado para implementação
**Base:** Pré-SDD quicktCLI v1.0
**Tipo:** Aplicação CLI
**Plataforma alvo:** Linux
**Runtime:** Node.js (LTS ≥ 20)

---

## 1. Introdução e objetivos

Este SDD refina o Pré-SDD do **quicktCLI** e adiciona um requisito novo ao MVP: **toda execução de quickt deve, além de imprimir o conteúdo em stdout, copiá-lo para a área de transferência em background**, sem mensagens visíveis e sem interferir na latência ou na pureza do stdout.

Objetivos:

1. Entregar um pacote NPM instalável globalmente (`quicktcli`) com binário `quickt`.
2. Persistência local em SQLite com inicialização automática.
3. Execução de quickts com saída **byte-a-byte idêntica** ao conteúdo armazenado, segura para pipes/redirecionamento.
4. Cópia silenciosa e assíncrona para o clipboard via `wl-copy` (primário), com fallback opcional.
5. Arquitetura modular e testável, pronta para evolução pós-MVP.

---

## 2. Escopo

### 2.1 Dentro do escopo (MVP)

- CRUD completo de quickts via CLI.
- Editor multilinha interativo em Ink.
- Execução com stdout limpo + cópia em background para clipboard.
- Persistência SQLite respeitando `XDG_DATA_HOME`.
- Pacote NPM com binário global.
- Testes automatizados dos fluxos principais.

### 2.2 Fora do escopo (MVP)

- Sincronização em nuvem, compartilhamento, autenticação.
- Categorias, tags, variáveis/placeholders, histórico de execução.
- Aliases reais de shell, integração direta com agentes de IA.
- Interface gráfica externa.
- Suporte multiplataforma garantido (macOS/Windows).
- Sincronização bidirecional com o clipboard (ler clipboard).

---

## 3. Glossário

| Termo | Definição |
|---|---|
| **quickt** | Identificador único associado a um conteúdo textual multilinha. |
| **Execução** | Ato de imprimir o conteúdo de um quickt em stdout e copiá-lo ao clipboard. |
| **Editor Ink** | Componente interativo multilinha para entrada de conteúdo. |
| **Clipboard backend** | Programa externo usado para copiar (`wl-copy`, `xclip`, `xsel`). |

---

## 4. Arquitetura geral

### 4.1 Camadas

```
┌──────────────────────────────────────────────┐
│ CLI (Commander)                              │
│  - parsing, roteamento, --help, --version    │
└───────────────┬──────────────────────────────┘
                │
┌───────────────▼──────────────────────────────┐
│ Core (serviços de domínio)                   │
│  - QuicktService: add/exec/list/view/…       │
│  - Validação (Zod), regras de negócio        │
└───────┬───────────────────────┬──────────────┘
        │                       │
┌───────▼───────────┐   ┌───────▼──────────────┐
│ Database          │   │ UI (Ink)             │
│ - conexão         │   │ - Editor multilinha  │
│ - migrations      │   │ - Diálogos           │
│ - repositório     │   └──────────────────────┘
└───────────────────┘
        │
┌───────▼──────────────────────────────────────┐
│ Utils                                        │
│ - paths (XDG), validações, erros tipados     │
│ - ClipboardService (spawn wl-copy)           │
└──────────────────────────────────────────────┘
```

### 4.2 Estrutura de diretórios proposta

```
quicktcli/
├── src/
│   ├── cli/
│   │   ├── index.ts           # entry point com shebang
│   │   ├── commands/
│   │   │   ├── add.ts
│   │   │   ├── exec.ts
│   │   │   ├── list.ts
│   │   │   ├── view.ts
│   │   │   ├── update.ts
│   │   │   └── delete.ts
│   │   └── routing.ts         # resolução de nome reservado vs. execução
│   ├── core/
│   │   ├── quickt-service.ts
│   │   ├── validators.ts      # Zod schemas
│   │   └── errors.ts          # taxonomia de erros
│   ├── database/
│   │   ├── connection.ts
│   │   ├── migrations/
│   │   └── quickt-repository.ts
│   ├── ui/
│   │   ├── MultilineEditor.tsx
│   │   ├── ConfirmPrompt.tsx
│   │   └── App.tsx
│   └── utils/
│       ├── paths.ts
│       ├── clipboard.ts
│       └── logger.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

### 4.3 Princípio de isolamento

O comando `quickt <name>` **não pode** importar nem inicializar nada de `ui/` nem do React/Ink. A camada CLI de execução chama diretamente `QuicktService.getByName` e o `ClipboardService`.

---

## 5. Requisitos funcionais

### 5.1 RF-CLI-01 — `quickt add <name>`

- Valida `<name>` (ver §6).
- Verifica duplicidade; se existir, retorna erro de conflito (exit 4).
- Inicia editor Ink multilinha (vazio).
- Persiste **somente** após confirmação explícita (Ctrl+S ou Ctrl+D).
- Esc ou Ctrl+C cancela sem persistir (exit 0, sem mensagem de erro).
- Após sucesso, imprime mensagem curta em **stderr** (não polui stdout).

### 5.2 RF-CLI-02 — `quickt <name>` (execução)

Comportamento obrigatório, na ordem:

1. Recuperar conteúdo do SQLite.
2. **Escrever o conteúdo em stdout com `process.stdout.write`, sem adicionar ou remover bytes.**
3. **Disparar assíncronamente a cópia para o clipboard** (ver §10).
4. Retornar `0`.

Restrições:

- Não renderizar nenhum componente Ink.
- Não adicionar prefixos, sufixos, cabeçalhos, cores ou quebras de linha extras.
- Preservar integralmente `\n`, espaços e tabs.
- Funcionar com `>`, `>>`, `|`, `$(...)` e `xargs`.
- Se o quickt não existir: **nenhuma saída em stdout**, mensagem em stderr, exit code `3`.
- A cópia ao clipboard **não bloqueia** a saída e não altera o exit code em caso de falha.

### 5.3 RF-CLI-03 — `quickt list`

- Imprime os nomes em stdout, **um por linha**, ordenados alfabeticamente (`ORDER BY name ASC`).
- Saída limpa, sem cabeçalho, segura para pipes.
- Saída vazia se não houver registros (exit 0).

### 5.4 RF-CLI-04 — `quickt view <name>`

Saída legível (não pipe-friendly por design):

```
name:        <name>
created_at:  <ISO8601 UTC>
updated_at:  <ISO8601 UTC>
--- content ---
<conteúdo integral, preservado>
--- end ---
```

- Exit `3` se não existir.

### 5.5 RF-CLI-05 — `quickt update <name>`

- Abre editor Ink **pré-preenchido** com o conteúdo atual.
- Confirmação explícita persiste; cancelamento descarta.
- Atualiza `updated_at` apenas em caso de mudança efetiva.
- Exit `3` se não existir.

### 5.6 RF-CLI-06 — `quickt delete <name>`

- Abre diálogo Ink de confirmação (`y/N`).
- Só remove após confirmação explícita.
- Exit `3` se não existir; exit `0` em cancelamento.

### 5.7 RF-CLI-07 — `quickt --help` / `quickt --version`

- Comportamento padrão do Commander.
- `--help` sai com exit `0`; `--version` imprime a versão do `package.json` e sai com `0`.

### 5.8 RF-CB-01 — Cópia para clipboard na execução (NOVO)

- Toda execução de `quickt <name>` dispara cópia silenciosa do **mesmo conteúdo** impresso em stdout.
- Backend primário: `wl-copy`.
- Estratégia: **fire-and-forget**, destacada do processo principal.
- Nenhuma saída visível (stdout ou stderr) em caso de sucesso **ou** falha.
- Falhas não afetam o exit code da execução.
- Desabilitável via `--no-copy` e via `QUICKT_NO_COPY=1`.

Detalhes na §10.

---

## 6. Regras de negócio — identificadores

### 6.1 Padrão

```
^[a-z0-9][a-z0-9_-]*$
```

- Apenas minúsculas `a-z`, dígitos `0-9`, hífen `-` e underscore `_`.
- Deve iniciar com letra ou dígito.
- Comprimento: **1 a 64 caracteres**.
- Sem espaços, sem acentos, sem caracteres especiais adicionais.

### 6.2 Nomes reservados

Não podem ser usados como quickt:

```
add, list, view, update, delete, help, version, exec
```

Também reservado: qualquer token iniciado por `-` (interpretado como flag).

### 6.3 Duplicidade

Unicidade garantida por `UNIQUE` no banco e checagem prévia no serviço (mensagem amigável antes de tentar o INSERT).

---

## 7. Modelo de dados

### 7.1 Schema

```sql
CREATE TABLE IF NOT EXISTS quickts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT UNIQUE NOT NULL,
  content    TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quickts_name ON quickts(name);
```

- `created_at` e `updated_at` armazenados em **ISO 8601 UTC** (`new Date().toISOString()`).
- `content` armazenado sem transformação (preservação integral).

### 7.2 Migrations

- Versão do schema controlada via `PRAGMA user_version`.
- MVP: `user_version = 1`.
- Migrations executadas na inicialização, de forma idempotente e transacional.
- Pós-MVP: cada migration em arquivo numerado.

### 7.3 Localização do banco

Ordem de resolução:

1. `XDG_DATA_HOME` (se definido e não vazio) → `$XDG_DATA_HOME/quicktcli/quickt.db`
2. Senão → `~/.local/share/quicktcli/quickt.db`

A inicialização:

- Cria o diretório com `mkdir -p` (recursivo).
- Aplica permissões `0700` no diretório e `0600` no arquivo, quando possível.
- Abre o banco, aplica migrations e cria schema.

---

## 8. Contratos de interface

### 8.1 Streams

| Stream | Uso |
|---|---|
| `stdout` | Apenas conteúdo do quickt (execução) e saídas de `list`, `view`, `--help`, `--version`. |
| `stderr` | Mensagens de erro, confirmações, prompts não interativos. |

Nenhum log de debug deve ir a `stdout`.

### 8.2 Exit codes

| Código | Significado |
|---|---|
| `0` | Sucesso (inclui cancelamento pelo usuário em fluxos interativos). |
| `1` | Erro genérico / inesperado. |
| `2` | Erro de uso (argumentos inválidos, comando desconhecido). |
| `3` | Quickt não encontrado. |
| `4` | Conflito (nome já existe). |
| `5` | Erro de validação (nome inválido, reservado). |
| `6` | Erro de I/O ou banco de dados. |
| `130` | Interrompido por SIGINT em contexto não interativo. |

### 8.3 Roteamento de comando

- O Commander registra subcomandos explícitos (`add`, `list`, `view`, `update`, `delete`).
- Um comando **default** (`program.action`) trata `quickt <name>` como execução.
- Se `argv[2]` não casar com subcomando conhecido e não iniciar com `-`, é tratado como nome de quickt.
- Nomes reservados (§6.2) nunca caem no default por definição.

---

## 9. Módulo UI (Ink)

### 9.1 `MultilineEditor`

Componente customizado (Ink não possui editor multilinha nativo).

**Keybindings:**

| Tecla | Ação |
|---|---|
| Caractere imprimível | Insere no cursor |
| `Enter` | Nova linha |
| `Backspace` | Remove caractere anterior |
| `← / →` | Move cursor horizontal |
| `↑ / ↓` | Move cursor entre linhas (preserva coluna quando possível) |
| `Ctrl+S` / `Ctrl+D` | Confirma e retorna conteúdo |
| `Esc` / `Ctrl+C` | Cancela |

**Modos:**

- `add`: inicia vazio.
- `update`: inicia com o conteúdo atual pré-preenchido.

**Saída:** o componente retorna `{ confirmed: boolean; content: string }`. Persistência somente quando `confirmed === true`.

### 9.2 `ConfirmPrompt`

- Diálogo binário `y/N`.
- Default `N`.
- Retorna `boolean`.

### 9.3 Ciclo de vida

- Renderizado com `render()` de `ink`, montado via `waitUntilExit()`.
- Ao encerrar, restaura cursor/terminal (`cleanup` do Ink).
- Nunca é carregado no fluxo de execução (`quickt <name>`).

---

## 10. Módulo Clipboard (NOVO — detalhamento)

### 10.1 Objetivo

Copiar o conteúdo executado para o clipboard do sistema de forma **transparente, rápida e assíncrona**, sem poluir o terminal.

### 10.2 Contrato

```ts
interface ClipboardService {
  /**
   * Dispara cópia em background. Não retorna promessa aguardável pelo
   * fluxo principal. Nunca lança exceções para o chamador.
   */
  copyInBackground(content: string): void;
}
```

### 10.3 Comportamento

1. **Se desabilitado** (`--no-copy` ou `QUICKT_NO_COPY=1` ou `QUICKT_NO_COPY=true`), retorna imediatamente.
2. Resolve o comando de clipboard:
   - `QUICKT_CLIPBOARD_CMD` (override explícito), se definido.
   - Caso contrário, cadeia de fallback: `wl-copy` → `xclip -selection clipboard` → `xsel --clipboard --input`.
3. Faz `spawn(cmd, args, { detached: true, stdio: ['pipe', 'ignore', 'ignore'] })`.
4. Escreve `content` no `stdin` do filho e fecha o stream.
5. Chama `child.unref()` para desacoplar do processo pai.
6. Registra listeners `'error'` e `'exit'` que **não emitem saída** (apenas `logger.debug` se `QUICKT_DEBUG=1`).

### 10.4 Garantias

- **Não bloqueia** a escrita em stdout nem o término do processo `quickt`.
- **Não altera** exit code da execução.
- **Não emite** nada em stdout/stderr em condição normal.
- **Não loga** o conteúdo copiado (possíveis segredos), mesmo em debug.
- A cópia é feita **após** a escrita em stdout, garantindo que a saída nunca seja atrasada pela cópia.

### 10.5 Fluxo (execução)

```
1. content = repo.getByName(name)
2. process.stdout.write(content)      // síncrono, sem alterações
3. clipboard.copyInBackground(content) // fire-and-forget
4. return 0
```

### 10.6 Notas de compatibilidade

- `wl-copy` (Wayland) forka e permanece em background como dono do clipboard; por isso o `unref()` e o `detached: true` são obrigatórios.
- Se `WAYLAND_DISPLAY` estiver ausente e `wl-copy` falhar, a cadeia de fallback tenta X11 (`xclip`, `xsel`).
- A detecção de disponibilidade é feita **na primeira chamada** e cacheada por processo (sem bloquear).
- Em ambiente sem backend algum, a cópia falha silenciosamente sem afetar a execução.

### 10.7 Configuração

| Variável / flag | Efeito |
|---|---|
| `--no-copy` | Desabilita cópia para a execução corrente. |
| `QUICKT_NO_COPY=1` | Desabilita cópia globalmente. |
| `QUICKT_CLIPBOARD_CMD` | Sobrescreve o comando de clipboard (ex.: `wl-copy --type text/plain`). |
| `QUICKT_DEBUG=1` | Habilita logs internos em stderr (sem conteúdo do quickt). |

### 10.8 Segurança

- Conteúdo pode conter segredos → **jamais** persistir em logs.
- O clipboard é populado apenas localmente (nenhuma rede envolvida).
- Nenhum arquivo temporário é criado para transferir conteúdo.

---

## 11. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF01 | Funcionar em distribuições Linux (Wayland e X11). |
| RNF02 | Persistência exclusivamente local. |
| RNF03 | Latência de execução < 100 ms para quickts típicos (excluindo cópia em background). |
| RNF04 | Independência de emulador de terminal para o fluxo de execução. |
| RNF05 | Interface interativa via Ink + React. |
| RNF06 | Instalação global via NPM. |
| RNF07 | Preservação integral do conteúdo (sem normalização de EOL, sem trim). |
| RNF08 | Arquitetura pronta para publicação no NPM. |
| RNF09 | Tratamento adequado de erros e interrupções (SIGINT/SIGTERM). |
| RNF10 | Isolamento de dados em `~/.local/share/quicktcli` (ou `XDG_DATA_HOME`). |
| RNF11 | Cópia para clipboard nunca deve impactar o tempo de resposta percebido da execução. |
| RNF12 | Nenhum output espúrio em stdout em qualquer cenário de execução. |

---

## 12. Tratamento de erros

- Erros tipados em `core/errors.ts` (`QuicktNotFoundError`, `NameConflictError`, `ValidationError`, `DatabaseError`).
- CLI mapeia erros tipados para exit codes (§8.2) e mensagens em stderr.
- Erros inesperados: mensagem genérica + exit `1`; stack trace apenas com `QUICKT_DEBUG=1`.
- SIGINT durante execução: saída parcial permitida, exit `130`.
- SIGINT durante editor Ink: tratado como cancelamento (exit `0`).
- Erros de spawn no clipboard: absorvidos (nunca propagados).

---

## 13. Build e distribuição

### 13.1 `package.json` (pontos essenciais)

- `"name": "quicktcli"`
- `"bin": { "quickt": "dist/cli/index.js" }`
- `"main": "dist/index.js"`
- `"files": ["dist", "README.md", "LICENSE"]`
- Scripts:
  - `build`: `tsc`
  - `dev`: `tsx src/cli/index.ts`
  - `test`: `vitest run`
  - `test:watch`: `vitest`
  - `prepublishOnly`: `npm run build && npm test`
- `engines.node`: `>=20`
- Dependências de runtime: `commander`, `ink`, `react`, `better-sqlite3`, `zod`.
- Dependências de dev: `typescript`, `vitest`, `@types/*`, `tsx`.

### 13.2 Entry point

`src/cli/index.ts` inicia com:

```ts
#!/usr/bin/env node
```

O `tsc` preserva o shebang. O arquivo compilado em `dist/cli/index.js` deve ter permissão de execução (garantida pelo `bin` do NPM).

### 13.3 Dependência nativa

- `better-sqlite3` requer build nativo; testar em ambiente Linux limpo.
- Alternativa de mitigação (pós-MVP): `node:sqlite` nativo (Node ≥ 22).

### 13.4 Instalação

```bash
npm install -g quicktcli
quickt --version
```

---

## 14. Testes

### 14.1 Unitários (Vitest)

- Validação de identificadores (regex, reservados, comprimento).
- `QuicktService`: CRUD, conflito, atualização de `updated_at`.
- `paths`: resolução de `XDG_DATA_HOME`.
- `ClipboardService`: parse do `QUICKT_CLIPBOARD_CMD`, `--no-copy`, ausência de backend.
- Repositório: unicidade, ordenação.

### 14.2 Integração

- Banco em diretório temporário (`XDG_DATA_HOME` isolado).
- Migrations idempotentes.
- Fluxo completo: `add` → `view` → `update` → `exec` → `delete`.
- Verificar que `exec` não importa UI (checagem de módulos carregados ou teste com mock).

### 14.3 E2E (spawn do binário)

- `quickt add` com input simulado em pseudo-TTY.
- `quickt name` com:
  - conteúdo sem trailing newline → stdout idêntico.
  - conteúdo com múltiplas linhas → stdout idêntico.
  - `quickt name | wc -c` → contagem exata.
  - `quickt name > arquivo` → bytes idênticos.
- `quickt inexistente` → exit `3`, stdout vazio.
- Clipboard: mock de `wl-copy` (script fake no `PATH`) confirmando que recebe o conteúdo **sem** aparecer em stdout/stderr.

### 14.4 Matriz mínima de testes obrigatórios

| Cenário | Esperado |
|---|---|
| add nome válido | Registro criado |
| add nome inválido | exit 5 |
| add nome reservado | exit 5 |
| add duplicado | exit 4 |
| exec existente | stdout exato, exit 0, clipboard acionado |
| exec inexistente | stdout vazio, exit 3 |
| exec com `--no-copy` | clipboard não acionado |
| exec com `QUICKT_NO_COPY=1` | clipboard não acionado |
| update confirma | conteúdo e `updated_at` alterados |
| update cancela | conteúdo inalterado |
| delete confirma | registro removido |
| delete cancela | registro mantido |
| list vazio | stdout vazio, exit 0 |
| list com N itens | N linhas ordenadas |

---

## 15. Configuração (resumo)

| Origem | Chave | Efeito |
|---|---|---|
| Env | `XDG_DATA_HOME` | Base do diretório de dados. |
| Env | `QUICKT_NO_COPY` | Desabilita clipboard. |
| Env | `QUICKT_CLIPBOARD_CMD` | Override do comando de clipboard. |
| Env | `QUICKT_DEBUG` | Logs internos em stderr. |
| Flag | `--no-copy` | Desabilita clipboard na execução corrente. |

---

## 16. Critérios de aceitação

O MVP será considerado pronto quando:

1. `npm install -g quicktcli` funcionar em Linux limpo.
2. `quickt add <name>` permitir conteúdo multilinha com confirmação explícita.
3. `quickt <name>` imprimir bytes idênticos ao armazenado (verificado por hash/diff).
4. `quickt <name>` copiar o conteúdo ao clipboard via `wl-copy` em background, sem saída visível.
5. Falha do clipboard não alterar exit code nem atrasar a saída.
6. CRUD completo funcionar e persistir entre sessões.
7. Funcionar independentemente do diretório atual.
8. Identificadores inválidos e reservados retornarem exit codes apropriados.
9. Conjunto de testes de §14.4 passar em CI.
10. Nenhum output espúrio em stdout em qualquer fluxo de execução.

---

## 17. Riscos e mitigações

| Risco | Mitigação |
|---|---|
| `better-sqlite3` falhar em build nativo | Testar em container limpo; documentar pré-requisitos; avaliar `node:sqlite` no pós-MVP. |
| Ausência de `wl-copy` (X11 puro) | Fallback para `xclip` / `xsel`; falha silenciosa. |
| `wl-copy` permanecer como processo filho | `detached: true` + `unref()`; testar com `ps` em CI. |
| Conteúdo com segredos vazar via log | Nunca logar `content`; `QUICKT_DEBUG` restrito a metadados. |
| Editor Ink com problemas em terminais limitados | Fallback para entrada via stdin quando `stdout` não é TTY (documentado pós-MVP). |
| Colisão entre nome de quickt e subcomando | Lista de reservados + regra de roteamento explícita (§8.3). |

---

## 18. Pós-MVP (roadmap sugerido)

- `quickt list --json`.
- Leitura de clipboard (`quickt paste <name>`).
- Categorias e tags.
- Variáveis/placeholders.
- Alias de shell nativo opcional.
- Suporte macOS (`pbcopy`) e Windows (`clip`).
- Migração para `node:sqlite` quando estável.

---

**Fim do SDD.**