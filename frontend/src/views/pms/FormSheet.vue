<script setup lang="ts">
import { computed } from 'vue';
import defaultLogoUrl from '../../assets/Logo.png';
import { formDataElementOptions } from './monitoringSetupData';

/** One column as the sheet needs it; `parent` is the key of the heading it sits under. */
export interface SheetColumn {
  key: string;
  parent: string | null;
  label: string;
  dataElement: string | null;
  formula: string | null;
  width: number | null;
  visible: boolean;
}

const props = withDefaults(
  defineProps<{
    name: string;
    entity?: string;
    formNumber?: string | null;
    orientation?: 'portrait' | 'landscape' | '' | null;
    headerNote?: string | null;
    footerNote?: string | null;
    columns: SheetColumn[];
    /** Off inside the print drawer, which has its own logo and title. */
    showHeading?: boolean;
    /** Off for real paper: prints empty rows instead of sample values. */
    showSamples?: boolean;
  }>(),
  {
    entity: '',
    formNumber: null,
    orientation: null,
    headerNote: null,
    footerNote: null,
    showHeading: true,
    showSamples: true
  }
);

/** Made-up values, only to show how the printed form reads. */
const samples: Record<string, string[]> = {
  'ScorecardPerspective.perspective_id': ['Customer', 'Finance', 'Internal Process'],
  'ScorecardPerspective.weight_percent': ['40%', '30%', '30%'],
  'ScorecardObjective.name': ['Improve service speed', 'Control spending', 'Simplify approvals'],
  'ScorecardObjective.weight_percent': ['40%', '30%', '30%'],
  'ScorecardMeasure.name': ['Requests closed on time', 'Budget used', 'Approval days'],
  'ScorecardMeasure.weight_percent': ['40%', '30%', '30%'],
  'ScorecardMeasure.target_value': ['95%', '90%', '3 days'],
  'ScorecardMeasureActual.actual_value': ['92%', '88%', '4 days'],
  'ScorecardMeasureActual.achievement_percent': ['97%', '98%', '75%'],
  'ScorecardActivity.name': ['Train front desk staff', 'Review monthly budget', 'Map approval steps'],
  'ScorecardActivityTarget.target_value': ['10', '3', '1'],
  'ScorecardActivityTarget.actual_value': ['8', '3', '1'],
  'PerformanceReviewEmployee.period_score': ['4', '3', '5']
};

const plainText = (html?: string | null) =>
  (html ?? '')
    .replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();

const shown = computed(() => props.columns.filter((c) => c.visible));
const childrenOf = (key: string) => shown.value.filter((c) => c.parent === key);
const heads = computed(() =>
  shown.value.filter((c) => !c.parent).map((column) => ({ column, children: childrenOf(column.key) }))
);
const hasGroups = computed(() => heads.value.some((h) => h.children.length > 0));
/** The columns that hold values, left to right. */
const leaves = computed(() => heads.value.flatMap((h) => (h.children.length ? h.children : [h.column])));

const cellText = (column: SheetColumn, row: number): string => {
  if (!props.showSamples) return '';
  if (column.formula) return `= ${column.formula}`;
  return column.dataElement ? (samples[column.dataElement]?.[row] ?? '') : '';
};
const sourceText = (column: SheetColumn) =>
  column.formula
    ? `Calculated: ${column.formula}`
    : (formDataElementOptions.find((o) => o.value === column.dataElement)?.label ?? 'Nothing chosen yet');
const widthOf = (column: SheetColumn) => (column.width ? `${column.width}%` : undefined);
</script>

<template>
  <div class="form-sheet" :class="[`is-${orientation || 'portrait'}`, { 'is-bare': !showHeading }]">
    <header v-if="showHeading" class="sheet-head">
      <img :src="defaultLogoUrl" alt="" class="sheet-logo" />
      <div class="sheet-titles">
        <span class="sheet-name">{{ name || 'Form Name' }}</span>
        <span v-if="entity" class="sheet-entity">{{ entity }}</span>
      </div>
      <span v-if="formNumber" class="sheet-number">{{ formNumber }}</span>
    </header>

    <p v-if="plainText(headerNote)" class="sheet-note">{{ plainText(headerNote) }}</p>

    <table v-if="leaves.length" class="sheet-table">
      <thead>
        <tr>
          <th
            v-for="{ column, children } in heads"
            :key="column.key"
            :colspan="children.length || 1"
            :rowspan="hasGroups && !children.length ? 2 : 1"
            :style="{ width: widthOf(column) }"
            :class="{ 'is-group': children.length }"
          >
            {{ column.label || 'Heading' }}
          </th>
        </tr>
        <tr v-if="hasGroups">
          <template v-for="{ children } in heads">
            <th v-for="child in children" :key="child.key" :style="{ width: widthOf(child) }">
              {{ child.label || 'Heading' }}
            </th>
          </template>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in 3" :key="row">
          <td v-for="column in leaves" :key="column.key" :title="sourceText(column)">{{ cellText(column, row - 1) }}</td>
        </tr>
      </tbody>
    </table>
    <div v-else class="sheet-empty">Add columns to see them here.</div>

    <p v-if="plainText(footerNote)" class="sheet-note sheet-foot">{{ plainText(footerNote) }}</p>
  </div>
</template>

<style scoped>
/* Paper stays white in dark mode, as in the shared print preview. */
.form-sheet {
  --sheet-text: var(--primitive-color-neutral-700, #404040);
  --sheet-muted: var(--primitive-color-neutral-500, #737373);
  --sheet-line: var(--primitive-color-neutral-300, #d4d4d4);
  width: 100%;
  max-width: 720px;
  aspect-ratio: 210 / 297;
  box-sizing: border-box;
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: white;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--sheet-text);
  font-family: var(--qmt-font-family-sans);
  text-align: left;
}
.form-sheet.is-landscape {
  max-width: 980px;
  aspect-ratio: 297 / 210;
}
.form-sheet.is-bare {
  max-width: none;
  aspect-ratio: auto;
  padding: 0;
  border: none;
}
.sheet-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--sheet-line);
}
.sheet-logo {
  width: 40px;
  height: 40px;
  object-fit: contain;
}
.sheet-titles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.sheet-name {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 24px;
}
.sheet-entity,
.sheet-number,
.sheet-note {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--sheet-muted);
}
.sheet-note {
  margin: 0;
  white-space: pre-line;
}
.sheet-foot {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--sheet-line);
}
.is-bare .sheet-foot {
  margin-top: 0;
}
.sheet-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
}
.sheet-table th,
.sheet-table td {
  border: 1px solid var(--sheet-line);
  padding: 8px 10px;
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
}
.sheet-table th {
  font-weight: 600;
  background: var(--primitive-color-neutral-50, #fafafa);
}
.sheet-table th.is-group {
  text-align: center;
}
.sheet-table td {
  height: 34px;
  box-sizing: border-box;
  color: var(--sheet-muted);
}
.sheet-empty {
  padding: 32px 16px;
  border: 1px dashed var(--sheet-line);
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--sheet-muted);
}
</style>
