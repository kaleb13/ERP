#!/usr/bin/env node
/**
 * Haleta ERP Mechanical UI & Design-System Guardrail Audit
 * Run via: npm run audit:ui (inside frontend/)
 *
 * Hard errors (exit 1):
 *   - AGENTS.md > 20 KB (prevents silent context truncation in AI agents)
 *   - Unregistered common component (every common/*.vue must appear in COMPONENT_CATALOG.md & index.ts)
 *   - Raw <select>, <textarea>, or <input type="checkbox"> in views/
 *   - <BaseBadge ... variant=...> (must use :color=...)
 *   - Forbidden classes: .status-pill, .status-dot, .toast-bar
 *   - Forbidden generic slate/blue hexes: #0f172a, #334155, #475569, #2563eb
 *   - Forbidden Back buttons: "← Back" / "&larr; Back" / "> Back to"
 *   - Stale font fallbacks: var(--qmt-font-size-xs, 12px) or var(--qmt-font-size-sm, 14px)
 *   - Forbidden light-mode text/icon color: color: ... #262626
 *   - Baseline ratchets (existing debt allowed, NEW violations fail immediately):
 *       MAX_RAW_INPUTS, MAX_BARE_HEX, MAX_FONT_MONO, MAX_OFFSCALE_FONTS
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASELINE = {
  MAX_RAW_INPUTS: 23,
  MAX_BARE_HEX: 9181,
  MAX_FONT_MONO: 3,
  MAX_OFFSCALE_FONTS: 0
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(frontendDir, '..');
const srcDir = path.join(frontendDir, 'src');
const viewsDir = path.join(srcDir, 'views');
const componentsDir = path.join(srcDir, 'components');
const commonDir = path.join(componentsDir, 'common');

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

const rel = (p) => path.relative(repoRoot, p).replace(/\\/g, '/');

const errors = [];
const warnings = [];

// 1. AGENTS.md truncation guard
const agentsPath = path.join(repoRoot, 'AGENTS.md');
const agentsSize = fs.existsSync(agentsPath) ? fs.statSync(agentsPath).size : 0;
if (agentsSize > 20 * 1024) {
  errors.push(`AGENTS.md is ${(agentsSize / 1024).toFixed(1)} KB (limit 20 KB to avoid truncation).`);
}

// 2. Common component catalog & barrel gate (stops unregistered duplicate components)
const catalogPath = path.join(commonDir, 'COMPONENT_CATALOG.md');
const barrelPath = path.join(commonDir, 'index.ts');
const catalogText = fs.existsSync(catalogPath) ? fs.readFileSync(catalogPath, 'utf8') : '';
const barrelText = fs.existsSync(barrelPath) ? fs.readFileSync(barrelPath, 'utf8') : '';
const commonVueFiles = walk(commonDir, ['.vue']);
for (const file of commonVueFiles) {
  const name = path.basename(file, '.vue');
  const commonRel = path.relative(commonDir, file).replace(/\\/g, '/');
  if (!catalogText.includes(name)) {
    errors.push(`[unlisted-component-catalog] ${rel(file)} missing from COMPONENT_CATALOG.md`);
  }
  if (!barrelText.includes(`./${commonRel}`)) {
    errors.push(`[unlisted-component-barrel] ${rel(file)} missing from components/common/index.ts`);
  }
}

// 3. Scan views (.vue + extracted .css so CSS splits cannot hide bare hex debt)
const viewFiles = walk(viewsDir, ['.vue']);
const viewCssFiles = walk(viewsDir, ['.css']);
let rawInputCount = 0;
let bareHexCount = 0;
let fontMonoCount = 0;
const megaViews = [];
const rawInputFiles = new Set();

const badSlateRe = /#(0f172a|334155|475569|2563eb)\b/i;
const backBtnRe = /(←|&larr;)\s*Back|>\s*Back to\b/;

for (const file of viewCssFiles) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const loc = `${rel(file)}:${i + 1}`;
    if (badSlateRe.test(line)) errors.push(`[forbidden-slate-blue] ${loc} -> ${line.trim()}`);
    const hexMatches = line.match(/#[0-9a-fA-F]{3,6}\b/g);
    if (hexMatches) bareHexCount += hexMatches.length;
  }
}

for (const file of viewFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  if (lines.length > 1500) {
    megaViews.push({ file: rel(file), lines: lines.length });
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const loc = `${rel(file)}:${i + 1}`;

    if (/<select[\s>]/.test(line)) errors.push(`[raw-select] ${loc}`);
    if (/<textarea[\s>]/.test(line)) errors.push(`[raw-textarea] ${loc}`);
    if (/<input\b[^>]*type=["']checkbox["']/.test(line)) errors.push(`[raw-checkbox] ${loc}`);
    if (/<BaseBadge\b[^>]*\bvariant=/.test(line)) {
      errors.push(`[badge-variant-prop] ${loc} (use :color= instead of :variant=)`);
    }
    if (/class=["'][^"']*status-(pill|dot)/.test(line)) errors.push(`[raw-status-pill] ${loc}`);
    if (/\btoast-bar\b/.test(line)) errors.push(`[inline-toast-bar] ${loc}`);
    if (badSlateRe.test(line)) errors.push(`[forbidden-slate-blue] ${loc} -> ${line.trim()}`);
    if (backBtnRe.test(line)) errors.push(`[forbidden-back-button] ${loc} -> ${line.trim()}`);

    if (/<input\b/.test(line)) {
      const tagSlice = lines.slice(i, Math.min(i + 8, lines.length)).join(' ');
      const endIdx = tagSlice.indexOf('>');
      const fullTag = endIdx >= 0 ? tagSlice.slice(0, endIdx + 1) : tagSlice;
      if (!/type=["'](file|hidden|radio|checkbox|range)["']/.test(fullTag)) {
        rawInputCount++;
        rawInputFiles.add(rel(file));
      }
    }
    if (/\bfont-mono\b/.test(line)) fontMonoCount++;
    const hexMatches = line.match(/#[0-9a-fA-F]{3,6}\b/g);
    if (hexMatches) bareHexCount += hexMatches.length;
  }
}

// 4. Scan components for stale fallbacks, forbidden colors & off-scale fonts
const componentFiles = walk(componentsDir, ['.vue', '.css']);
let offscaleFontCount = 0;
const offscaleRe = /font-size:\s*(10|11\.5|12\.5|13\.5|14\.5|15|17|22|28)px\b/;

for (const file of componentFiles) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const loc = `${rel(file)}:${i + 1}`;
    if (/var\(--qmt-font-size-xs,\s*12px\)/.test(line)) {
      errors.push(`[stale-fallback-xs] ${loc} (style.css resolves xs to 11px)`);
    }
    if (/var\(--qmt-font-size-sm,\s*14px\)/.test(line)) {
      errors.push(`[stale-fallback-sm] ${loc} (style.css resolves sm to 13px)`);
    }
    if (badSlateRe.test(line)) errors.push(`[forbidden-slate-blue] ${loc} -> ${line.trim()}`);
    if (offscaleRe.test(line)) offscaleFontCount++;
  }
}

// 5. Scan all frontend/src for forbidden #262626 text/icon usage & checkbox-card rules
const allSrcFiles = walk(srcDir, ['.vue', '.css']);
for (const file of allSrcFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('//')) continue;
    if (/(?<![\w-])color\s*:[^;]*#262626/i.test(line)) {
      errors.push(`[forbidden-262626-text] ${rel(file)}:${i + 1} -> ${trimmed}`);
    }
    if (file.endsWith('.vue') && /<FormCheckboxCard\b[\s\S]*?\/>/.test(line)) {
      errors.push(`[empty-checkbox-card] ${rel(file)}:${i + 1} -> self-closing FormCheckboxCard has no expandable inputs; use bare <FormCheckbox>`);
    }
    if (file.endsWith('.vue') && /class="[^"]*\bcheckbox-panel-box\b/.test(line)) {
      errors.push(`[bordered-checkbox-box] ${rel(file)}:${i + 1} -> never wrap standalone FormCheckbox in a bordered/background box`);
    }
  }
  // Ensure every .checkbox-cards-grid / .checkbox-panels-grid CSS block sets align-items: start
  const gridRe = /\.(checkbox-cards-grid|checkbox-panels-grid)\s*\{([^}]*)\}/g;
  let gm;
  while ((gm = gridRe.exec(content)) !== null) {
    if (/display\s*:\s*grid/.test(gm[2]) && !/align-items\s*:\s*start/.test(gm[2])) {
      errors.push(`[checkbox-grid-stretch] ${rel(file)} -> .${gm[1]} must set align-items: start so expanding one card never stretches siblings`);
    }
  }
}

// 5b. Guardrail: DynamicSubTable number cells MUST keep QMT ChevronUp/ChevronDown stepper parity with FormInput
const dynSubTablePath = path.join(commonDir, 'tables', 'DynamicSubTable.vue');
if (fs.existsSync(dynSubTablePath)) {
  const dynSrc = fs.readFileSync(dynSubTablePath, 'utf8');
  if (!dynSrc.includes('class="cell-number-spinner"') || !dynSrc.includes('<ChevronUp') || !dynSrc.includes('<ChevronDown')) {
    errors.push('[missing-subtable-number-stepper] DynamicSubTable.vue type="number" cells must render QMT ChevronUp/ChevronDown (.cell-number-spinner) matching FormInput');
  }
}

// 6. Ratchet checks (existing debt allowed, regressions fail)
function checkRatchet(key, actual, max, hint) {
  if (actual > max) {
    errors.push(`[ratchet-${key}] ${actual} exceeds baseline cap ${max} — ${hint}`);
  } else if (actual > 0) {
    const slack = actual < max ? ` (improved from ${max} — lower cap!)` : '';
    warnings.push(`[${key}] ${actual}/${max}${slack} — ${hint}`);
  }
}

checkRatchet(
  'raw-input',
  rawInputCount,
  BASELINE.MAX_RAW_INPUTS,
  `across ${rawInputFiles.size} view(s); migrate to <FormInput>`
);
checkRatchet(
  'bare-hex',
  bareHexCount,
  BASELINE.MAX_BARE_HEX,
  'prefer --alias-color-* / --qmt-* tokens in views/'
);
checkRatchet(
  'font-mono',
  fontMonoCount,
  BASELINE.MAX_FONT_MONO,
  'avoid .font-mono on ERP codes/tables (use tabular-nums)'
);
checkRatchet(
  'offscale-fonts',
  offscaleFontCount,
  BASELINE.MAX_OFFSCALE_FONTS,
  'use QMT --qmt-font-size-* tokens in components/'
);

if (megaViews.length > 0) {
  megaViews.sort((a, b) => b.lines - a.lines);
  warnings.push(
    `[mega-views] ${megaViews.length} view(s) > 1,500 lines — top: ${megaViews
      .slice(0, 5)
      .map((m) => `${m.file} (${m.lines})`)
      .join(', ')}`
  );
}

console.log('=== Haleta ERP UI Audit ===');
console.log(`AGENTS.md size: ${(agentsSize / 1024).toFixed(1)} KB / 20.0 KB limit`);
console.log(
  `Scanned: ${viewFiles.length} views, ${componentFiles.length} components (${commonVueFiles.length} common cataloged)`
);

if (warnings.length > 0) {
  console.log('\nWarnings (baseline ratchets):');
  for (const w of warnings) console.log(`  WARN  ${w}`);
}

if (errors.length > 0) {
  console.error(`\nErrors (${errors.length}):`);
  for (const e of errors) console.error(`  FAIL  ${e}`);
  process.exit(1);
}

console.log('\nPASS: 0 hard design-system errors.');
