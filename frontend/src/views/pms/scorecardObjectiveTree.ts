import type { ScorecardMeasureRecord, ScorecardObjectiveRecord } from './scorecardData';

export interface ObjectiveRow {
  objective: ScorecardObjectiveRecord;
  depth: number;
  childCount: number;
}

/** Each parent objective followed by its children, skipping what sits under a closed parent. */
export function buildObjectiveRows(
  objectives: ScorecardObjectiveRecord[],
  collapsed: ReadonlySet<number>
): ObjectiveRow[] {
  const ids = new Set(objectives.map((o) => o.id));
  const rows: ObjectiveRow[] = [];
  const walk = (list: ScorecardObjectiveRecord[], depth: number) =>
    list.forEach((objective) => {
      const children = objectives.filter((o) => o.parent_id === objective.id);
      rows.push({ objective, depth, childCount: children.length });
      if (!collapsed.has(objective.id)) walk(children, depth + 1);
    });
  walk(objectives.filter((o) => o.parent_id === null || !ids.has(o.parent_id)), 0);
  return rows;
}

/** Measures in the objectives' order, each composite followed by its components. */
export function orderMeasures(
  objectiveRows: ObjectiveRow[],
  measures: ScorecardMeasureRecord[]
): ScorecardMeasureRecord[] {
  const ids = new Set(measures.map((m) => m.id));
  const byOrder = [...measures].sort((a, b) => a.order - b.order);
  return objectiveRows.flatMap(({ objective }) =>
    byOrder
      .filter(
        (m) => m.scorecard_objective_id === objective.id && !(m.component_of_id && ids.has(m.component_of_id))
      )
      .flatMap((m) => [m, ...byOrder.filter((c) => c.component_of_id === m.id)])
  );
}
