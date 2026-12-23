/**
 * Shared 2-level `parent_id` hierarchy helpers for `<DynamicSubTable />` and read-only
 * inspection tables (used by `EvaluationCriterion`, `EvaluationSchemeComponent`, etc.).
 */

export interface HierarchicalRowLike {
  id: number | string;
  parent_id?: number | string | null;
}

export function normalizeParentKey(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

/**
 * Orders rows so children (`parent_id` pointing to an existing top-level row)
 * always appear immediately beneath their parent while preserving sibling order.
 */
export function orderParentChildRows<T extends HierarchicalRowLike>(rows: T[]): T[] {
  const byId = new Map<string, T>();
  for (const r of rows) {
    byId.set(String(r.id), r);
  }

  const childrenByParent = new Map<string, T[]>();
  const roots: T[] = [];

  for (const r of rows) {
    const pk = normalizeParentKey(r.parent_id);
    if (pk && pk !== String(r.id) && byId.has(pk)) {
      const parent = byId.get(pk)!;
      // Enforce max 2-level depth: only attach to top-level parents
      if (!normalizeParentKey(parent.parent_id)) {
        const list = childrenByParent.get(pk) ?? [];
        list.push(r);
        childrenByParent.set(pk, list);
        continue;
      }
    }
    roots.push(r);
  }

  const ordered: T[] = [];
  for (const root of roots) {
    ordered.push(root);
    const kids = childrenByParent.get(String(root.id));
    if (kids && kids.length > 0) {
      ordered.push(...kids);
    }
  }
  return ordered;
}

/**
 * Returns `true` when at least one other row in `rows` lists `rowId` as its `parent_id`.
 */
export function hasChildHierarchyRows<T extends HierarchicalRowLike>(
  rowId: number | string,
  rows: T[]
): boolean {
  const target = String(rowId);
  return rows.some((r) => String(r.id) !== target && normalizeParentKey(r.parent_id) === target);
}

/**
 * Returns cycle-safe top-level parent options for `currentRowId`:
 * - If `currentRowId` already owns children, returns `[]` (a parent group cannot become a child).
 * - Otherwise returns all other top-level rows (`!parent_id`).
 */
export function getCycleSafeParentOptions<T extends HierarchicalRowLike>(
  currentRowId: number | string,
  rows: T[],
  getLabel: (row: T, idx: number) => string
): Array<{ value: string; label: string }> {
  if (hasChildHierarchyRows(currentRowId, rows)) {
    return [];
  }
  const currentKey = String(currentRowId);
  const opts: Array<{ value: string; label: string }> = [];
  rows.forEach((r, idx) => {
    const rk = String(r.id);
    if (rk === currentKey) return;
    if (normalizeParentKey(r.parent_id)) return;
    const lbl = getLabel(r, idx).trim();
    if (!lbl) return;
    opts.push({ value: rk, label: lbl });
  });
  return opts;
}

/**
 * Computes a row's effective share under 2-level block weight math:
 * - Top-level row (`!parent_id`): `weight`
 * - Child row inside a parent block: `parentWeight * (childWeight / sum(siblingWeights))`
 */
export function computeTwoLevelEffectiveShare<
  T extends HierarchicalRowLike & { weight_percent: number | string }
>(row: T, allActiveRows: T[]): number | null {
  const rawWeight = Number(row.weight_percent);
  if (String(row.weight_percent ?? '').trim() === '' || !Number.isFinite(rawWeight) || rawWeight < 0) {
    return null;
  }
  const pk = normalizeParentKey(row.parent_id);
  if (!pk) {
    return Math.round(rawWeight * 100) / 100;
  }
  const parent = allActiveRows.find((r) => String(r.id) === pk);
  if (!parent) return Math.round(rawWeight * 100) / 100;
  const parentWeight = Number(parent.weight_percent);
  if (!Number.isFinite(parentWeight) || parentWeight <= 0) return 0;

  const siblings = allActiveRows.filter(
    (r) =>
      normalizeParentKey(r.parent_id) === pk &&
      String(r.weight_percent ?? '').trim() !== '' &&
      Number(r.weight_percent) > 0
  );
  const siblingSum = siblings.reduce((acc, s) => acc + Number(s.weight_percent), 0);
  if (siblingSum <= 0) return 0;
  return Math.round(((parentWeight * rawWeight) / siblingSum) * 100) / 100;
}

