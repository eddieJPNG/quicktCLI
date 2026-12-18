import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const CLI_BIN = path.resolve(process.cwd(), 'dist/cli/index.js');

function runCliProc(
  args: string[],
  env: NodeJS.ProcessEnv,
  input?: string,
) {
  return spawnSync(process.execPath, [CLI_BIN, ...args], {
    env,
    input,
    encoding: 'utf8',
  });
}

describe('CLI E2E (Sprints 0-4)', () => {
  let tmpDir: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quickt-e2e-'));
    env = {
      ...process.env,
      XDG_DATA_HOME: tmpDir,
    };
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('prints version and exits 0', () => {
    const res = runCliProc(['--version'], env);
    expect(res.status).toBe(0);
    expect(res.stdout.trim()).toBe('0.1.0');
  });

  it('handles add (stdin fallback), list, view, and byte-exact exec', () => {
    // Empty list
    const emptyList = runCliProc(['list'], env);
    expect(emptyList.status).toBe(0);
    expect(emptyList.stdout).toBe('');

    // Add multiline content without trailing newline
    const payload = 'SELECT *\nFROM users\nWHERE id = 42;\t-- no newline';
    const addRes = runCliProc(['add', 'sql-user'], env, payload);
    expect(addRes.status).toBe(0);
    expect(addRes.stdout).toBe('');
    expect(addRes.stderr).toContain('saved');

    // Add second item to verify alphabetical sort
    const addRes2 = runCliProc(['add', 'alpha'], env, 'first\n');
    expect(addRes2.status).toBe(0);

    // List
    const listRes = runCliProc(['list'], env);
    expect(listRes.status).toBe(0);
    expect(listRes.stdout).toBe('alpha\nsql-user\n');

    // View
    const viewRes = runCliProc(['view', 'sql-user'], env);
    expect(viewRes.status).toBe(0);
    expect(viewRes.stdout).toContain('name:        sql-user');
    expect(viewRes.stdout).toContain('--- content ---');
    expect(viewRes.stdout).toContain(payload);
    expect(viewRes.stdout).toContain('--- end ---');

    // Exec: byte-for-byte identical (SHA-256)
    const execRes = runCliProc(['sql-user'], env);
    expect(execRes.status).toBe(0);
    expect(execRes.stderr).toBe('');
    const expectedHash = crypto.createHash('sha256').update(payload).digest('hex');
    const actualHash = crypto.createHash('sha256').update(execRes.stdout).digest('hex');
    expect(actualHash).toBe(expectedHash);

    // Exec with --no-copy flag
    const execNoCopy = runCliProc(['--no-copy', 'sql-user'], env);
    expect(execNoCopy.status).toBe(0);
    expect(execNoCopy.stdout).toBe(payload);
  });

  it('returns expected exit codes for invalid, reserved, duplicate, and missing names', () => {
    const invalidRes = runCliProc(['add', 'InvalidName'], env, 'x');
    expect(invalidRes.status).toBe(5);
    expect(invalidRes.stdout).toBe('');

    const reservedRes = runCliProc(['add', 'exec'], env, 'x');
    expect(reservedRes.status).toBe(5);
    expect(reservedRes.stdout).toBe('');

    runCliProc(['add', 'dup-test'], env, 'one');
    const dupRes = runCliProc(['add', 'dup-test'], env, 'two');
    expect(dupRes.status).toBe(4);
    expect(dupRes.stdout).toBe('');

    const missingExec = runCliProc(['nonexistent'], env);
    expect(missingExec.status).toBe(3);
    expect(missingExec.stdout).toBe('');
    expect(missingExec.stderr).toContain('not found');

    const missingView = runCliProc(['view', 'nonexistent'], env);
    expect(missingView.status).toBe(3);
    expect(missingView.stdout).toBe('');
  });

  it('exec flow does not load React or Ink modules', () => {
    const execCompiled = fs.readFileSync(
      path.resolve(process.cwd(), 'dist/cli/commands/exec.js'),
      'utf8',
    );
    expect(execCompiled).not.toMatch(/from ['"].*ui\//);
    expect(execCompiled).not.toMatch(/from ['"](ink|react)['"]/);

    runCliProc(['add', 'iso'], env, 'isolated');
    const res = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `import { runExec } from './dist/cli/commands/exec.js'; runExec('iso');`,
      ],
      { env, encoding: 'utf8' },
    );
    expect(res.status).toBe(0);
    expect(res.stdout).toBe('isolated');
  });

  it('supports update, delete (confirm and cancel), and --help', () => {
    const helpRes = runCliProc(['--help'], env);
    expect(helpRes.status).toBe(0);
    expect(helpRes.stdout).toContain('add');
    expect(helpRes.stdout).toContain('list');
    expect(helpRes.stdout).toContain('view');
    expect(helpRes.stdout).toContain('update');
    expect(helpRes.stdout).toContain('delete');
    expect(helpRes.stdout).toContain('Examples:');

    // Add and update
    runCliProc(['add', 'item'], env, 'v1');
    const updRes = runCliProc(['update', 'item'], env, 'v2\nupdated');
    expect(updRes.status).toBe(0);
    expect(updRes.stderr).toContain('updated');
    expect(runCliProc(['item'], env).stdout).toBe('v2\nupdated');

    // Update nonexistent -> exit 3
    expect(runCliProc(['update', 'nope'], env, 'x').status).toBe(3);

    // Delete cancel -> item kept
    const delCancel = runCliProc(['delete', 'item'], env, 'n\n');
    expect(delCancel.status).toBe(0);
    expect(runCliProc(['list'], env).stdout).toBe('item\n');

    // Delete confirm -> item removed
    const delOk = runCliProc(['delete', 'item'], env, 'y\n');
    expect(delOk.status).toBe(0);
    expect(delOk.stderr).toContain('deleted');
    expect(runCliProc(['list'], env).stdout).toBe('');

    // Delete nonexistent -> exit 3
    expect(runCliProc(['delete', 'nope'], env, 'y\n').status).toBe(3);
  });

  it('copies to wl-copy in background on exec unless --no-copy or QUICKT_NO_COPY=1 is set', async () => {
    const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quickt-bin-'));
    const clipFile = path.join(binDir, 'clip.txt');
    const fakeWlCopy = path.join(binDir, 'wl-copy');
    fs.writeFileSync(fakeWlCopy, `#!/bin/sh\ncat > "${clipFile}"\n`, {
      mode: 0o755,
    });

    try {
      const envWithClip = {
        ...env,
        PATH: `${binDir}:${env.PATH ?? ''}`,
      };
      runCliProc(['add', 'clip-item'], envWithClip, 'clip-payload');

      // Exec triggers background copy
      const execRes = runCliProc(['clip-item'], envWithClip);
      expect(execRes.status).toBe(0);
      expect(execRes.stdout).toBe('clip-payload');
      expect(execRes.stderr).toBe('');
      await new Promise((r) => setTimeout(r, 150));
      expect(fs.readFileSync(clipFile, 'utf8')).toBe('clip-payload');

      // --no-copy suppresses copy
      fs.unlinkSync(clipFile);
      const noCopyFlag = runCliProc(['--no-copy', 'clip-item'], envWithClip);
      expect(noCopyFlag.status).toBe(0);
      expect(noCopyFlag.stdout).toBe('clip-payload');
      await new Promise((r) => setTimeout(r, 100));
      expect(fs.existsSync(clipFile)).toBe(false);

      // QUICKT_NO_COPY=1 suppresses copy
      const noCopyEnv = runCliProc(['clip-item'], {
        ...envWithClip,
        QUICKT_NO_COPY: '1',
      });
      expect(noCopyEnv.status).toBe(0);
      await new Promise((r) => setTimeout(r, 100));
      expect(fs.existsSync(clipFile)).toBe(false);
    } finally {
      fs.rmSync(binDir, { recursive: true, force: true });
    }
  });
});
