#!/usr/bin/env node
/**
 * Antigravity Stop lifecycle hook:
 * Runs frontend/scripts/audit-ui.mjs ONLY when AGENTS.md or frontend/ has local changes,
 * and stops cleanly on continuationActive=true so it can never loop.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

let payload = {};
try {
  const raw = fs.readFileSync(0, 'utf8').trim();
  if (raw) payload = JSON.parse(raw);
} catch {
  // Fail open on unreadable stdin
  process.stdout.write('{}');
  process.exit(0);
}

if (payload.continuationActive === true || payload.terminationReason !== 'NO_TOOL_CALL') {
  process.stdout.write('{}');
  process.exit(0);
}

let status = '';
try {
  status = execFileSync('git', ['status', '--porcelain'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore']
  });
} catch {
  process.stdout.write('{}');
  process.exit(0);
}

const touchesUiOrRules = status
  .split(/\r?\n/)
  .some((line) => /(^|\s)(AGENTS\.md|frontend\/(src|scripts)\/)/.test(line));

if (!touchesUiOrRules) {
  process.stdout.write('{}');
  process.exit(0);
}

try {
  execFileSync(process.execPath, [path.join(repoRoot, 'frontend', 'scripts', 'audit-ui.mjs')], {
    cwd: path.join(repoRoot, 'frontend'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  process.stdout.write('{}');
} catch (err) {
  const out = `${err.stdout || ''}\n${err.stderr || ''}`.trim().slice(0, 1800);
  process.stdout.write(
    JSON.stringify({
      decision: 'continue',
      reason: `Haleta UI audit failed after your edits. Fix these errors before finishing:\n${out}`
    })
  );
}
