import type { Component } from 'vue';
import { entitiesStore, outletsStore } from '../../../views/company-setup/companySetupData';

export type TreeNodeValue = string | number;

export type EntityNodeType = 'group' | 'entity' | 'branch' | 'outlet' | string;

export interface TreeNode<V extends TreeNodeValue = TreeNodeValue> {
  value: V;
  label: string;
  type?: EntityNodeType;
  description?: string;
  disabled?: boolean;
  selectable?: boolean;
  children?: TreeNode<V>[];
  hasChildren?: boolean;
  keywords?: string[];
}

export interface TreeTypeMeta {
  label: string;
  icon?: Component;
}

export interface IndexedTreeNode<V extends TreeNodeValue = TreeNodeValue> {
  key: string;
  node: TreeNode<V>;
  parentKey: string | null;
  depth: number;
  order: number;
  disabled: boolean;
  selectable: boolean;
  childKeys: string[];
  descendantKeys: string[];
  selectableDescendantKeys: string[];
  leafKeys: string[];
}

export interface TreeIndex<V extends TreeNodeValue = TreeNodeValue> {
  roots: TreeNode<V>[];
  byKey: Map<string, IndexedTreeNode<V>>;
  orderedKeys: string[];
}

export type TreeNodeCheckState = 'checked' | 'unchecked' | 'indeterminate';

export interface TreeSelectionDetails<V extends TreeNodeValue = TreeNodeValue> {
  explicit: V[];
  checked: V[];
  leaves: V[];
  inherited: V[];
  missing: V[];
}

export interface TreeSelectionSnapshot<V extends TreeNodeValue = TreeNodeValue> {
  stateByKey: Map<string, TreeNodeCheckState>;
  explicitKeys: Set<string>;
  inheritedAncestorByKey: Map<string, IndexedTreeNode<V>>;
  selectedLeafCountByKey: Map<string, { selected: number; total: number }>;
  details: TreeSelectionDetails<V>;
}

export interface FlattenedTreeRow<V extends TreeNodeValue = TreeNodeValue> {
  key: string;
  node: TreeNode<V>;
  depth: number;
  posInSet: number;
  setSize: number;
  hasChildren: boolean;
  isExpanded: boolean;
  disabled: boolean;
  selectable: boolean;
}

export function treeKey(val: TreeNodeValue | null | undefined): string {
  if (val === null || val === undefined) return '';
  return String(val);
}

export function buildTreeIndex<V extends TreeNodeValue = TreeNodeValue>(
  roots: TreeNode<V>[]
): TreeIndex<V> {
  const byKey = new Map<string, IndexedTreeNode<V>>();
  const orderedKeys: string[] = [];
  let orderCounter = 0;

  const visit = (
    node: TreeNode<V>,
    parentKey: string | null,
    depth: number,
    parentDisabled: boolean
  ): IndexedTreeNode<V> => {
    const key = treeKey(node.value);
    const disabled = Boolean(parentDisabled || node.disabled);
    const selectable = node.selectable !== false;
    const entry: IndexedTreeNode<V> = {
      key,
      node,
      parentKey,
      depth,
      order: orderCounter++,
      disabled,
      selectable,
      childKeys: [],
      descendantKeys: [],
      selectableDescendantKeys: [],
      leafKeys: []
    };
    byKey.set(key, entry);
    orderedKeys.push(key);

    const children = node.children ?? [];
    if (children.length === 0) {
      if (selectable) entry.leafKeys.push(key);
      return entry;
    }

    for (const child of children) {
      const childEntry = visit(child, key, depth + 1, disabled);
      entry.childKeys.push(childEntry.key);
      entry.descendantKeys.push(childEntry.key, ...childEntry.descendantKeys);
      if (childEntry.selectable && !childEntry.disabled) {
        entry.selectableDescendantKeys.push(childEntry.key);
      }
      for (const dk of childEntry.selectableDescendantKeys) {
        entry.selectableDescendantKeys.push(dk);
      }
      entry.leafKeys.push(...childEntry.leafKeys);
    }

    return entry;
  };

  for (const root of roots) {
    visit(root, null, 0, false);
  }

  return { roots, byKey, orderedKeys };
}

export function normalizeTreeValue<V extends TreeNodeValue = TreeNodeValue>(
  index: TreeIndex<V>,
  rawValues: V[],
  cascade = true
): { explicitKeys: string[]; missing: V[] } {
  const missing: V[] = [];
  const rawKeySet = new Set<string>();

  for (const v of rawValues) {
    const k = treeKey(v);
    if (!index.byKey.has(k)) {
      missing.push(v);
    } else {
      rawKeySet.add(k);
    }
  }

  const orderedExplicit: string[] = [];
  for (const k of index.orderedKeys) {
    if (!rawKeySet.has(k)) continue;
    if (cascade) {
      let coveredByAncestor = false;
      let cur = index.byKey.get(k)?.parentKey ?? null;
      while (cur) {
        if (rawKeySet.has(cur)) {
          coveredByAncestor = true;
          break;
        }
        cur = index.byKey.get(cur)?.parentKey ?? null;
      }
      if (coveredByAncestor) continue;
    }
    orderedExplicit.push(k);
  }

  return { explicitKeys: orderedExplicit, missing };
}

export function getTreeSelection<V extends TreeNodeValue = TreeNodeValue>(
  index: TreeIndex<V>,
  rawValues: V[],
  cascade = true
): TreeSelectionSnapshot<V> {
  const { explicitKeys: orderedExplicitKeys, missing } = normalizeTreeValue(
    index,
    rawValues,
    cascade
  );
  const explicitKeys = new Set<string>(orderedExplicitKeys);
  const inheritedAncestorByKey = new Map<string, IndexedTreeNode<V>>();
  const checkedLeafOrNodeKeys = new Set<string>();

  for (const ek of orderedExplicitKeys) {
    const entry = index.byKey.get(ek);
    if (!entry) continue;
    checkedLeafOrNodeKeys.add(ek);
    if (cascade) {
      for (const dk of entry.descendantKeys) {
        const desc = index.byKey.get(dk);
        if (!desc) continue;
        if (desc.disabled && !explicitKeys.has(dk)) continue;
        checkedLeafOrNodeKeys.add(dk);
        if (!inheritedAncestorByKey.has(dk)) {
          inheritedAncestorByKey.set(dk, entry);
        }
      }
    }
  }

  const stateByKey = new Map<string, TreeNodeCheckState>();
  const selectedLeafCountByKey = new Map<string, { selected: number; total: number }>();

  const computeState = (key: string): TreeNodeCheckState => {
    const cached = stateByKey.get(key);
    if (cached) return cached;
    const entry = index.byKey.get(key)!;

    if (!cascade || entry.childKeys.length === 0) {
      const st: TreeNodeCheckState = checkedLeafOrNodeKeys.has(key) ? 'checked' : 'unchecked';
      stateByKey.set(key, st);
      const total = entry.selectable ? 1 : 0;
      const sel = st === 'checked' && entry.selectable ? 1 : 0;
      selectedLeafCountByKey.set(key, { selected: sel, total });
      return st;
    }

    const childStates = entry.childKeys.map((ck) => computeState(ck));
    let totalLeaves = 0;
    let selectedLeaves = 0;
    for (const ck of entry.childKeys) {
      const sub = selectedLeafCountByKey.get(ck);
      if (sub) {
        totalLeaves += sub.total;
        selectedLeaves += sub.selected;
      }
    }
    selectedLeafCountByKey.set(key, { selected: selectedLeaves, total: totalLeaves });

    if (explicitKeys.has(key) || inheritedAncestorByKey.has(key)) {
      const hasUncheckedDisabled = entry.descendantKeys.some((dk) => {
        const d = index.byKey.get(dk);
        return d && d.disabled && !checkedLeafOrNodeKeys.has(dk);
      });
      const st: TreeNodeCheckState = hasUncheckedDisabled ? 'indeterminate' : 'checked';
      stateByKey.set(key, st);
      return st;
    }

    const allChecked = childStates.length > 0 && childStates.every((s) => s === 'checked');
    const anyCheckedOrMixed = childStates.some((s) => s === 'checked' || s === 'indeterminate');
    const st: TreeNodeCheckState = allChecked
      ? 'checked'
      : anyCheckedOrMixed
        ? 'indeterminate'
        : 'unchecked';
    stateByKey.set(key, st);
    return st;
  };

  for (const r of index.roots) {
    computeState(treeKey(r.value));
  }

  const explicit: V[] = [];
  const checked: V[] = [];
  const leaves: V[] = [];
  const inherited: V[] = [];

  for (const k of index.orderedKeys) {
    const entry = index.byKey.get(k)!;
    const st = stateByKey.get(k);
    if (explicitKeys.has(k)) explicit.push(entry.node.value);
    if (st === 'checked') {
      checked.push(entry.node.value);
      if (entry.childKeys.length === 0 && entry.selectable) {
        leaves.push(entry.node.value);
      }
    }
    if (inheritedAncestorByKey.has(k)) {
      inherited.push(entry.node.value);
    }
  }

  return {
    stateByKey,
    explicitKeys,
    inheritedAncestorByKey,
    selectedLeafCountByKey,
    details: {
      explicit,
      checked,
      leaves,
      inherited,
      missing
    }
  };
}

export function resolveTreeValue<V extends TreeNodeValue = TreeNodeValue>(
  index: TreeIndex<V>,
  rawValues: V[],
  cascade = true
): TreeSelectionDetails<V> {
  return getTreeSelection(index, rawValues, cascade).details;
}

export function toggleTreeNode<V extends TreeNodeValue = TreeNodeValue>(
  index: TreeIndex<V>,
  currentValues: V[],
  targetKey: string,
  cascade = true
): V[] {
  const entry = index.byKey.get(targetKey);
  if (!entry || entry.disabled || !entry.selectable) return currentValues;

  const snap = getTreeSelection(index, currentValues, cascade);
  const nextExplicit = new Set<string>(snap.explicitKeys);

  if (!cascade) {
    if (nextExplicit.has(targetKey)) nextExplicit.delete(targetKey);
    else nextExplicit.add(targetKey);
    return index.orderedKeys
      .filter((k) => nextExplicit.has(k))
      .map((k) => index.byKey.get(k)!.node.value);
  }

  const currentState = snap.stateByKey.get(targetKey) ?? 'unchecked';
  const inheritedFrom = snap.inheritedAncestorByKey.get(targetKey);

  if (currentState === 'checked' && !inheritedFrom && !nextExplicit.has(targetKey)) {
    // All children were selected individually -> upgrade to explicit parent selection if no disabled unselected descendant
    const hasBlockedDescendant = entry.descendantKeys.some((dk) => {
      const d = index.byKey.get(dk);
      return d && d.disabled && snap.stateByKey.get(dk) !== 'checked';
    });
    if (!hasBlockedDescendant) {
      for (const dk of entry.descendantKeys) nextExplicit.delete(dk);
      nextExplicit.add(targetKey);
    } else {
      for (const dk of entry.descendantKeys) nextExplicit.delete(dk);
    }
  } else if (currentState === 'checked') {
    if (nextExplicit.has(targetKey)) {
      nextExplicit.delete(targetKey);
      for (const dk of entry.descendantKeys) nextExplicit.delete(dk);
    } else if (inheritedFrom) {
      // Split ancestor down along the path from inheritedFrom to targetKey
      nextExplicit.delete(inheritedFrom.key);
      let cursorKey: string | null = targetKey;
      const pathKeys = new Set<string>();
      while (cursorKey && cursorKey !== inheritedFrom.key) {
        pathKeys.add(cursorKey);
        cursorKey = index.byKey.get(cursorKey)?.parentKey ?? null;
      }
      pathKeys.add(inheritedFrom.key);

      const expandSiblings = (parentKey: string) => {
        const parent = index.byKey.get(parentKey);
        if (!parent) return;
        for (const ck of parent.childKeys) {
          if (ck === targetKey) continue;
          const child = index.byKey.get(ck);
          if (!child || child.disabled) continue;
          if (pathKeys.has(ck)) {
            expandSiblings(ck);
          } else if (child.selectable) {
            nextExplicit.add(ck);
          }
        }
      };
      expandSiblings(inheritedFrom.key);
    }
  } else {
    // Unchecked or indeterminate -> select parent (or selectable children if blocked by disabled unselected descendant)
    const hasBlockedDescendant = entry.descendantKeys.some((dk) => {
      const d = index.byKey.get(dk);
      return d && d.disabled && snap.stateByKey.get(dk) !== 'checked';
    });

    if (hasBlockedDescendant) {
      for (const dk of entry.selectableDescendantKeys) {
        const d = index.byKey.get(dk);
        if (d && d.childKeys.length === 0 && !d.disabled && d.selectable) {
          nextExplicit.add(dk);
        }
      }
    } else {
      for (const dk of entry.descendantKeys) nextExplicit.delete(dk);
      nextExplicit.add(targetKey);
    }
  }

  return index.orderedKeys
    .filter((k) => nextExplicit.has(k))
    .map((k) => index.byKey.get(k)!.node.value);
}

function normalizeSearchStr(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function filterTree<V extends TreeNodeValue = TreeNodeValue>(
  roots: TreeNode<V>[],
  query: string,
  customFilter?: (node: TreeNode<V>, q: string) => boolean
): {
  visibleKeys: Set<string>;
  matchedKeys: Set<string>;
  forcedExpandedKeys: Set<string>;
  matchCount: number;
} {
  const q = normalizeSearchStr(query.trim());
  const visibleKeys = new Set<string>();
  const matchedKeys = new Set<string>();
  const forcedExpandedKeys = new Set<string>();

  if (!q) {
    return { visibleKeys, matchedKeys, forcedExpandedKeys, matchCount: 0 };
  }

  const matchesNode = (node: TreeNode<V>): boolean => {
    if (customFilter) return customFilter(node, query.trim());
    if (normalizeSearchStr(node.label).includes(q)) return true;
    if (node.type && normalizeSearchStr(String(node.type)).includes(q)) return true;
    if (node.keywords?.some((kw) => normalizeSearchStr(kw).includes(q))) return true;
    return false;
  };

  const includeSubtree = (node: TreeNode<V>) => {
    const k = treeKey(node.value);
    visibleKeys.add(k);
    for (const child of node.children ?? []) {
      includeSubtree(child);
    }
  };

  const walk = (node: TreeNode<V>, ancestors: string[]): boolean => {
    const k = treeKey(node.value);
    const selfMatched = matchesNode(node);
    let descendantMatched = false;

    for (const child of node.children ?? []) {
      if (walk(child, [...ancestors, k])) {
        descendantMatched = true;
      }
    }

    if (selfMatched) {
      matchedKeys.add(k);
      visibleKeys.add(k);
      for (const anc of ancestors) {
        visibleKeys.add(anc);
        forcedExpandedKeys.add(anc);
      }
      includeSubtree(node);
    } else if (descendantMatched) {
      visibleKeys.add(k);
      forcedExpandedKeys.add(k);
    }

    return selfMatched || descendantMatched;
  };

  for (const root of roots) {
    walk(root, []);
  }

  return {
    visibleKeys,
    matchedKeys,
    forcedExpandedKeys,
    matchCount: matchedKeys.size
  };
}

export function flattenTree<V extends TreeNodeValue = TreeNodeValue>(
  roots: TreeNode<V>[],
  index: TreeIndex<V>,
  expandedKeys: Set<string>,
  visibleKeys?: Set<string>
): FlattenedTreeRow<V>[] {
  const rows: FlattenedTreeRow<V>[] = [];

  const visitList = (nodes: TreeNode<V>[], depth: number) => {
    const filtered = visibleKeys
      ? nodes.filter((n) => visibleKeys.has(treeKey(n.value)))
      : nodes;
    const setSize = filtered.length;

    filtered.forEach((node, idx) => {
      const key = treeKey(node.value);
      const entry = index.byKey.get(key);
      const childList = node.children ?? [];
      const visibleChildren = visibleKeys
        ? childList.filter((c) => visibleKeys.has(treeKey(c.value)))
        : childList;
      const hasChildren = Boolean(visibleChildren.length > 0 || node.hasChildren);
      const isExpanded = hasChildren && expandedKeys.has(key);

      rows.push({
        key,
        node,
        depth,
        posInSet: idx + 1,
        setSize,
        hasChildren,
        isExpanded,
        disabled: entry?.disabled ?? Boolean(node.disabled),
        selectable: entry?.selectable ?? node.selectable !== false
      });

      if (isExpanded && visibleChildren.length > 0) {
        visitList(visibleChildren, depth + 1);
      }
    });
  };

  visitList(roots, 0);
  return rows;
}

export function countTreeLeaves<V extends TreeNodeValue = TreeNodeValue>(
  index: TreeIndex<V>,
  key: string
): number {
  return index.byKey.get(key)?.leafKeys.length ?? 0;
}

// ─── Company Setup & Module Entity Tree Builders ─────────────────────────────

export interface FlatEntityLikeOption {
  value: string | number;
  label: string;
  type?: EntityNodeType;
  parentValue?: string | number | null;
  disabled?: boolean;
  description?: string;
  children?: FlatEntityLikeOption[];
}

export function inferEntityNodeType(label: string, codeOrValue?: string | number): EntityNodeType {
  const valExact = String(codeOrValue ?? '').trim().toUpperCase();
  if (valExact === 'ENT-SA') return 'branch';
  if (valExact === 'ENT-SR' || valExact === 'ENT-LS') return 'outlet';

  const text = `${label} ${codeOrValue ?? ''}`.toLowerCase();
  if (/\b(business\s+group|corporate\s+group|holding)\b/.test(text)) return 'group';
  if (/\bbranch\s+shop\b/.test(text)) return 'branch_shop';
  if (/\b(outlet|store|shop|restaurant|spa|counter|boutique|cafe|kiosk|lounge)\b/.test(text)) {
    return 'outlet';
  }
  if (/\b(branch|plant|factory|division|campus|regional|depot|resort)\b/.test(text)) {
    return 'branch';
  }
  return 'entity';
}

export function getDefaultCompanyEntityTree(): TreeNode<string>[] {
  const activeEntities = entitiesStore.value.filter((e) => e.state === 'active');
  const activeOutlets = outletsStore.value.filter((o) => o.state === 'active');

  const mapType = (key: string): EntityNodeType => {
    if (key === 'business_group') return 'group';
    if (key === 'organization') return 'entity';
    if (key === 'branch') return 'branch';
    if (key === 'branch_shop') return 'branch_shop';
    return 'outlet';
  };

  const nodeMap = new Map<number, TreeNode<string>>();
  for (const ent of activeEntities) {
    nodeMap.set(ent.id, {
      value: String(ent.id),
      label: ent.name,
      type: mapType(ent.entity_type_key),
      keywords: [ent.code, ent.abbreviation],
      children: []
    });
  }

  for (const out of activeOutlets) {
    const parent = nodeMap.get(out.entity_id);
    if (parent) {
      parent.children = parent.children || [];
      parent.children.push({
        value: `OUT-${out.id}`,
        label: out.name,
        type: 'outlet',
        keywords: [out.code]
      });
    }
  }

  const roots: TreeNode<string>[] = [];
  for (const ent of activeEntities) {
    const node = nodeMap.get(ent.id)!;
    if (ent.parent_id !== null && nodeMap.has(ent.parent_id)) {
      const parent = nodeMap.get(ent.parent_id)!;
      parent.children = parent.children || [];
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const pruneEmptyChildren = (list: TreeNode<string>[]) => {
    for (const n of list) {
      if (n.children && n.children.length === 0) {
        delete n.children;
      } else if (n.children) {
        pruneEmptyChildren(n.children);
      }
    }
  };
  pruneEmptyChildren(roots);
  return roots;
}

export function isSyntheticClearOption(opt: FlatEntityLikeOption): boolean {
  const valStr = String(opt.value ?? '').trim().toLowerCase();
  const lblStr = String(opt.label ?? '').trim().toLowerCase();
  if (
    (valStr === '' || valStr === 'all') &&
    /^(all\b|none\b|any\b|select\b)/i.test(lblStr)
  ) {
    return true;
  }
  return false;
}

export function optionsToEntityTree(
  rawOptions: Array<FlatEntityLikeOption | string>
): { tree: TreeNode<string | number>[]; clearOption: FlatEntityLikeOption | null } {
  let clearOption: FlatEntityLikeOption | null = null;
  const normalized: FlatEntityLikeOption[] = [];

  for (const raw of rawOptions) {
    const opt: FlatEntityLikeOption =
      typeof raw === 'string'
        ? { value: raw, label: raw }
        : {
            value: raw.value,
            label: raw.label,
            type: raw.type,
            parentValue: raw.parentValue,
            disabled: raw.disabled,
            description: raw.description,
            children: raw.children
          };
    if (!clearOption && isSyntheticClearOption(opt)) {
      clearOption = opt;
      continue;
    }
    normalized.push(opt);
  }

  if (normalized.length === 0) {
    return { tree: [], clearOption };
  }

  // If explicit nested children already exist, map directly
  if (normalized.some((o) => Array.isArray(o.children) && o.children.length > 0)) {
    const mapRecursive = (item: FlatEntityLikeOption): TreeNode<string | number> => ({
      value: item.value,
      label: item.label,
      type: item.type || inferEntityNodeType(item.label, item.value),
      disabled: item.disabled,
      description: item.description,
      children: item.children?.length ? item.children.map(mapRecursive) : undefined
    });
    return { tree: normalized.map(mapRecursive), clearOption };
  }

  const nodes = new Map<string, TreeNode<string | number>>();
  const metaList = normalized.map((item) => {
    const key = treeKey(item.value);
    const type = item.type || inferEntityNodeType(item.label, item.value);
    const node: TreeNode<string | number> = {
      value: item.value,
      label: item.label,
      type,
      disabled: item.disabled,
      description: item.description,
      children: []
    };
    nodes.set(key, node);
    return { key, item, node, type };
  });

  // Explicit parentValue links
  if (normalized.some((o) => o.parentValue !== undefined && o.parentValue !== null)) {
    const roots: TreeNode<string | number>[] = [];
    for (const m of metaList) {
      const pk = m.item.parentValue !== undefined && m.item.parentValue !== null
        ? treeKey(m.item.parentValue)
        : '';
      if (pk && nodes.has(pk) && pk !== m.key) {
        nodes.get(pk)!.children!.push(m.node);
      } else {
        roots.push(m.node);
      }
    }
    const clean = (list: TreeNode<string | number>[]) => {
      for (const n of list) {
        if (n.children && n.children.length === 0) delete n.children;
        else if (n.children) clean(n.children);
      }
    };
    clean(roots);
    return { tree: roots, clearOption };
  }

  // Known canonical ERP enterprise hierarchies + brand-prefix tree builder
  const knownParents: Record<string, string> = {
    // Procurement string IDs (Sheraton Ethiopia -> Sheraton Addis Branch -> Stockyard Restaurant & Le Spa)
    'ENT-SA': 'ENT-SE',
    'ENT-SR': 'ENT-SA',
    'ENT-LS': 'ENT-SA',
    // Procurement numeric IDs (Entity 2 -> Branch 3 -> Le Spa 6)
    '6': '3',
    // PMS & HR canonical 3-level Entity -> Branch -> Outlet IDs
    '31': '3',
    '311': '31',
    '312': '31',
    '313': '31',
    '7': '3',
    '71': '7',
    '72': '7',
    '9': '3',
    '12': '7',
    '21': '20',
    '211': '21',
    '212': '21',
    '22': '20',
    '221': '22',
    '32': '30',
    '321': '32'
  };

  // Disambiguate '3' -> '2' when '2' is Sheraton Ethiopia and '3' is Sheraton Addis Branch
  if (
    nodes.has('2') &&
    nodes.has('3') &&
    /sheraton/i.test(nodes.get('2')?.label || '') &&
    /branch/i.test(nodes.get('3')?.label || '')
  ) {
    knownParents['3'] = '2';
  }

  const groups = metaList.filter((m) => m.type === 'group' || m.type === 'business_group');
  const entities = metaList.filter((m) => m.type === 'entity' || m.type === 'organization');
  const branches = metaList.filter((m) => m.type === 'branch');
  const branchShops = metaList.filter((m) => m.type === 'branch_shop');

  const brandWord = (label: string) =>
    label
      .trim()
      .split(/[\s—-]+/)[0]
      ?.toLowerCase() || '';

  const findBestParent = (
    m: (typeof metaList)[number]
  ): TreeNode<string | number> | null => {
    const knownParentKey = knownParents[m.key];
    if (knownParentKey && nodes.has(knownParentKey) && knownParentKey !== m.key) {
      const candidate = metaList.find((x) => x.key === knownParentKey);
      // Avoid cyclic or inverted hierarchy when IDs like '3' or '7' mean different labels
      if (
        candidate &&
        ((m.type === 'outlet' && (candidate.type === 'branch' || candidate.type === 'entity')) ||
          (m.type === 'branch' && (candidate.type === 'entity' || candidate.type === 'group')) ||
          (m.type === 'entity' && candidate.type === 'group'))
      ) {
        return candidate.node;
      }
    }

    const bw = brandWord(m.item.label);

    if (m.type === 'entity' && groups.length > 0) {
      const match = groups.find((g) => brandWord(g.item.label) === bw) ?? (groups.length === 1 ? groups[0] : null);
      return match && match.key !== m.key ? match.node : null;
    }

    if (m.type === 'branch') {
      const matchEnt =
        entities.find((e) => brandWord(e.item.label) === bw && e.item.value !== '') ??
        (entities.filter((e) => e.item.value !== '').length === 1
          ? entities.find((e) => e.item.value !== '')
          : null);
      if (matchEnt && matchEnt.key !== m.key) return matchEnt.node;
      const matchGrp = groups.find((g) => brandWord(g.item.label) === bw) ?? (groups.length === 1 ? groups[0] : null);
      return matchGrp && matchGrp.key !== m.key ? matchGrp.node : null;
    }

    if (m.type === 'branch_shop') {
      const matchBr =
        branches.find((b) => brandWord(b.item.label) === bw) ??
        (branches.length === 1 ? branches[0] : null);
      if (matchBr && matchBr.key !== m.key) return matchBr.node;
      const matchEnt =
        entities.find((e) => brandWord(e.item.label) === bw && e.item.value !== '') ??
        (entities.filter((e) => e.item.value !== '').length === 1
          ? entities.find((e) => e.item.value !== '')
          : null);
      if (matchEnt && matchEnt.key !== m.key) return matchEnt.node;
      const matchGrp = groups.find((g) => brandWord(g.item.label) === bw) ?? (groups.length === 1 ? groups[0] : null);
      return matchGrp && matchGrp.key !== m.key ? matchGrp.node : null;
    }

    if (m.type === 'outlet') {
      const matchShop =
        branchShops.find((s) => brandWord(s.item.label) === bw) ??
        (branchShops.length === 1 ? branchShops[0] : null);
      if (matchShop && matchShop.key !== m.key) return matchShop.node;
      const matchBr =
        branches.find((b) => brandWord(b.item.label) === bw) ??
        (branches.length === 1 ? branches[0] : null);
      if (matchBr && matchBr.key !== m.key) return matchBr.node;
      const matchEnt =
        entities.find((e) => brandWord(e.item.label) === bw && e.item.value !== '') ??
        (entities.filter((e) => e.item.value !== '').length === 1
          ? entities.find((e) => e.item.value !== '')
          : null);
      return matchEnt && matchEnt.key !== m.key ? matchEnt.node : null;
    }

    return null;
  };

  const roots: TreeNode<string | number>[] = [];
  for (const m of metaList) {
    const parent = findBestParent(m);
    if (parent) {
      parent.children!.push(m.node);
    } else {
      roots.push(m.node);
    }
  }

  const clean = (list: TreeNode<string | number>[]) => {
    for (const n of list) {
      if (n.children && n.children.length === 0) delete n.children;
      else if (n.children) clean(n.children);
    }
  };
  clean(roots);
  return { tree: roots, clearOption };
}

/**
 * Resolves a single or multi-select `<FormEntitySelect>` filter value (including
 * inherited child Branches/Outlets when a parent Group/Entity is checked) and
 * checks whether `recordValue` matches.
 */
export function matchesEntityFilterSelection(
  rawOptions: Array<FlatEntityLikeOption | string>,
  selected: unknown,
  recordValue: string | number | null | undefined
): boolean {
  if (selected === null || selected === undefined || selected === '' || selected === 'all' || selected === 'All') {
    return true;
  }
  if (Array.isArray(selected)) {
    const valid = selected.filter(
      (v) => v !== null && v !== undefined && String(v) !== '' && String(v).toLowerCase() !== 'all'
    );
    if (valid.length === 0) return true;
    if (recordValue === null || recordValue === undefined) return false;
    const { tree } = optionsToEntityTree(rawOptions);
    const index = buildTreeIndex(tree);
    const { checked } = resolveTreeValue(index, valid, true);
    const allowedSet = new Set([...valid, ...checked].map((v) => String(v)));
    return allowedSet.has(String(recordValue));
  }
  if (recordValue === null || recordValue === undefined) return false;
  return String(recordValue) === String(selected);
}

