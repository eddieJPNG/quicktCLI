# Changelog

## 0.1.0 (Release Candidate)

### Added
- SQLite persistence (`better-sqlite3`) with automatic XDG directory initialization (`0700`/`0600`) and idempotent `PRAGMA user_version` migrations.
- Domain validation (`zod`) for quickt identifiers (`^[a-z0-9][a-z0-9_-]*$`, 1–64 chars, reserved names) and typed errors mapped to CLI exit codes (`0`–`6`, `130`).
- Base CLI commands (`add`, `list`, `view`, `update`, `delete`, `--help`, `--version`) via `commander`.
- Interactive Ink multiline editor (`MultilineEditor`) and confirmation prompt (`ConfirmPrompt`) with non-TTY `stdin` fallback.
- Byte-exact `quickt <name>` execution isolated from React/Ink, with fire-and-forget background clipboard copy (`wl-copy` → `xclip` → `xsel`), `--no-copy`, `QUICKT_NO_COPY`, and `QUICKT_CLIPBOARD_CMD`.
- Unit, integration, and E2E test suites via `vitest` and `ink-testing-library`.

