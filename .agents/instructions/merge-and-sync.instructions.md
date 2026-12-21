# Merge & Sync Protocol (Pulling `dev` Before Pushing)

Use this protocol whenever pulling, rebasing, or merging upstream changes (especially `design-system/haleta-design` `dev`) into a feature or fix branch. **Never run a blind `git pull` or auto-pick `ours` / `theirs` on skills or shared components.**

## Step 0 — Inspect Before Merging (Read-Only)

1. Fetch upstream without merging:
   ```powershell
   git fetch <remote> dev
   git log --oneline HEAD..<remote>/dev
   ```
2. Run the incoming-diff audit inside `frontend/` (safe and read-only — reads directly from Git objects before you merge):
   ```powershell
   npm run audit:diff -- <remote>/dev
   ```
   Optional: override the base commit with `--base <ref>`.
3. Review the two sections of the report before touching any files:
   - **Rule / Skill / Token Changes:** highlights `AGENTS.md`, `.agents/**`, `COMPONENT_CATALOG.md`, `index.ts`, `style.css`, `.gitlab-ci.yml`, `audit-ui.mjs`, and `components/common/**/*.vue`, showing `base` / `ours` / `theirs` `SKILL.md` versions side by side and flagging any **`BOTH_CHANGED`** 3-way overlaps.
   - **Incoming Component & Design-System Violations:** reports hard rule errors and *newly added* ratchet debt (`raw-input`, `bare-hex`, `font-mono`, `offscale-fonts`) strictly inside incoming files — without drowning you in legacy baseline counts.

---

## Case 1 — Incoming Code Does Not Use Our Components Properly

Follow this 3-step order so you never silently overwrite a teammate's feature work:

1. **Merge for feature intent first:**
   - Resolve Git conflicts preserving both sides' functional changes (new screens, routes, business logic).
   - Keep hardened common component contracts intact (`FormInput`/`FormSelect`/`FormCombobox`/`FormTextarea` default `size="md"` `44px`, `DynamicSubTable` `:on-change`, `BaseBadge` always `:color="..."`).
2. **Run the full guardrail suite on the merged tree (`frontend/`):**
   ```powershell
   npm run audit:ui
   npm test
   npm run build
   ```
3. **Triage every violation by category:**
   - **Mechanical violation** (safe to fix in-place in a clearly labeled remediation commit):
     - `<BaseBadge variant="...">` → `:color="..."`
     - Raw `<select>` / `<textarea>` / `<input type="checkbox">` → `<FormSelect>` / `<FormTextarea>` / `<FormCheckbox>`
     - `#262626` light-mode text/icon → `#404040` / `var(--alias-color-text-secondary)`
     - Stale `var(--qmt-font-size-xs, 12px)` / `var(--qmt-font-size-sm, 14px)` fallbacks → `11px` / `13px`
     - Generic slate/blue hex (`#0f172a`, `#334155`, `#475569`, `#2563eb`) → QMT tokens
     - `FormCheckbox` `@update:model-value` handler → `(v) => fn(Boolean(v))`
     - New `components/common/**/*.vue` missing from `COMPONENT_CATALOG.md` or `index.ts` → register it in both
   - **Design, layout, or business-logic difference** → **STOP and ask the user** (or leave an MR review note for the author). Do not silently replace a teammate's new widget, UX flow, or calculation.
   - **Ratchet caps (`frontend/scripts/audit-ui.mjs`):** never silently raise `MAX_RAW_INPUTS`, `MAX_BARE_HEX`, `MAX_FONT_MONO`, or `MAX_OFFSCALE_FONTS` just to turn CI green. Only raise a cap with explicit user sign-off and a tracked follow-up issue.

---

## Case 2 — Designers Updated `SKILL.md`, `AGENTS.md`, or `CHANGELOG.md`

Never resolve skill or rule conflicts with `git checkout --ours` / `--theirs`. Perform a **3-way semantic merge**:

1. **Read all three versions side by side:**
   ```powershell
   git show :1:.agents/skills/qmt-web/SKILL.md   # common ancestor (base)
   git show :2:.agents/skills/qmt-web/SKILL.md   # ours (current branch)
   git show :3:.agents/skills/qmt-web/SKILL.md   # theirs (incoming dev)
   ```
   Do the same for `CHANGELOG.md`, `AGENTS.md`, affected `.agents/instructions/*.md`, `COMPONENT_CATALOG.md`, and `frontend/src/style.css` whenever `audit:diff` flags `BOTH_CHANGED`.
2. **Classify each rule change:**
   - **Additive (different sections/topics):** keep **both** updates.
   - **Contradictory (same rule, different value/behavior):** **STOP and ask the user**, presenting `Theirs (vX.Y.Z)` vs `Ours (vA.B.C)` side by side. Never guess which UX decision wins.
3. **Unify version numbers upward:**
   - Set `SKILL.md` `metadata.version` (and the header `> **Version:**` line) **strictly higher than both branches** (e.g., if `dev` is `1.6.0` and ours is `1.5.2`, merge as `1.6.1` or `1.7.0` — never downgrade `dev`).
   - Update `last_updated` to the merge date.
   - Keep **every** `CHANGELOG.md` entry from both branches in reverse chronological order (newest on top).
4. **Re-sync prose rules with mechanical enforcement:**
   - Keep root `AGENTS.md` under **`20 KB`** (`audit:ui` enforces this); push detailed specs into `.agents/instructions/`.
   - If incoming rules introduce a new hard constraint (forbidden class, token, scale rule, or component API), update `frontend/scripts/audit-ui.mjs` and `frontend/src/components/common/COMPONENT_CATALOG.md` so future agent runs enforce the merged rule automatically.

---

## Multi-Remote Hygiene & 2-MR Push Strategy

- Local `origin` tracks GitHub (`https://github.com/kaleb13/ERP.git`), while GitLab `design-system/haleta-design` has a separate history. Use a clean temp clone off GitLab `dev` when opening GitLab MRs (never push directly to `dev` or `main`). Always preserve GitLab's `README.md` and keep `Daily Report/` and `Weekly Report/` excluded.
- When landing large hardening work alongside active design work, split into two MRs:
  1. **MR 1 (Guardrails & Common Components):** `AGENTS.md`, `.agents/`, `COMPONENT_CATALOG.md`, `index.ts`, `audit-ui.mjs`, `audit-diff.mjs`, `.gitlab-ci.yml`, `input-family.spec.ts`, and `components/common/`. Once merged, CI blocks incoming regressions automatically.
  2. **MR 2 (View Cleanup / Type Fixes):** rebased freshly on `dev` after MR 1 lands, minimizing merge conflicts.

## Post-Merge Verification Gate

Before committing or pushing the merge, confirm all three exit `0` inside `frontend/`:

1. `npm run audit:ui`
2. `npm test`
3. `npm run build` (`vue-tsc && vite build`)
