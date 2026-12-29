<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import {
  getEligiblePlanningNeedLines,
  mapPlanningNeedToPlanLine,
  type ImportedPlanLinePayload
} from './planningNeedBridge';
import {
  entityOptions,
  organizationUnitOptions,
  formatCurrencyETB
} from './procurementPlanData';

interface Props {
  show: boolean;
  entityId: string;
  fiscalYearId: string;
  currencyId?: string;
  periodStart?: string;
  periodEnd?: string;
  alreadyImportedLineIds?: number[];
}

const props = withDefaults(defineProps<Props>(), {
  currencyId: 'ETB',
  periodStart: '2026-07-01',
  periodEnd: '2027-06-30',
  alreadyImportedLineIds: () => []
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'import', lines: ImportedPlanLinePayload[]): void;
}>();

const searchQuery = ref('');
const filterDepartment = ref('');
const includeAllEntities = ref(false);
const selectedIds = ref<number[]>([]);

watch(
  () => props.show,
  (isOpen) => {
    if (isOpen) {
      searchQuery.value = '';
      filterDepartment.value = '';
      includeAllEntities.value = false;
      selectedIds.value = [];
    }
  }
);

const entityLabel = computed(
  () => entityOptions.find((e) => e.value === props.entityId)?.label || 'Selected Entity'
);

const departmentFilterOptions = computed(() => [
  { value: '', label: 'All Departments' },
  ...organizationUnitOptions.filter((o) => o.value !== '')
]);

const allCandidates = computed(() =>
  getEligiblePlanningNeedLines({
    planEntityId: props.entityId,
    fiscalYearId: props.fiscalYearId,
    includeAllEntities: includeAllEntities.value,
    excludeLineIds: props.alreadyImportedLineIds
  })
);

const filteredCandidates = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return allCandidates.value.filter((c) => {
    if (filterDepartment.value && c.planDepartmentId !== filterDepartment.value) {
      return false;
    }
    if (!q) return true;
    const hay = [
      c.pr.requisition_number,
      c.pr.title,
      c.line.description,
      c.departmentLabel,
      c.categoryLabel
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
});

const isAllSelected = computed(
  () =>
    filteredCandidates.value.length > 0 &&
    filteredCandidates.value.every((c) => selectedIds.value.includes(c.line.id))
);

const toggleSelectAll = (checked: boolean | (string | number)[]) => {
  if (Boolean(checked)) {
    const merged = new Set([
      ...selectedIds.value,
      ...filteredCandidates.value.map((c) => c.line.id)
    ]);
    selectedIds.value = Array.from(merged);
  } else {
    const visible = new Set(filteredCandidates.value.map((c) => c.line.id));
    selectedIds.value = selectedIds.value.filter((id) => !visible.has(id));
  }
};

const toggleRow = (lineId: number, checked: boolean | (string | number)[]) => {
  if (Boolean(checked)) {
    if (!selectedIds.value.includes(lineId)) {
      selectedIds.value.push(lineId);
    }
  } else {
    selectedIds.value = selectedIds.value.filter((id) => id !== lineId);
  }
};

const selectedTotalAmount = computed(() =>
  allCandidates.value
    .filter((c) => selectedIds.value.includes(c.line.id))
    .reduce((sum, c) => sum + c.estimatedTotal, 0)
);

const handleConfirmImport = () => {
  const chosen = allCandidates.value.filter((c) => selectedIds.value.includes(c.line.id));
  if (chosen.length === 0) return;
  const mapped = chosen.map((c) =>
    mapPlanningNeedToPlanLine(c, {
      periodStart: props.periodStart,
      periodEnd: props.periodEnd,
      fallbackEntityId: props.entityId
    })
  );
  emit('import', mapped);
  emit('update:show', false);
};
</script>

<template>
  <QuickCreateModal
    :show="show"
    title="Pull from Annual Planning Needs"
    :showExpandButton="false"
    saveLabel="Save"
    :disabled="selectedIds.length === 0"
    width="lg"
    @update:show="emit('update:show', $event)"
    @save="handleConfirmImport"
  >
    <div class="pull-modal-body">
      <BaseAlert
        type="subtle"
        status="info"
        :title="`Approved Planning Needs · ${includeAllEntities ? 'All Entities' : entityLabel} · ${fiscalYearId}`"
        description="Select approved department annual need lines below to import directly into this plan. Imported lines will automatically link back to their source requisition upon saving."
      />

      <div class="pull-filter-bar">
        <div class="filter-search">
          <FormInput
            v-model="searchQuery"
            label="Search Requisitions or Items"
          />
        </div>
        <div class="filter-dept">
          <FormSelect
            v-model="filterDepartment"
            label="Department"
            placeholder="Select Department"
            :options="departmentFilterOptions"
            clearable
          />
        </div>
      </div>

      <div class="scope-toggle-row">
        <FormCheckbox
          v-model="includeAllEntities"
          label="Include All Entities"
          description="Show open approved annual planning needs across every entity."
        />
      </div>

      <div v-if="filteredCandidates.length === 0" class="empty-needs-box">
        <p class="empty-needs-title">No open approved annual planning needs match this scope</p>
        <p class="empty-needs-sub">
          Departments submit annual needs in Purchase Requisitions using Type = Annual Planning Need. Already linked or unapproved lines are excluded.
        </p>
      </div>

      <div v-else class="needs-table-shell">
        <div class="table-scroll-x">
          <table class="needs-table">
            <thead>
              <tr>
                <th class="th-check">
                  <FormCheckbox size="sm"
                    :modelValue="isAllSelected"
                    @update:modelValue="toggleSelectAll"
                  />
                </th>
                <th>Item</th>
                <th>Department</th>
                <th class="th-right">Approved Qty</th>
                <th class="th-right">Est. Total</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in filteredCandidates"
                :key="item.line.id"
                :class="{ 'is-selected': selectedIds.includes(item.line.id) }"
                @click="toggleRow(item.line.id, !selectedIds.includes(item.line.id))"
              >
                <td class="td-check" @click.stop>
                  <FormCheckbox size="sm"
                    :modelValue="selectedIds.includes(item.line.id)"
                    @update:modelValue="(val) => toggleRow(item.line.id, val)"
                  />
                </td>
                <td>
                  <div class="item-primary">{{ item.line.description }}</div>
                  <div class="item-sub">
                    {{ item.pr.requisition_number }} · Line {{ item.line.line_number }} · {{ item.categoryLabel }}
                  </div>
                </td>
                <td>
                  <BaseBadge color="blue" size="sm">{{ item.departmentLabel }}</BaseBadge>
                </td>
                <td class="td-right">
                  <span class="num-val">{{ item.approvedQty.toLocaleString('en-US') }} {{ item.line.measurement_id || '' }}</span>
                </td>
                <td class="td-right">
                  <span class="num-total"><MoneyValue :value="formatCurrencyETB(item.estimatedTotal, item.pr.currency_id || currencyId)" /></span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <template #footer-left>
      <div class="selection-summary">
        <span class="summary-count">
          {{ selectedIds.length }} line{{ selectedIds.length === 1 ? '' : 's' }} selected
        </span>
        <span v-if="selectedIds.length > 0" class="summary-sep">·</span>
        <span v-if="selectedIds.length > 0" class="summary-amount">
          <MoneyValue :value="formatCurrencyETB(selectedTotalAmount, currencyId)" />
        </span>
      </div>
    </template>
  </QuickCreateModal>
</template>

<style scoped>
.pull-modal-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pull-filter-bar {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 14px;
}

.scope-toggle-row {
  display: flex;
  align-items: center;
}

.needs-table-shell {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  overflow: hidden;
  max-height: 310px;
  overflow-y: auto;
}

.needs-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--qmt-font-size-sm, 13px);
}

.needs-table thead tr {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.needs-table th {
  padding: 10px 12px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.needs-table td {
  padding: 12px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-secondary, #404040);
  vertical-align: middle;
}

.needs-table tbody tr {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.needs-table tbody tr:last-child td {
  border-bottom: none;
}

.needs-table tbody tr:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.needs-table tbody tr.is-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.needs-table tbody tr.is-selected:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.th-check,
.td-check {
  width: 40px;
  text-align: center;
}

.th-right,
.td-right {
  text-align: left;
  white-space: nowrap;
}

.item-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.item-sub {
  margin-top: 2px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.num-val {
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.num-total {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.empty-needs-box {
  padding: 28px 20px;
  border: 1px dashed var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  text-align: center;
}

.empty-needs-title {
  margin: 0 0 4px 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-needs-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.selection-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
}

.summary-count {
  color: var(--alias-color-text-tertiary, #737373);
}

.summary-sep {
  color: var(--alias-color-border-subtle, #e5e5e5);
}

.summary-amount {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}
</style>
