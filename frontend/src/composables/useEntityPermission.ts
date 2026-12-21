import { computed, ref } from 'vue';
import type { TreeNode, TreeNodeValue } from '../components/common/forms/treeSelectModel';

export type EntityPermissionMode = 'all' | 'scoped' | 'locked';

const STORAGE_MODE_KEY = 'haleta_entity_permission_mode';
const STORAGE_LEGACY_KEY = 'haleta_can_select_entity';

if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem(STORAGE_MODE_KEY);
    window.localStorage.removeItem(STORAGE_LEGACY_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

const permissionModeState = ref<EntityPermissionMode>('all');

/**
 * Preferred default entity identifiers/names for a single-entity locked user
 * across Company Setup, HR, PMS, and Procurement catalogs.
 */
const PREFERRED_USER_ENTITY_TOKENS = [
  'ent-sa',
  'ent-se',
  '3',
  '201',
  '1',
  'haleta group hq',
  'haleta addis ababa hq',
  'haleta addis ababa',
  'qelem meda',
  'sheraton ethiopia',
  'qmt bole',
  'qmt bole branch'
];

export function resolveLockedEntityValue<V extends TreeNodeValue = TreeNodeValue>(
  roots: TreeNode<V>[]
): V | undefined {
  const flat: TreeNode<V>[] = [];
  const walk = (nodes: TreeNode<V>[]) => {
    for (const n of nodes) {
      if (!n.disabled && n.selectable !== false && String(n.value ?? '') !== '') {
        flat.push(n);
      }
      if (n.children?.length) walk(n.children);
    }
  };
  walk(roots);

  if (flat.length === 0) return undefined;

  for (const token of PREFERRED_USER_ENTITY_TOKENS) {
    const byVal = flat.find((n) => String(n.value).trim().toLowerCase() === token);
    if (byVal) return byVal.value;
    const byLabel = flat.find((n) => n.label.trim().toLowerCase() === token);
    if (byLabel) return byLabel.value;
  }

  return flat[0].value;
}

/**
 * Applies per-node permission scoping to an entity hierarchy:
 * - If explicit `allowedValues` are supplied, only matching nodes (and their descendants unless explicitly restricted) remain selectable;
 *   parents stay openable/browsable, while unauthorized nodes (and per Figma rules, any parent with an unauthorized child cannot be bulk-selected as a whole) are marked `disabled: true`.
 * - In global `'scoped'` simulation mode (when `allowedValues` is omitted), grants access to primary Addis/HQ/Bole/Sheraton branches while marking regional/secondary sibling branches `disabled: true` so Figma's partial-permission tree behavior is live and verifiable.
 */
export function applyEntityNodePermissions<V extends TreeNodeValue = TreeNodeValue>(
  roots: TreeNode<V>[],
  options: {
    mode: EntityPermissionMode;
    allowedValues?: Array<string | number>;
  }
): TreeNode<V>[] {
  const { mode, allowedValues } = options;
  const hasExplicitAllowList = Array.isArray(allowedValues) && allowedValues.length > 0;

  if (!hasExplicitAllowList && mode !== 'scoped') {
    return roots;
  }

  const allowedSet = hasExplicitAllowList
    ? new Set(allowedValues!.map((v) => String(v).trim().toLowerCase()))
    : null;

  // Collect all selectable non-empty nodes to decide default scoped subset when simulating 'scoped' mode
  const allFlat: TreeNode<V>[] = [];
  const collect = (nodes: TreeNode<V>[]) => {
    for (const n of nodes) {
      if (String(n.value ?? '') !== '') allFlat.push(n);
      if (n.children?.length) collect(n.children);
    }
  };
  collect(roots);

  if (!hasExplicitAllowList && allFlat.length <= 1) {
    return roots;
  }

  const isScopedDefaultAllowed = (node: TreeNode<V>, idxInSiblings: number, depth: number): boolean => {
    if (String(node.value ?? '') === '') return true;
    const valLower = String(node.value).trim().toLowerCase();
    const lblLower = node.label.trim().toLowerCase();
    // Explicitly mark regional / hospitality / industrial / factory / dire dawa / hawassa / bahir dar / mekanisa / grand hotel / mola as unauthorized in scoped demo mode
    if (
      /\b(hawassa|dire\s*dawa|bahir\s*dar|mekanisa|newyork|koye|grand\s*hotel|mola|resort|lalibela|adama|harar)\b/.test(
        lblLower
      ) ||
      valLower === 'ent-sr' ||
      valLower === '9' ||
      valLower === '20' ||
      valLower === '30' ||
      valLower === '301' ||
      valLower === '401'
    ) {
      return false;
    }
    if (depth > 0 && idxInSiblings >= 2) return false;
    return true;
  };

  const cloneWithPermissions = (
    nodes: TreeNode<V>[],
    depth: number,
    ancestorExplicitlyAllowed: boolean
  ): { list: TreeNode<V>[]; anyAllowed: boolean } => {
    let anyAllowedInLevel = false;

    const mapped = nodes.map((node, idx) => {
      const keyLower = String(node.value ?? '').trim().toLowerCase();
      const selfMatchesAllow = allowedSet
        ? allowedSet.has(keyLower) ||
          allowedSet.has(node.label.trim().toLowerCase()) ||
          ancestorExplicitlyAllowed
        : isScopedDefaultAllowed(node, idx, depth);

      if (node.children && node.children.length > 0) {
        const childRes = cloneWithPermissions(
          node.children,
          depth + 1,
          Boolean(allowedSet && (allowedSet.has(keyLower) || allowedSet.has(node.label.trim().toLowerCase())))
        );
        const permitted = Boolean(selfMatchesAllow || childRes.anyAllowed);
        if (permitted) anyAllowedInLevel = true;

        // If every child under a parent is disabled, disable the parent; if some children are disabled and parent itself wasn't explicitly granted all-subtree, keep parent enabled so clicking it selects permitted children per Figma TreeSelect rules!
        const allChildrenDisabled = childRes.list.every((c) => c.disabled);
        const isDisabled = Boolean(node.disabled || (!selfMatchesAllow && allChildrenDisabled));

        return {
          ...node,
          disabled: isDisabled,
          children: childRes.list
        };
      }

      const isDisabled = Boolean(node.disabled || !selfMatchesAllow);
      if (!isDisabled) anyAllowedInLevel = true;
      return {
        ...node,
        disabled: isDisabled
      };
    });

    return { list: mapped, anyAllowed: anyAllowedInLevel };
  };

  const res = cloneWithPermissions(roots, 0, false);
  // Safety guard: ensure at least 1 node remains enabled
  if (!res.anyAllowed) return roots;
  return res.list;
}

export function useEntityPermission() {
  const entityPermissionMode = computed(() => permissionModeState.value);
  const canSelectEntity = computed(() => permissionModeState.value !== 'locked');
  const isScopedEntityAccess = computed(() => permissionModeState.value === 'scoped');

  const setEntityPermissionMode = (mode: EntityPermissionMode) => {
    permissionModeState.value = mode;
  };

  const setCanSelectEntity = (allowed: boolean) => {
    setEntityPermissionMode(allowed ? 'all' : 'locked');
  };

  const cycleEntityPermissionMode = () => {
    const order: EntityPermissionMode[] = ['all', 'scoped', 'locked'];
    const next = order[(order.indexOf(permissionModeState.value) + 1) % order.length];
    setEntityPermissionMode(next);
  };

  const toggleCanSelectEntity = () => {
    setCanSelectEntity(!canSelectEntity.value);
  };

  return {
    entityPermissionMode,
    canSelectEntity,
    isScopedEntityAccess,
    setEntityPermissionMode,
    setCanSelectEntity,
    cycleEntityPermissionMode,
    toggleCanSelectEntity,
    applyEntityNodePermissions,
    resolveLockedEntityValue
  };
}
