import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clipboardService,
  resetClipboardCache,
} from '../../src/utils/clipboard.js';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('clipboardService', () => {
  let tmpDir: string;
  const origPath = process.env.PATH;
  const origNoCopy = process.env.QUICKT_NO_COPY;
  const origCmd = process.env.QUICKT_CLIPBOARD_CMD;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quickt-cb-'));
    resetClipboardCache();
    delete process.env.QUICKT_NO_COPY;
    delete process.env.QUICKT_CLIPBOARD_CMD;
  });

  afterEach(() => {
    process.env.PATH = origPath;
    if (origNoCopy === undefined) delete process.env.QUICKT_NO_COPY;
    else process.env.QUICKT_NO_COPY = origNoCopy;
    if (origCmd === undefined) delete process.env.QUICKT_CLIPBOARD_CMD;
    else process.env.QUICKT_CLIPBOARD_CMD = origCmd;
    resetClipboardCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('spawns wl-copy from PATH in background and pipes exact content', async () => {
    const outFile = path.join(tmpDir, 'copied.txt');
    const fakeWlCopy = path.join(tmpDir, 'wl-copy');
    fs.writeFileSync(
      fakeWlCopy,
      `#!/bin/sh\ncat > "${outFile}"\n`,
      { mode: 0o755 },
    );
    process.env.PATH = `${tmpDir}:${origPath ?? ''}`;

    clipboardService.copyInBackground('secret\nmultiline\tcontent');
    await wait(150);

    expect(fs.readFileSync(outFile, 'utf8')).toBe('secret\nmultiline\tcontent');
  });

  it('skips copy when QUICKT_NO_COPY=1', async () => {
    const outFile = path.join(tmpDir, 'copied.txt');
    const fakeWlCopy = path.join(tmpDir, 'wl-copy');
    fs.writeFileSync(
      fakeWlCopy,
      `#!/bin/sh\ncat > "${outFile}"\n`,
      { mode: 0o755 },
    );
    process.env.PATH = `${tmpDir}:${origPath ?? ''}`;
    process.env.QUICKT_NO_COPY = '1';

    clipboardService.copyInBackground('should-not-copy');
    await wait(100);

    expect(fs.existsSync(outFile)).toBe(false);
  });

  it('uses QUICKT_CLIPBOARD_CMD override when provided', async () => {
    const outFile = path.join(tmpDir, 'override.txt');
    const fakeCmd = path.join(tmpDir, 'my-clip');
    fs.writeFileSync(
      fakeCmd,
      `#!/bin/sh\ncat > "${outFile}"\n`,
      { mode: 0o755 },
    );
    process.env.QUICKT_CLIPBOARD_CMD = `${fakeCmd} --custom-flag`;

    clipboardService.copyInBackground('override-data');
    await wait(150);

    expect(fs.readFileSync(outFile, 'utf8')).toBe('override-data');
  });

  it('fails silently when no clipboard backend exists in PATH', () => {
    process.env.PATH = tmpDir; // empty dir with no clipboard tools
    expect(() => clipboardService.copyInBackground('no-backend')).not.toThrow();
  });
});

