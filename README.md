# quicktCLI

`quicktCLI` is a Node.js/TypeScript command-line tool for storing and running named multiline text snippets (`quickts`). Running `quickt <name>` prints the exact stored bytes to `stdout` and silently copies the content to the clipboard in the background (`wl-copy`, with `xclip`/`xsel` fallback).

## Requirements

- Linux (Wayland or X11)
- Node.js `>= 20`
- Optional clipboard backend: `wl-copy` (Wayland), `xclip`, or `xsel`

## Installation

```bash
npm install -g quicktcli
quickt --version
```

## Usage

```bash
quickt add <name>          # Open interactive multiline editor (or read stdin if piped)
quickt <name>              # Print snippet to stdout and copy to clipboard in background
quickt <name> --no-copy    # Print snippet to stdout without copying to clipboard
quickt list                # List all snippet names alphabetically
quickt view <name>         # Show snippet metadata and content
quickt update <name>       # Edit an existing snippet
quickt delete <name>       # Delete a snippet after confirmation
```

### Editor Keybindings

- `Enter`: New line
- `Backspace`: Delete character / join lines
- `Arrow keys`: Move cursor
- `Ctrl+S` / `Ctrl+D`: Save and exit
- `Esc` / `Ctrl+C`: Cancel without saving

## Environment Variables

| Variable | Effect |
|---|---|
| `XDG_DATA_HOME` | Base directory for SQLite database (`$XDG_DATA_HOME/quicktcli/quickt.db`, defaults to `~/.local/share/quicktcli/quickt.db`). |
| `QUICKT_NO_COPY` | Set to `1` or `true` to disable background clipboard copy globally. |
| `QUICKT_CLIPBOARD_CMD` | Override the clipboard command (e.g. `wl-copy --type text/plain`). |
| `QUICKT_DEBUG` | Set to `1` to enable internal debug logs on `stderr` (never logs snippet content). |

## License

MIT — see [LICENSE](LICENSE).
