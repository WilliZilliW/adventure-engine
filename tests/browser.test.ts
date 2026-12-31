import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
// @ts-expect-error -- a tool of Node, without types
import { begun } from '../tools/browser.mjs';

const folder = mkdtempSync(join(tmpdir(), 'no-browser-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** Something that is started like a browser and is none. */
const program = (name: string, script: string): string => {
  const file = join(folder, name);
  writeFileSync(file, `#!/bin/sh\n${script}\n`);
  chmodSync(file, 0o755);
  return file;
};

describe.skipIf(process.platform === 'win32')('a browser for the checks', () => {
  it('gets another try if it is stuck before it has said a word', async () => {
    const been = join(folder, 'been');
    const late = program(
      'late',
      `if [ -e '${been}' ]; then echo 'DevTools listening on ws://127.0.0.1:1/x' >&2; fi\ntouch '${been}'\nexec sleep 20`,
    );
    const { chrome, address, profile } = await begun(late, [], 1500);
    expect(address).toBe('ws://127.0.0.1:1/x');
    chrome.kill('SIGKILL');
    rmSync(profile, { recursive: true, force: true });
    expect(existsSync(been)).toBe(true);
  }, 15_000);

  it('is given up in the end, and one that has stopped at once', async () => {
    await expect(begun(program('silent', 'exec sleep 20'), [], 300, 2)).rejects.toThrow(/not said a word/);
    await expect(begun(program('broken', 'echo broken >&2; exit 1'), [], 5000)).rejects.toThrow(
      /stopped: broken/,
    );
  }, 15_000);
});
