<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CopyPlus, Edit2, ExternalLink, MoreVertical, Printer } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import PrintPreviewDrawer from '../../components/common/overlays/PrintPreviewDrawer.vue';
import FormSheet from './FormSheet.vue';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { directivesStore } from './d1/pmsFrameworkData';
import {
  getColumnSource,
  getEntityById,
  getFormPurposeLabel,
  getFormSheetProps,
  getFrameworkById,
  getScorecardLevelLabel,
  getTemplateColumns,
  getTemplateGovernanceBadgeColor,
  getTemplateGovernanceLabel,
  isFormTemplateLocked,
  orientationOptions,
  performanceFormTemplatesStore,
  syncMonitoringCatalogs,
  templateGovernanceOptions,
  templateSubjectOptions,
  type GovernanceStatusType
} from './monitoringSetupData';

const LIST = '/pms/monitoring-setup?tab=templates';

const route = useRoute();
const router = useRouter();
const { openStatusModal } = useStatusTransitionModal();

// The page stays in memory after leaving, when the route already belongs to another page
const templateId = Number(route.params.id);
const template = computed(() => performanceFormTemplatesStore.value.find((t) => t.id === templateId) ?? null);
const columns = computed(() => getTemplateColumns(templateId));
const locked = computed(() => Boolean(template.value && isFormTemplateLocked(template.value)));

const breadcrumbItems = computed(() => [
  { label: 'Monitoring Setup', to: LIST },
  { label: template.value ? `${template.value.name} (v${template.value.version})` : 'Form Template' }
]);

const facts = computed(() => {
  const t = template.value;
  if (!t) return [];
  return [
    { label: 'Code', value: t.code },
    { label: 'Purpose', value: getFormPurposeLabel(t.purpose) },
    { label: 'Entity', value: t.entity_id ? (getEntityById(t.entity_id)?.name ?? '—') : 'All Entities' },
    { label: 'Framework', value: t.performance_framework_id ? getFrameworkById(t.performance_framework_id).name : 'All Frameworks' },
    { label: 'Level', value: getScorecardLevelLabel(t.scorecard_level_id) },
    { label: 'Subject', value: templateSubjectOptions.find((o) => o.value === t.subject)?.label ?? 'All Subjects' },
    { label: 'Directive', value: directivesStore.find((d) => d.id === t.performance_directive_id)?.name ?? 'None' },
    { label: 'Form Number', value: t.directive_form_number ?? 'Own Form' },
    { label: 'Orientation', value: orientationOptions.find((o) => o.value === t.orientation)?.label ?? 'Not set' },
    { label: 'Effective From', value: formatDisplayDate(t.effective_from) },
    { label: 'Effective To', value: t.effective_to ? formatDisplayDate(t.effective_to) : 'No end date' },
    { label: 'State', value: t.state === 'active' ? 'Active' : 'Inactive' }
  ];
});

const createVersion = () =>
  router.push({ path: '/pms/monitoring-setup/form-templates/create', query: { cloneFrom: String(templateId) } });

const menuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: locked.value,
    onClick: () => router.push(`/pms/monitoring-setup/form-templates/${templateId}/edit`)
  },
  { key: 'version', label: 'Create Version', icon: CopyPlus, onClick: createVersion }
]);

function changeStatus() {
  const t = template.value;
  if (!t) return;
  openStatusModal({
    entityType: 'Form Template',
    entityName: `${t.name} (v${t.version})`,
    current: t.governance_status,
    options: templateGovernanceOptions.map((o) => ({
      ...o,
      color: getTemplateGovernanceBadgeColor(o.value),
      requiresReason: o.value === 'reject',
      reasonLabel: o.value === 'reject' ? 'Rejection Reason' : undefined
    })),
    onApply: (next) => {
      t.governance_status = next as GovernanceStatusType;
      syncMonitoringCatalogs();
    }
  });
}

const isPrinting = ref(false);
const printToggles = [{ id: 'samples', label: 'Example Values', value: false }];
</script>

<template>
  <div v-if="template" class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge
            clickable
            :color="getTemplateGovernanceBadgeColor(template.governance_status)"
            size="sm"
            rounded="pill"
            @click="changeStatus"
          >
            {{ getTemplateGovernanceLabel(template.governance_status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <BaseDropdownMenu :items="menuItems" align="right" minWidth="184px">
        <template #trigger="{ toggle }">
          <AppButton variant="secondary-gray" size="md" :iconOnly="true" aria-label="More actions" @click="toggle">
            <MoreVertical :size="16" />
          </AppButton>
        </template>
      </BaseDropdownMenu>
    </div>

    <div class="detail-split">
      <section class="detail-card">
        <BaseAlert
          v-if="locked"
          type="subtle"
          status="warning"
          title="This Version Cannot Change"
          :description="
            template.is_system
              ? 'It is a prescribed form. Create a version of your own to change it.'
              : 'Records already use it. Create a new version to change it.'
          "
        >
          <template #button>
            <AppButton variant="secondary-gray" size="md" @click="createVersion">
              Create Version
              <template #icon-right><ExternalLink :size="16" /></template>
            </AppButton>
          </template>
        </BaseAlert>

        <div class="card-header">
          <div>
            <h3 class="card-title">Form</h3>
            <p class="card-subtitle">How it prints. The values are examples only.</p>
          </div>
          <AppButton variant="secondary-gray" size="md" @click="isPrinting = true">
            <template #icon-left><Printer :size="16" /></template>
            Print
          </AppButton>
        </div>

        <div class="sheet-canvas">
          <FormSheet v-bind="getFormSheetProps(template)" />
        </div>
      </section>

      <section class="detail-card">
        <h3 class="card-title">Details</h3>
        <dl class="fact-list">
          <div v-for="fact in facts" :key="fact.label" class="fact">
            <dt>{{ fact.label }}</dt>
            <dd class="tabular-nums">{{ fact.value }}</dd>
          </div>
        </dl>
      </section>
    </div>

    <section class="detail-card is-table">
      <h3 class="card-title table-title">Columns</h3>
      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Column</th>
              <th>Shows</th>
              <th>Shown At</th>
              <th>Width</th>
              <th>Required</th>
              <th>Editable</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="columns.length === 0">
              <td colspan="6" class="empty-cell">This version has no columns yet.</td>
            </tr>
            <tr v-for="col in columns" :key="col.id">
              <td class="td-lead">
                <span class="cell-primary">{{ col.label }}</span>
                <span v-if="col.parent_code" class="cell-subtext">
                  Under {{ columns.find((c) => c.code === col.parent_code)?.label }}
                </span>
              </td>
              <td>{{ getColumnSource(col) }}</td>
              <td>{{ getScorecardLevelLabel(col.visible_scorecard_level_id) }}</td>
              <td class="tabular-nums">{{ col.width_percent !== null ? `${col.width_percent}%` : '—' }}</td>
              <td><FormToggle :modelValue="col.is_required" size="sm" disabled :label="col.is_required ? 'Yes' : 'No'" /></td>
              <td><FormToggle :modelValue="col.is_editable" size="sm" disabled :label="col.is_editable ? 'Yes' : 'No'" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <PrintPreviewDrawer
      v-if="isPrinting"
      :show="true"
      title="Print Preview"
      subtitle="The form as it prints, with empty rows to fill in by hand."
      :document-title="template.name"
      :document-subtitle="getFormSheetProps(template).entity || 'All Entities'"
      :document-code="template.directive_form_number ?? ''"
      :document-date="`Version ${template.version}`"
      document-meta=""
      :custom-toggles="printToggles"
      @close="isPrinting = false"
    >
      <template #document="{ settings }">
        <component :is="'style'">@page { size: A4 {{ template.orientation ?? 'portrait' }}; }</component>
        <FormSheet
          v-bind="getFormSheetProps(template)"
          :show-heading="false"
          :show-samples="Boolean(settings.customValues.samples)"
        />
      </template>
    </PrintPreviewDrawer>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />
    <section class="detail-card">
      <p class="card-subtitle">This form template no longer exists.</p>
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.detail-top-bar,
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.detail-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  align-items: start;
  gap: 20px;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.detail-card.is-table {
  gap: 0;
  padding: 0;
  overflow: hidden;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.table-title {
  padding: 16px 24px;
}

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.sheet-canvas {
  display: flex;
  justify-content: center;
  padding: 24px;
  overflow-x: auto;
  background: var(--alias-color-background-primary, #fafafa);
  border-radius: var(--alias-radius-xl, 12px);
}

.fact-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.fact dt {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.fact dd {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.cell-primary,
.cell-subtext {
  display: block;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.empty-cell {
  padding: 24px;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1100px) {
  .detail-split {
    grid-template-columns: minmax(0, 1fr);
  }

  .fact-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  }
}
</style>
