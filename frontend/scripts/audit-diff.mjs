#!/usr/bin/env node
/**
 * Haleta ERP Incoming-Diff & Skill-Conflict Audit (Read-Only)
 * Run via: npm run audit:diff -- [incomingRef] [--base <ref>]
 *
 * Defaults to incomingRef = "origin/dev" and base = git merge-base HEAD <incomingRef>.
 * Safe to run BEFORE merging/pulling: reads incoming files directly via `git show`.
 *
 * What it checks:
 *   1. Rule, skill, token, catalog & shared-component changes between base and incomingRef
 *   2. 3-way SKILL.md version comparison (base vs HEAD vs incomingRef) + BOTH_CHANGED flags
 *   3. Hard audit-ui.mjs rules strictly on incoming changed files
 *   4. Newly added ratchet debt (raw <input>, bare hex, .font-mono, off-scale fonts) on `+` lines
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(frontendDir, '..');

function git(args, { allowFail = false } = {}) {
  try {
    return execFileSync('git', args, {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (err) {
    if (allowFail) return null;
    throw err;
  }
}

function parseArgs(argv) {
  let incomingRef = 'origin/dev';
  let baseRef = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--base' && argv[i + 1]) {
      baseRef = argv[++i];
    } else if (arg === '--incoming' && argv[i + 1]) {
      incomingRef = argv[++i];
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: npm run audit:diff -- [incomingRef] [--base <ref>]');
      console.log('Example: npm run audit:diff -- origin/dev');
      console.log('Example: npm run audit:diff -- gitlab/dev --base HEAD~1');
      process.exit(0);
    } else if (!arg.startsWith('-')) {
      incomingRef = arg;
    }
  }
  return { incomingRef, baseRef };
}

function parseSkillMeta(text) {
  if (!text) return null;
  const fmMatch = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const block = fmMatch ? fmMatch[1] : text.slice(0, 600);
  const versionMatch = block.match(/version:\s*["']?([^"'\r\n]+)["']?/);
  const updatedMatch = block.match(/last_updated:\s*["']?([^"'\r\n]+)["']?/);
  return {
    version: versionMatch ? versionMatch[1].trim() : 'unknown',
    lastUpdated: updatedMatch ? updatedMatch[1].trim() : 'unknown'
  };
}

function isRuleOrSkillFile(filePath) {
  return (
    filePath === 'AGENTS.md' ||
    filePath === '.gitlab-ci.yml' ||
    filePath === '.gitlab/CODEOWNERS' ||
    filePath.startsWith('.agents/') ||
    filePath === 'frontend/scripts/audit-ui.mjs' ||
    filePath === 'frontend/scripts/audit-diff.mjs' ||
    filePath === 'frontend/src/style.css' ||
    filePath === 'frontend/src/components/common/COMPONENT_CATALOG.md' ||
    filePath === 'frontend/src/components/common/index.ts' ||
    (filePath.startsWith('frontend/src/components/common/') && filePath.endsWith('.vue'))
  );
}

function parseNameStatus(output) {
  if (!output) return [];
  const entries = [];
  for (const rawLine of output.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const parts = rawLine.split('\t');
    const status = parts[0];
    if (status.startsWith('R') && parts.length >= 3) {
      entries.push({ status: 'R', oldPath: parts[1], path: parts[2] });
    } else if (parts.length >= 2) {
      entries.push({ status: status[0], path: parts[1] });
    }
  }
  return entries;
}

function getAddedLines(base, incoming, filePath) {
  const diff = git(['diff', '-U0', `${base}..${incoming}`, '--', filePath], { allowFail: true }) || '';
  const added = [];
  let lineNo = 0;
  for (const line of diff.split(/\r?\n/)) {
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      lineNo = Number(hunk[1]);
      continue;
    }
    if (line.startsWith('+++')) continue;
    if (line.startsWith('+')) {
      added.push({ lineNo, text: line.slice(1) });
      lineNo++;
    }
  }
  return added;
}

function gitShow(ref, filePath) {
  if (!ref) return null;
  return git(['show', `${ref}:${filePath}`], { allowFail: true });
}

const { incomingRef, baseRef: explicitBase } = parseArgs(process.argv.slice(2));

const resolvedIncoming = git(['rev-parse', '--verify', incomingRef], { allowFail: true })?.trim();
if (!resolvedIncoming) {
  console.error(`Error: ref "${incomingRef}" not found.`);
  console.error('Fetch the upstream branch first (e.g. `git fetch <remote> dev`) and pass `<remote>/dev`.');
  process.exit(1);
}

let baseRef = explicitBase;
let unrelatedHistories = false;
if (!baseRef) {
  const mb = git(['merge-base', 'HEAD', incomingRef], { allowFail: true })?.trim();
  if (mb) {
    baseRef = mb;
  } else {
    unrelatedHistories = true;
    baseRef = 'HEAD';
  }
}

const incomingChanges = parseNameStatus(
  git(['diff', '--name-status', `${baseRef}..${incomingRef}`], { allowFail: true })
);
const ourChangesSet = new Set(
  unrelatedHistories
    ? []
    : parseNameStatus(git(['diff', '--name-status', `${baseRef}..HEAD`], { allowFail: true })).map((e) => e.path)
);

const workingChangesSet = new Set(
  parseNameStatus(git(['diff', '--name-status', 'HEAD'], { allowFail: true })).map((e) => e.path)
);
for (const p of workingChangesSet) ourChangesSet.add(p);

const untrackedOutput = git(['ls-files', '--others', '--exclude-standard'], { allowFail: true }) || '';
for (const p of untrackedOutput.split(/\r?\n/)) {
  if (p.trim()) ourChangesSet.add(p.trim());
}

console.log('=== Haleta ERP Incoming-Diff Audit (read-only) ===');
console.log(`Incoming ref : ${incomingRef} (${resolvedIncoming.slice(0, 8)})`);
console.log(`Base ref     : ${baseRef.slice(0, 12)}${unrelatedHistories ? ' (unrelated histories — direct diff vs HEAD)' : ''}`);
console.log(`Changed files: ${incomingChanges.length}`);

if (unrelatedHistories) {
  console.log(
    '\nWARN  Unrelated histories detected (expected between GitHub origin and GitLab haleta-design). Comparing incoming ref directly against HEAD.'
  );
}

const errors = [];
const warnings = [];
const ruleChanges = incomingChanges.filter((e) => isRuleOrSkillFile(e.path));
const bothChanged = ruleChanges.filter((e) => ourChangesSet.has(e.path));

// 1. Report rule, skill, token & catalog changes
if (ruleChanges.length > 0) {
  console.log(`\n--- Rule / Skill / System Files Changed (${ruleChanges.length}) ---`);
  for (const entry of ruleChanges) {
    const overlap = ourChangesSet.has(entry.path) ? '  [BOTH_CHANGED — 3-way merge!]' : '';
    console.log(`  ${entry.status}  ${entry.path}${overlap}`);

    if (entry.path.endsWith('SKILL.md')) {
      const baseMeta = parseSkillMeta(unrelatedHistories ? null : gitShow(baseRef, entry.path));
      const ourMeta = parseSkillMeta(gitShow('HEAD', entry.path));
      const theirMeta = parseSkillMeta(gitShow(incomingRef, entry.path));
      console.log(
        `      versions -> base: ${baseMeta?.version ?? 'none'} | ours (HEAD): ${ourMeta?.version ?? 'none'} | theirs (${incomingRef}): ${theirMeta?.version ?? 'none'}`
      );
      if (ourChangesSet.has(entry.path)) {
        warnings.push(
          `[skill-conflict] ${entry.path} changed on BOTH branches (ours ${ourMeta?.version ?? '?'} vs theirs ${theirMeta?.version ?? '?'}). Perform 3-way semantic merge and bump above both.`
        );
      } else if (baseMeta?.version !== theirMeta?.version) {
        warnings.push(
          `[skill-updated] ${entry.path} updated upstream (${baseMeta?.version ?? 'none'} → ${theirMeta?.version ?? '?'}). Review before continuing.`
        );
      }
    }

    if (entry.path === 'AGENTS.md' && entry.status !== 'D') {
      const incomingAgents = gitShow(incomingRef, 'AGENTS.md') || '';
      const kb = Buffer.byteLength(incomingAgents, 'utf8') / 1024;
      if (kb > 20) {
        errors.push(`[agents-md-size] Incoming AGENTS.md is ${kb.toFixed(1)} KB (limit 20.0 KB).`);
      }
    }
  }
}

if (bothChanged.length > 0) {
  warnings.push(
    `[both-changed] ${bothChanged.length} rule/skill/common file(s) modified locally AND in ${incomingRef}. Follow .agents/instructions/merge-and-sync.instructions.md.`
  );
}

// 2. Hard design-system checks strictly on incoming files (read via `git show`)
const badSlateRe = /#(0f172a|334155|475569|2563eb)\b/i;
const backBtnRe = /(←|&larr;)\s*Back|>\s*Back to\b/;
const offscaleRe = /font-size:\s*(10|11\.5|12\.5|13\.5|14\.5|15|17|22|28)px\b/;

const incomingCatalog = gitShow(incomingRef, 'frontend/src/components/common/COMPONENT_CATALOG.md') || '';
const incomingBarrel = gitShow(incomingRef, 'frontend/src/components/common/index.ts') || '';

let addedRawInputs = 0;
let addedBareHex = 0;
let addedFontMono = 0;
let addedOffscale = 0;

for (const entry of incomingChanges) {
  if (entry.status === 'D') continue;
  const p = entry.path;
  if (!p.startsWith('frontend/src/')) continue;

  const isVue = p.endsWith('.vue');
  const isCss = p.endsWith('.css');
  if (!isVue && !isCss) continue;

  const isView = p.startsWith('frontend/src/views/');
  const isComponent = p.startsWith('frontend/src/components/');
  const isCommonVue = p.startsWith('frontend/src/components/common/') && isVue;

  const content = gitShow(incomingRef, p);
  if (content === null) continue;
  const lines = content.split(/\r?\n/);

  // New/modified common component catalog & barrel registration check
  if (isCommonVue) {
    const name = path.basename(p, '.vue');
    const commonRel = p.slice('frontend/src/components/common/'.length);
    if (incomingCatalog && !incomingCatalog.includes(name)) {
      errors.push(`[unlisted-component-catalog] ${p} missing from ${incomingRef} COMPONENT_CATALOG.md`);
    }
    if (incomingBarrel && !incomingBarrel.includes(`./${commonRel}`)) {
      errors.push(`[unlisted-component-barrel] ${p} missing from ${incomingRef} components/common/index.ts`);
    }
  }

  // Full-file hard checks on incoming views & components
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const loc = `${p}:${i + 1}`;

    if (isView && isVue) {
      if (/<select[\s>]/.test(line)) errors.push(`[raw-select] ${loc}`);
      if (/<textarea[\s>]/.test(line)) errors.push(`[raw-textarea] ${loc}`);
      if (/<input\b[^>]*type=["']checkbox["']/.test(line)) errors.push(`[raw-checkbox] ${loc}`);
      if (/<BaseBadge\b[^>]*\bvariant=/.test(line)) {
        errors.push(`[badge-variant-prop] ${loc} (use :color= instead of :variant=)`);
      }
      if (/class=["'][^"']*status-(pill|dot)/.test(line)) errors.push(`[raw-status-pill] ${loc}`);
      if (/\btoast-bar\b/.test(line)) errors.push(`[inline-toast-bar] ${loc}`);
      if (backBtnRe.test(line)) errors.push(`[forbidden-back-button] ${loc} -> ${trimmed}`);
    }

    if (isView || isComponent) {
      if (badSlateRe.test(line)) errors.push(`[forbidden-slate-blue] ${loc} -> ${trimmed}`);
    }

    if (isComponent) {
      if (/var\(--qmt-font-size-xs,\s*12px\)/.test(line)) {
        errors.push(`[stale-fallback-xs] ${loc}`);
      }
      if (/var\(--qmt-font-size-sm,\s*14px\)/.test(line)) {
        errors.push(`[stale-fallback-sm] ${loc}`);
      }
    }

    if (
      !trimmed.startsWith('/*') &&
      !trimmed.startsWith('*') &&
      !trimmed.startsWith('//') &&
      /(?<![\w-])color\s*:[^;]*#262626/i.test(line)
    ) {
      errors.push(`[forbidden-262626-text] ${loc} -> ${trimmed}`);
    }
  }

  // Added-line-only debt metrics (avoids blaming incoming PRs for old untouched lines)
  const addedLines = getAddedLines(baseRef, incomingRef, p);
  for (const { lineNo, text } of addedLines) {
    if (isView && isVue) {
      if (/<input\b/.test(text)) {
        const tagSlice = lines.slice(Math.max(0, lineNo - 1), Math.min(lines.length, lineNo + 7)).join(' ');
        const endIdx = tagSlice.indexOf('>');
        const fullTag = endIdx >= 0 ? tagSlice.slice(0, endIdx + 1) : tagSlice;
        if (!/type=["'](file|hidden|radio|checkbox|range)["']/.test(fullTag)) {
          addedRawInputs++;
        }
      }
      if (/\bfont-mono\b/.test(text)) addedFontMono++;
    }
    if (isView) {
      const hexMatches = text.match(/#[0-9a-fA-F]{3,6}\b/g);
      if (hexMatches) addedBareHex += hexMatches.length;
    }
    if (isComponent && offscaleRe.test(text)) {
      addedOffscale++;
    }
  }
}

if (addedRawInputs || addedBareHex || addedFontMono || addedOffscale) {
  warnings.push(
    `[incoming-added-debt] +raw-input=${addedRawInputs}, +bare-hex=${addedBareHex}, +font-mono=${addedFontMono}, +offscale-fonts=${addedOffscale}`
  );
}

if (warnings.length > 0) {
  console.log('\nWarnings / Merge Attention:');
  for (const w of warnings) console.log(`  WARN  ${w}`);
}

if (errors.length > 0) {
  console.error(`\nIncoming Hard Design-System Errors (${errors.length}):`);
  for (const e of errors) console.error(`  FAIL  ${e}`);
  console.error('\nTriage guide: .agents/instructions/merge-and-sync.instructions.md');
  process.exit(1);
}

console.log('\nPASS: 0 hard design-system errors in incoming changes.');
if (bothChanged.length > 0) {
  console.log('ACTION REQUIRED: Review BOTH_CHANGED files using .agents/instructions/merge-and-sync.instructions.md before completing merge.');
}
