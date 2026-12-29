<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CopyPlus, Edit2, MoreVertical, ExternalLink } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import { useToast } from '../../../composables/useToast';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../../utils/dateFormat';
import { ratingScalesStore } from '../ratingScaleData';
import {
  getD1CommitteeName,
  getD1EmployeeName,
  getD1EntityName,
  getD1PositionName,
  getD1UnitName,
  humanizeCode
} from './d1Shared';
import { getPerspectiveName } from './pmsFrameworkData';
import {
  measuresStore,
  measureAccountabilitiesStore,
  getAccountabilityHolderType,
  getMeasureName,
  getPolarityColor,
  supersedeMeasureVersion,
  type MeasureAccountabilityRow
} from './measuresData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openStateModal } = useStatusTransitionModal();

const measure = computed(() =>
  measuresStore.value.find((m) => m.id === Number(route.params.id)) || measuresStore.value[0]
);

const activeTab = ref<'accountability' | 'scoring' | 'collection' | 'flags'>('accountability');

const accountabilities = computed(() =>
  measureAccountabilitiesStore.value
    .filter((a) => a.measure_id === measure.value?.id)
    .sort((a, b) => a.order - b.order)
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'accountability', label: 'Accountability', count: accountabilities.value.length },
  { id: 'scoring', label: 'Scoring & Formula' },
  { id: 'collection', label: 'Collection & Quality' },
  { id: 'flags', label: 'Governance & Flags' }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Measure Dictionary', to: '/pms/measures' },
  { label: measure.value?.name || 'Measure' }
]);

function getHolderLabel(row: MeasureAccountabilityRow): string {
  if (row.employee_id !== null) return getD1EmployeeName(row.employee_id);
  if (row.job_position_id !== null) return getD1PositionName(row.job_position_id);
  if (row.organization_unit_id !== null) return getD1UnitName(row.organization_unit_id);
  if (row.committee_id !== null) return getD1CommitteeName(row.committee_id);
  return humanizeCode(row.holder_rule);
}

function getScaleName(scaleId: number | null): string {
  if (!scaleId) return '—';
  return ratingScalesStore.value.find((s) => s.id === scaleId)?.name || `Scale #${scaleId}`;
}

function handleSupersede() {
  if (!measure.value) return;
  const newId = supersedeMeasureVersion(measure.value);
  toast.success(`Created succeeding definition for "${measure.value.name}".`);
  router.push(`/pms/measures/${newId}/edit`);
}

function handleStateClick() {
  const row = measure.value;
  if (!row) return;
  openStateModal({
    entityType: 'Measure',
    entityName: row.name,
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`"${row.name}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

const moreItems = computed<DropdownMenuItem[]>(() => {
  const row = measure.value;
  if (!row) return [];
  const items: DropdownMenuItem[] = [];
  if (!row.superseded_by_id) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/measures/${row.id}/edit`)
    });
  }
  items.push({ key: 'all', label: 'All Measures', onClick: () => router.push('/pms/measures') });
  items.push({
    key: 'supersede',
    label: 'Supersede Version',
    icon: CopyPlus,
    disabled: Boolean(row.superseded_by_id),
    onClick: handleSupersede
  });
  return items;
});

const flagList = computed(() => {
  const m = measure.value;
  if (!m) return [];
  return [
    { label: 'Requires Evidence', enabled: m.requires_evidence },
    { label: 'Proxy Measure', enabled: m.is_proxy },
    { label: 'Diagnostic Only', enabled: m.is_diagnostic },
    { label: 'Shared Across Entities', enabled: m.is_shared }
  ];
});
</script>

<template>
  <div v-if="measure" class="d1-page">
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge clickable :color="measure.state === 'active' ? 'success' : 'gray'" size="sm" :dot="true" @click="handleStateClick">
            {{ measure.state === 'active' ? 'Active' : 'Inactive' }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div class="d1-top-actions">
        <BaseDropdownMenu :items="moreItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <div class="d1-card">
      <div class="d1-hero-row">
        <div>
          <h1 class="d1-hero-title">{{ measure.name }}</h1>
          <p class="d1-hero-sub">
            {{ measure.code }} · {{ getD1EntityName(measure.entity_id) }} · Effective {{ formatDisplayDate(measure.effective_from) }}{{ measure.effective_to ? ` – ${formatDisplayDate(measure.effective_to)}` : ' – Current' }}
          </p>
        </div>
        <div class="d1-hero-meta">
          <span class="d1-kv-label">Perspective:</span>
          <span class="d1-kv-value">{{ measure.perspective_id ? getPerspectiveName(measure.perspective_id) : 'Unassigned' }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="measure.superseded_by_id"
        type="subtle"
        status="info"
        title="Historical Definition Superseded"
        :description="`Closed on ${measure.effective_to ? formatDisplayDate(measure.effective_to) : '—'} and replaced by a newer effective-dated version.`"
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Superseded</BaseBadge>
        </template>
        <template #button>
          <AppButton variant="secondary-gray" size="md" @click="router.push(`/pms/measures/${measure.superseded_by_id}`)">
            View Successor
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>

      <div class="d1-metrics-grid">
        <MetricCard label="Indicator Type" :value="humanizeCode(measure.indicator_type)" subtext="Lag vs lead role" :show-menu="false" />
        <MetricCard label="Unit" :value="measure.unit === 'currency' ? `${measure.currency || 'ETB'}` : humanizeCode(measure.unit)" subtext="Measurement unit" :show-menu="false" />
        <MetricCard label="Polarity" :value="humanizeCode(measure.polarity)" subtext="Direction of goodness" :show-menu="false" />
        <MetricCard label="Frequency" :value="humanizeCode(measure.frequency)" subtext="Reporting cadence" :show-menu="false" />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </div>

    <div class="d1-card">
      <div v-if="activeTab === 'accountability'" class="d1-table-wrap">
        <div class="table-scroll-x">
          <table class="d1-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Holder</th>
                <th>Holder Type</th>
                <th>Sign-off</th>
                <th>Required</th>
                <th>Order</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!accountabilities.length"><td colspan="6" class="d1-empty-row">No accountability roles configured.</td></tr>
              <tr v-for="acc in accountabilities" :key="acc.id">
                <td><BaseBadge color="indigo" size="sm">{{ humanizeCode(acc.role) }}</BaseBadge></td>
                <td><span class="d1-cell-primary">{{ getHolderLabel(acc) }}</span></td>
                <td>{{ humanizeCode(getAccountabilityHolderType(acc)) }}</td>
                <td><FormToggle :model-value="Boolean(acc.requires_signoff)" size="sm" disabled :label="acc.requires_signoff ? 'Yes' : 'No'" /></td>
                <td><FormToggle :model-value="Boolean(acc.is_required)" size="sm" disabled :label="acc.is_required ? 'Yes' : 'No'" /></td>
                <td class="d1-tabular">{{ acc.order }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'scoring'" class="d1-kv-grid">
        <div class="d1-kv-item"><span class="d1-kv-label">Scoring Method</span><span class="d1-kv-value">{{ humanizeCode(measure.scoring_method) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Aggregation</span><span class="d1-kv-value">{{ humanizeCode(measure.aggregation) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Polarity</span><BaseBadge :color="getPolarityColor(measure.polarity)" size="sm">{{ humanizeCode(measure.polarity) }}</BaseBadge></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Score Floor / Cap</span><span class="d1-kv-value d1-tabular">{{ measure.score_floor_percent ?? 0 }}% / {{ measure.score_cap_percent ?? 'Uncapped' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Target Range Band</span><span class="d1-kv-value d1-tabular">{{ measure.range_min !== null && measure.range_max !== null ? `${measure.range_min} – ${measure.range_max}` : '—' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Tolerance</span><span class="d1-kv-value d1-tabular">{{ measure.tolerance_value ?? '—' }} ({{ measure.tolerance_percent !== null ? `${measure.tolerance_percent}%` : '—' }})</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Yellow / Red Thresholds</span><span class="d1-kv-value d1-tabular">&lt; {{ measure.yellow_below_percent ?? '—' }}% / &lt; {{ measure.red_below_percent ?? '—' }}%</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Rating Scale</span><span class="d1-kv-value">{{ getScaleName(measure.rating_scale_id) }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Report KPI Code</span><span class="d1-kv-value d1-tabular">{{ measure.kpi_id || '—' }}</span></div>
        <div v-if="measure.formula" class="d1-kv-item d1-span-full"><span class="d1-kv-label">Machine Formula</span><span class="d1-kv-value d1-tabular">{{ measure.formula }}</span></div>
      </div>

      <div v-else-if="activeTab === 'collection'" class="d1-kv-grid">
        <div class="d1-kv-item"><span class="d1-kv-label">Data Source</span><span class="d1-kv-value">{{ measure.data_source || '—' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Collection Method</span><span class="d1-kv-value">{{ measure.collection_method ? humanizeCode(measure.collection_method) : '—' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Data Quality</span><BaseBadge v-if="measure.data_quality" :color="measure.data_quality === 'high' ? 'success' : measure.data_quality === 'medium' ? 'warning' : 'error'" size="sm">{{ humanizeCode(measure.data_quality) }}</BaseBadge><span v-else class="d1-kv-value">—</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Availability Lag</span><span class="d1-kv-value d1-tabular">{{ measure.availability_lag_days !== null ? `${measure.availability_lag_days} day(s)` : '—' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Evidence Threshold</span><span class="d1-kv-value d1-tabular">{{ measure.evidence_threshold_percent !== null ? `${measure.evidence_threshold_percent}%` : 'Always when required' }}</span></div>
        <div class="d1-kv-item"><span class="d1-kv-label">Display Decimals</span><span class="d1-kv-value d1-tabular">{{ measure.decimals }}</span></div>
        <div v-if="measure.means_of_verification" class="d1-kv-item d1-span-full"><span class="d1-kv-label">Means of Verification</span><span class="d1-kv-value">{{ measure.means_of_verification }}</span></div>
        <div v-if="measure.collection_instruction" class="d1-kv-item d1-span-full"><span class="d1-kv-label">Collection Instruction</span><span class="d1-kv-value">{{ measure.collection_instruction }}</span></div>
      </div>

      <template v-else>
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Dimension</span><span class="d1-kv-value">{{ measure.dimension ? humanizeCode(measure.dimension) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Proxy For</span><span class="d1-kv-value">{{ measure.proxy_for_measure_id ? getMeasureName(measure.proxy_for_measure_id) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Effective Window</span><span class="d1-kv-value d1-tabular">{{ formatDisplayDate(measure.effective_from) }}{{ measure.effective_to ? ` – ${formatDisplayDate(measure.effective_to)}` : ' – Current' }}</span></div>
        </div>
        <div class="d1-subcard">
          <span class="d1-kv-label">Definition Flags</span>
          <div class="d1-flags-grid">
            <div v-for="flag in flagList" :key="flag.label" class="d1-flag-item">
              <span class="d1-flag-label">{{ flag.label }}</span>
              <BaseBadge :color="flag.enabled ? 'success' : 'gray'" size="sm">{{ flag.enabled ? 'Enabled' : 'Disabled' }}</BaseBadge>
            </div>
          </div>
        </div>
      </template>
    </div>

    <BaseCollapsible v-if="measure.description" title="Description" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0">{{ measure.description }}</p>
    </BaseCollapsible>

    <BaseCollapsible v-if="measure.formula_text" title="Formula in Words" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0">{{ measure.formula_text }}</p>
    </BaseCollapsible>

    <BaseCollapsible v-if="measure.change_reason" title="Change Reason" chevronPosition="inline" :default-open="false" radius="lg">
      <p class="d1-hero-sub" style="margin: 0">{{ measure.change_reason }}</p>
    </BaseCollapsible>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
