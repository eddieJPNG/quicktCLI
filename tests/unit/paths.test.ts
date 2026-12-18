import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getDataDir, getDatabasePath } from '../../src/utils/paths.js';

describe('paths', () => {
  const originalXdg = process.env.XDG_DATA_HOME;

  afterEach(() => {
    if (originalXdg === undefined) {
      delete process.env.XDG_DATA_HOME;
    } else {
      process.env.XDG_DATA_HOME = originalXdg;
    }
  });

  it('uses XDG_DATA_HOME when set and non-empty', () => {
    process.env.XDG_DATA_HOME = '/tmp/custom-xdg';
    expect(getDataDir()).toBe('/tmp/custom-xdg/quicktcli');
    expect(getDatabasePath()).toBe('/tmp/custom-xdg/quicktcli/quickt.db');
  });

  it('falls back to ~/.local/share/quicktcli when XDG_DATA_HOME is unset or blank', () => {
    delete process.env.XDG_DATA_HOME;
    expect(getDataDir()).toBe(path.join(os.homedir(), '.local', 'share', 'quicktcli'));

    process.env.XDG_DATA_HOME = '   ';
    expect(getDataDir()).toBe(path.join(os.homedir(), '.local', 'share', 'quicktcli'));
  });
});

