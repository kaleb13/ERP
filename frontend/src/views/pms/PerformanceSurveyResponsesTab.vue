<!--
  Responses table and answer modal for one survey, shared by the survey Create, Edit and Detail pages.
  Each response is a parent row; its criterion answers are sub-rows, collapsed until the row is opened.
  View partial only: it composes AppDataTable, BaseModal, MetricCard and the QMT form controls.
  The parent owns the rows: Create and Edit keep them as drafts until Save, Detail writes them at once.
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Edit2, Eye, MoreVertical, Plus, Trash2, Printer } from 'lucide-vue-next';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import HierarchyLeadCell from '../../components/common/tables/HierarchyLeadCell.vue';
import PerformanceSurveyResponseModal from './PerformanceSurveyResponseModal.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate } from '../../utils/dateFormat';
import { triggerDossierPrint } from './pmsDossierExport';
import {
  createResponseDraft,
  describeRespondent,
  draftAnswerScore,
  getCriteriaSetPoints,
  getLeafCriteria,
  respondentTypeLabel,
  respondentTypeOptions,
  type RespondentRecord,
  type ResponseDraft,
  type SurveyWindow
} from './performanceSurveyData';

export interface SurveyResponseRow extends RespondentRecord {
  /** Negative for a response that is not saved yet. */
  id: number;
  score: number | null;
  submitted_at: string;
}

const props = withDefaults(
  defineProps<{
    rows: SurveyResponseRow[];
    /** Returns an editable copy of the response behind a row. */
    loadDraft: (id: number) => ResponseDraft;
    setId: number;
    entityId: number;
    groupId: number | null;
    window: SurveyWindow;
    /** Responses can only change while the survey is open. */
    canEdit: boolean;
    title: string;
    subtitle: string;
    emptyText?: string;
    /** Heading and code of the printed responses table. */
    printTitle?: string;
    printCode?: string;
  }>(),
  { emptyText: 'No responses recorded yet.', printTitle: 'Survey Responses', printCode: 'PSV' }
);

const emit = defineEmits<{
  (e: 'save', draft: ResponseDraft): void;
  (e: 'remove', id: number): void;
}>();

const MASKED_TEXT = 'Hidden for anonymous response';

const { confirmDelete } = useConfirmDelete();

const search = ref('');
const sortKey = ref('submitted');
const sortOrder = ref<'asc' | 'desc'>('desc');
const page = ref(1);
const perPage = ref(10);
const typeFilter = ref('');
const submittedFilter = ref('');

const activeFilterCount = computed(() => [typeFilter.value, submittedFilter.value].filter(Boolean).length);

function resetFilters() {
  typeFilter.value = '';
  submittedFilter.value = '';
}

const columns: ColumnDef[] = [
  { key: 'respondent', label: 'Respondent / Criterion', visible: true, hideable: false },
  { key: 'type', label: 'Type / Rating', visible: true },
  { key: 'score', label: 'Score', visible: true },
  { key: 'submitted', label: 'Submitted', visible: true },
  { key: 'comment', label: 'Comment', visible: true }
];
const sortOptions: SortOption[] = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'respondent', label: 'Respondent' },
  { key: 'score', label: 'Score' }
];

const isAnonymous = (row: RespondentRecord) => row.respondent_type_lookup_value_id === 'anonymous';

const displayRows = computed(() =>
  props.rows.map((row) => {
    const respondent = describeRespondent(row);
    const comment = isAnonymous(row) && row.comment ? MASKED_TEXT : row.comment || '—';
    return {
      row,
      name: respondent.name,
      sub: isAnonymous(row) ? (row.id > 0 ? `Response ${row.id}` : 'New response') : respondent.sub,
      type: respondentTypeLabel(row.respondent_type_lookup_value_id),
      comment
    };
  })
);

const filteredRows = computed(() => {
  const query = search.value.trim().toLowerCase();
  const matches = displayRows.value.filter(
    (item) =>
      (!typeFilter.value || item.row.respondent_type_lookup_value_id === typeFilter.value) &&
      (!submittedFilter.value || item.row.submitted_at.slice(0, 10) === submittedFilter.value) &&
      (!query || [item.name, item.sub, item.type, item.comment].some((text) => text.toLowerCase().includes(query)))
  );
  const direction = sortOrder.value === 'asc' ? 1 : -1;
  return matches.sort((a, b) => {
    switch (sortKey.value) {
      case 'respondent': return a.name.localeCompare(b.name) * direction;
      case 'score': return ((a.row.score ?? -1) - (b.row.score ?? -1)) * direction;
      default: return (a.row.submitted_at < b.row.submitted_at ? -1 : a.row.submitted_at > b.row.submitted_at ? 1 : 0) * direction;
    }
  });
});

const pagedRows = computed(() => filteredRows.value.slice((page.value - 1) * perPage.value, page.value * perPage.value));

watch([search, perPage, typeFilter, submittedFilter], () => {
  page.value = 1;
});
watch(() => filteredRows.value.length, (length) => {
  page.value = Math.min(page.value, Math.max(1, Math.ceil(length / perPage.value)));
});

/** Prints the responses as filtered and sorted on screen. */
function printTable() {
  triggerDossierPrint({
    title: props.printTitle,
    code: props.printCode,
    metadata: [{ label: 'Responses', value: String(filteredRows.value.length) }],
    tableTitle: props.title,
    columns: ['Respondent', 'Type', 'Score', 'Submitted', 'Comment'],
    rows: filteredRows.value.map((item) => [
      item.name,
      item.type,
      item.row.score !== null ? `${item.row.score.toFixed(2)}%` : '—',
      formatDisplayDate(item.row.submitted_at.slice(0, 10)),
      item.comment
    ])
  });
}

// ─── Answer sub-rows ────────────────────────────────────────────────────────

/** Responses whose answers are showing; every response starts collapsed. */
const expanded = ref<Record<number, boolean>>({});

function toggleRow(id: number) {
  expanded.value[id] = !expanded.value[id];
}

const criteria = computed(() => getLeafCriteria(props.setId));
const points = computed(() => getCriteriaSetPoints(props.setId));

/** The criterion answers of one response, read from a copy of the stored response. */
function answerRows(row: SurveyResponseRow) {
  const draft = props.loadDraft(row.id);
  const masked = row.id > 0 && isAnonymous(row);
  return criteria.value.map((criterion) => {
    const answer = draft.answers[criterion.id];
    const point = points.value.find((item) => String(item.id) === String(answer?.pointId ?? ''));
    const score = draftAnswerScore(draft, criterion);
    return {
      id: criterion.id,
      name: `${criterion.name} (${criterion.weight_percent.toFixed(2)}%)`,
      rating: point ? `${point.name} (${point.score_percent.toFixed(0)}%)` : '—',
      score: score === null ? '—' : `${score.toFixed(2)}%`,
      comment: answer?.comment ? (masked ? MASKED_TEXT : answer.comment) : '—'
    };
  });
}

// ─── Modal ──────────────────────────────────────────────────────────────────

const responseModal = ref<InstanceType<typeof PerformanceSurveyResponseModal> | null>(null);

function openNew() {
  if (props.canEdit) responseModal.value?.open(createResponseDraft(props.setId, props.groupId), false);
}

function openRow(id: number) {
  if (props.canEdit) responseModal.value?.open(props.loadDraft(id), false);
}

async function remove(id: number, name: string) {
  if (await confirmDelete({ entityType: 'Response', entityName: name })) emit('remove', id);
}

function rowActions(id: number, name: string): DropdownMenuItem[] {
  return [
    {
      key: 'view',
      label: expanded.value[id] ? 'Hide Answers' : 'View Answers',
      icon: Eye,
      onClick: () => toggleRow(id)
    },
    { key: 'edit', label: 'Edit', icon: Edit2, disabled: !props.canEdit, onClick: () => openRow(id) },
    { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', disabled: !props.canEdit, onClick: () => remove(id, name) }
  ];
}

defineExpose({ openNew });
</script>

<template>
  <div class="responses-tab">
    <AppDataTable
      v-model:searchQuery="search"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="page"
      v-model:perPage="perPage"
      :title="title"
      :subtitle="subtitle"
      searchPlaceholder="Search response..."
      :columns="columns"
      :showColumns="false"
      :showFilter="true"
      :filterCount="activeFilterCount"
      @resetFilter="resetFilters"
      :showSort="true"
      :sortOptions="sortOptions"
      :totalEntries="filteredRows.length"
      cellDensity="compact"
      headerColor="gray"
    >
      <template #actions>
        <slot name="actions" />
        <AppButton variant="secondary-gray" size="sm" @click="printTable">
          <template #icon-left><Printer :size="15" /></template>
          Print
        </AppButton>
        <AppButton v-if="canEdit" variant="primary" size="sm" @click="openNew">
          <template #icon-left><Plus :size="15" /></template>
          Create Response
        </AppButton>
      </template>
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="typeFilter"
            label="Type"
            placeholder="Select Type"
            :options="[{ value: '', label: 'All Types' }, ...respondentTypeOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormInput v-model="submittedFilter" type="date" label="Submitted" />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="sm" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>
      <template v-if="$slots.notice" #pre-table><slot name="notice" /></template>
      <table class="erp-table">
        <thead>
          <tr>
            <th v-for="column in columns" :key="column.key" :class="{ 'th-lead': column.key === 'respondent' }">
              {{ column.label }}
            </th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="pagedRows.length === 0">
            <td :colspan="columns.length + 1" class="td-empty">
              {{ rows.length === 0 ? emptyText : 'No responses match your search or filters.' }}
            </td>
          </tr>
          <template v-for="item in pagedRows" :key="item.row.id">
          <tr class="tr-clickable" @click="toggleRow(item.row.id)">
            <td class="td-lead td-tree-lead">
              <HierarchyLeadCell
                :display-text="item.name"
                :editable="false"
                :is-group-header="true"
                :expanded="Boolean(expanded[item.row.id])"
                :group-hint="item.sub"
                @toggle="toggleRow(item.row.id)"
              />
            </td>
            <td>{{ item.type }}</td>
            <td class="tabular-nums">{{ item.row.score !== null ? `${item.row.score.toFixed(2)}%` : '—' }}</td>
            <td class="tabular-nums">{{ formatDisplayDate(item.row.submitted_at.slice(0, 10)) }}</td>
            <td><span class="cell-line cell-line--wide" :title="item.comment">{{ item.comment }}</span></td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="rowActions(item.row.id, item.name)" align="right">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-action-dots" :aria-label="`Actions for ${item.name}`" @click="toggle">
                    <MoreVertical :size="18" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
          <template v-if="expanded[item.row.id]">
            <tr v-if="criteria.length === 0" class="tr-answer">
              <td :colspan="columns.length + 1" class="td-empty">No criteria in this criteria set.</td>
            </tr>
            <tr v-for="answer in answerRows(item.row)" :key="`${item.row.id}-${answer.id}`" class="tr-answer">
              <td class="td-lead td-tree-lead">
                <HierarchyLeadCell :display-text="answer.name" :editable="false" :is-child="true" />
              </td>
              <td>{{ answer.rating }}</td>
              <td class="tabular-nums">{{ answer.score }}</td>
              <td>—</td>
              <td><span class="cell-line cell-line--wide" :title="answer.comment">{{ answer.comment }}</span></td>
              <td class="td-actions"></td>
            </tr>
          </template>
          </template>
        </tbody>
      </table>
    </AppDataTable>

    <PerformanceSurveyResponseModal
      ref="responseModal"
      :set-id="setId"
      :entity-id="entityId"
      :group-id="groupId"
      :window="window"
      @save="(draft) => emit('save', draft)"
    />
  </div>
</template>

<style scoped>
.td-tree-lead {
  max-width: 320px;
}

.td-tree-lead :deep(.hierarchy-lead-cell) {
  padding-left: 0;
  padding-right: 0;
}

.td-tree-lead :deep(.hierarchy-lead-cell.is-child) {
  padding-left: 26px;
}

.tr-answer,
.tr-answer .td-actions {
  background-color: var(--alias-color-background-primary) !important;
}

.cell-line {
  display: block;
  max-width: var(--cell-line-max, 220px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-line--wide {
  --cell-line-max: 320px;
}
.tr-clickable {
  cursor: pointer;
}

.td-empty {
  padding: 32px 24px !important;
  color: var(--alias-color-text-tertiary) !important;
}

</style>
