import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { collectDir, gitRoot, machineLabel } from '../cli/collect.mjs';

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

test('hostile log records never throw and never turn totals into NaN or strings', async () => {
  const base = tmp();
  const weird = [null, 0, -1, 1e308, '', 'x', [], {}, true, NaN];
  const lines = ['{broken json'];
  for (const v of weird) {
    lines.push(JSON.stringify({ type: 'user', sessionId: 's1', timestamp: v, cwd: v, permissionMode: v, message: v }));
    lines.push(
      JSON.stringify({
        type: 'assistant',
        sessionId: 's1',
        timestamp: '2026-05-01T10:00:00Z',
        cwd: v,
        effort: v,
        message: { id: String(Math.random()), model: 'claude-opus-4-5', usage: { input_tokens: v, output_tokens: v, cache_creation: v }, content: [v, { type: 'tool_use', id: v, name: v, input: v }, { type: 'text', text: v }] },
      }),
    );
    lines.push(JSON.stringify({ type: 'cost-state', sessionId: 's1', totalCostUSD: v, totalLinesAdded: v }));
  }
  write(path.join(base, 'projects', 'p', 'a.jsonl'), lines.join('\n'));
  const { sessions, stats } = await collectDir(base, 'test');
  assert.equal(stats.badLines, 1);
  const json = JSON.stringify(sessions);
  assert.doesNotMatch(json, /null|NaN|Infinity/);
  for (const u of Object.values(sessions.s1.usage)) for (const v of Object.values(u)) assert.equal(typeof v, 'number');
  fs.rmSync(base, { recursive: true, force: true });
});

test('a file that cannot be read is skipped, the others are still read', async () => {
  const base = tmp();
  const files = ['a', 'b'].map((n) => path.join(base, 'projects', 'p', `${n}.jsonl`));
  for (const f of files) write(f, JSON.stringify({ type: 'user', sessionId: path.basename(f), timestamp: '2026-05-01T10:00:00Z', message: { content: 'hi' } }));
  // After the first file is read, the other one vanishes, as if deleted mid-scan.
  const { sessions, stats } = await collectDir(base, 'test', (done) => {
    if (done === 1) for (const f of files) fs.rmSync(f, { force: true });
  });
  assert.equal(stats.badFiles, 1);
  assert.equal(Object.keys(sessions).length, 1);
  fs.rmSync(base, { recursive: true, force: true });
});

test('nothing exported names the machine or holds an absolute path', async () => {
  const base = tmp();
  const project = path.join(base, 'work', 'my-app');
  write(path.join(project, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  const records = [
    { type: 'user', sessionId: 's', cwd: project, timestamp: '2026-05-01T10:00:00Z', message: { content: 'hi' } },
    { type: 'assistant', sessionId: 's', cwd: project, timestamp: '2026-05-01T10:01:00Z', message: { id: 'm', model: 'claude-opus-4-5', usage: { output_tokens: 5 }, content: [{ type: 'tool_use', id: 't', name: 'Edit', input: { file_path: path.join(project, 'a.ts'), old_string: 'a', new_string: 'b' } }] } },
  ];
  write(path.join(base, 'cfg', 'projects', 'p', 's.jsonl'), records.map((r) => JSON.stringify(r)).join('\n'));
  const { sessions, repoRoots } = await collectDir(path.join(base, 'cfg'), machineLabel('my-laptop'));
  const json = JSON.stringify(sessions);
  // The path as it would appear inside JSON (backslashes escaped on Windows).
  assert.ok(!json.includes(JSON.stringify(base).slice(1, -1)), 'no absolute path in the sessions');
  assert.ok(!json.includes('my-laptop'));
  assert.equal(sessions.s.project, 'my-app');
  assert.deepEqual([...repoRoots], [project]);
  assert.match(machineLabel('my-laptop'), /^machine-[0-9a-f]{6}$/);
  assert.equal(machineLabel('My-Laptop'), machineLabel('my-laptop'));
  fs.rmSync(base, { recursive: true, force: true });
});
