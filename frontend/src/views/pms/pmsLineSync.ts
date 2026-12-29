import type { Ref } from 'vue';

/**
 * Saves the child `[LINE]` rows of one parent without re-minting their ids.
 *
 * A draft row whose id matches a stored row of the same parent updates that row in place; any
 * other draft row is new and gets the next free id; stored rows no longer in the draft are
 * removed. Records elsewhere that point at a kept row therefore stay linked after an edit.
 *
 * Returns draft id -> stored id, so `parent_id` trees can be re-pointed by the caller's `build`.
 */
export function syncChildRows<T extends { id: number }, D extends { id: number | string }>(opts: {
  store: Ref<T[]>;
  belongs: (row: T) => boolean;
  drafts: D[];
  build: (draft: D, id: number, index: number, idMap: Map<string, number>, existing: T | undefined) => T;
}): Map<string, number> {
  const { store, belongs, drafts, build } = opts;
  const existingById = new Map<number, T>();
  for (const row of store.value) {
    if (belongs(row)) existingById.set(row.id, row);
  }

  let nextId = store.value.reduce((acc, row) => Math.max(acc, row.id), 0) + 1;
  const idMap = new Map<string, number>();
  const claimed = new Set<number>();
  for (const draft of drafts) {
    const draftId = Number(draft.id);
    if (existingById.has(draftId) && !claimed.has(draftId)) {
      idMap.set(String(draft.id), draftId);
      claimed.add(draftId);
    } else {
      idMap.set(String(draft.id), nextId);
      nextId += 1;
    }
  }

  const saved = drafts.map((draft, index) => {
    const id = idMap.get(String(draft.id))!;
    const existing = existingById.get(id);
    const built = build(draft, id, index, idMap, existing);
    // Keep the stored object so anything holding a reference to it sees the update.
    return existing ? Object.assign(existing, built) : built;
  });

  store.value = [...store.value.filter((row) => !belongs(row)), ...saved];
  return idMap;
}

/** Stored child rows of a parent that the draft no longer contains (i.e. the user removed them). */
export function findRemovedChildRows<T extends { id: number }>(
  stored: T[],
  drafts: Array<{ id: number | string }>
): T[] {
  const kept = new Set(drafts.map((d) => Number(d.id)));
  return stored.filter((row) => !kept.has(row.id));
}
