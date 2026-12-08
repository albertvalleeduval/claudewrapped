import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { gitRoot } from '../cli/collect.mjs';

const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cy-collect-')));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

test('a file in a linked worktree belongs to the main repository', () => {
  const base = tmp();
  const main = path.join(base, 'my-app');
  const wt = path.join(main, '.claude', 'worktrees', 'feature-x');
  write(path.join(main, '.git', 'worktrees', 'feature-x', 'commondir'), '../..\n');
  write(path.join(wt, '.git'), `gitdir: ${path.join(main, '.git', 'worktrees', 'feature-x')}\n`);
  write(path.join(wt, 'src', 'a.ts'), '');
  assert.equal(gitRoot(path.join(wt, 'src', 'a.ts')), main);
  assert.equal(gitRoot(path.join(main, 'README.md')), main);
  fs.rmSync(base, { recursive: true, force: true });
});

test('a submodule keeps its own folder', () => {
  const base = tmp();
  const sub = path.join(base, 'super', 'vendor', 'lib');
  fs.mkdirSync(path.join(base, 'super', '.git', 'modules', 'lib'), { recursive: true });
  write(path.join(sub, '.git'), 'gitdir: ../../.git/modules/lib\n');
  write(path.join(sub, 'index.js'), '');
  assert.equal(gitRoot(path.join(sub, 'index.js')), sub);
  fs.rmSync(base, { recursive: true, force: true });
});
