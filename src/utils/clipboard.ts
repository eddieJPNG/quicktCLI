import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { logger } from './logger.js';

export interface ClipboardService {
  /**
   * Triggers background clipboard copy. Fire-and-forget; never throws.
   */
  copyInBackground(content: string): void;
}

interface ClipboardCommand {
  cmd: string;
  args: string[];
}

const FALLBACK_COMMANDS: ClipboardCommand[] = [
  { cmd: 'wl-copy', args: [] },
  { cmd: 'xclip', args: ['-selection', 'clipboard'] },
  { cmd: 'xsel', args: ['--clipboard', '--input'] },
];

let cachedCommand: ClipboardCommand | null | undefined;

/**
 * Clears the cached clipboard backend (primarily for testing).
 */
export function resetClipboardCache(): void {
  cachedCommand = undefined;
}

function isExecutableInPath(binName: string): boolean {
  if (path.isAbsolute(binName) || binName.includes(path.sep)) {
    try {
      fs.accessSync(binName, fs.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }

  const pathEnv = process.env.PATH ?? '';
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, binName);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return true;
    } catch {
      // continue searching PATH
    }
  }
  return false;
}

function parseCommandOverride(raw: string): ClipboardCommand | null {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return null;
  }
  return { cmd: parts[0], args: parts.slice(1) };
}

function resolveClipboardCommand(): ClipboardCommand | null {
  const override = process.env.QUICKT_CLIPBOARD_CMD?.trim();
  if (override) {
    return parseCommandOverride(override);
  }

  if (cachedCommand !== undefined) {
    return cachedCommand;
  }

  for (const candidate of FALLBACK_COMMANDS) {
    if (isExecutableInPath(candidate.cmd)) {
      cachedCommand = candidate;
      return cachedCommand;
    }
  }

  cachedCommand = null;
  return null;
}

function isClipboardDisabled(): boolean {
  const envVal = process.env.QUICKT_NO_COPY?.trim().toLowerCase();
  return envVal === '1' || envVal === 'true';
}

/**
 * Default ClipboardService implementation using detached background spawn.
 */
export const clipboardService: ClipboardService = {
  copyInBackground(content: string): void {
    if (isClipboardDisabled()) {
      logger.debug('Clipboard copy skipped via QUICKT_NO_COPY');
      return;
    }

    const resolved = resolveClipboardCommand();
    if (!resolved) {
      logger.debug('No clipboard backend available');
      return;
    }

    try {
      const child = spawn(resolved.cmd, resolved.args, {
        detached: true,
        stdio: ['pipe', 'ignore', 'ignore'],
      });

      child.on('error', (err) => {
        logger.debug('Clipboard process error', {
          cmd: resolved.cmd,
          error: err.message,
        });
      });

      child.on('exit', (code) => {
        logger.debug('Clipboard process exited', {
          cmd: resolved.cmd,
          code,
        });
      });

      if (child.stdin) {
        child.stdin.on('error', () => {
          // Ignore EPIPE if child exits before stdin finishes
        });
        child.stdin.end(content);
      }

      child.unref();
    } catch (err) {
      logger.debug('Failed to spawn clipboard process', {
        cmd: resolved.cmd,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },
};

