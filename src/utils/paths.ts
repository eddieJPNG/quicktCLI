import os from 'node:os';
import path from 'node:path';

const APP_DIR_NAME = 'quicktcli';
const DB_FILE_NAME = 'quickt.db';

/**
 * Resolves the XDG-compliant data directory for quicktCLI.
 */
export function getDataDir(): string {
  const xdgDataHome = process.env.XDG_DATA_HOME?.trim();
  const baseDir = xdgDataHome || path.join(os.homedir(), '.local', 'share');
  return path.join(baseDir, APP_DIR_NAME);
}

/**
 * Resolves the full path to the SQLite database file.
 */
export function getDatabasePath(): string {
  return path.join(getDataDir(), DB_FILE_NAME);
}

