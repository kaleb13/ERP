<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Download,
  Edit2,
  FileDown,
  Lock,
  MoreVertical,
  Power,
  Printer,
  Trash2
} from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, {
  type DropdownMenuItem
} from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import RatingLevelModal from './RatingLevelModal.vue';
import {
  ratingLevelSetsStore,
  ratingLevelsStore,
  getFrameworkBadgeColor,
  getFrameworkDisplayForSet,
  getFrameworkScoreMaxForSet,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getSetLevels,
  getGuideTotal,
  getSetScopeLabel,
  type RatingLevelRecord
} from './ratingLevelSetData';
import {
  getRatingLevelSetLockInfo,
  getRatingLevelSetReferenceSummary,
  getRatingLevelReferenceSummary
} from './pmsReferenceGuards';
import {
  getPmsRecordActivityLogs,
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';
import {
  triggerDossierCsvExport,
  triggerDossierDownload,
  triggerDossierPrint,
  type DossierExportSpec
} from './pmsDossierExport';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmDeactivate, confirmActivate } = useConfirmDelete();

const setId = computed(() => Number(route.params.id));
const levelSet = computed(
  () => ratingLevelSetsStore.value.find((s) => s.id === setId.value) ?? null
);

const lockInfo = computed(() => getRatingLevelSetLockInfo(levelSet.value));
const isLocked = computed(() => lockInfo.value.locked);
const referenceSummary = computed(() =>
  levelSet.value ? getRatingLevelSetReferenceSummary(levelSet.value.id) : null
);

const activityLogs = computed(() =>
  getPmsRecordActivityLogs('rating_level_set', levelSet.value?.id)
);

const levels = computed(() => (levelSet.value ? getSetLevels(levelSet.value.id) : []));
const guideTotal = computed(() => (levelSet.value ? getGuideTotal(levelSet.value.id) : null));
const scoreMax = computed(() =>
  levelSet.value ? getFrameworkScoreMaxForSet(levelSet.value.performance_framework_id) : 100
);

function formatNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

const guideTotalLabel = computed(() =>
  guideTotal.value !== null ? `${formatNumber(guideTotal.value)}%` : 'None'
);

function stripRichHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Detail view: every band, highest Min Score first, with no search, sort, filter or paging.
const visibleLevels = computed(() => [...levels.value].sort((a, b) => b.min_score - a.min_score));

const bandsAlert = computed<{ title: string; description: string } | null>(() => {
  const lvls = levels.value;
  if (lvls.length < 2) {
    return {
      title: 'Minimum Bands Required',
      description: 'Add at least 2 rating level bands (including a 0.00 floor) before locking the framework version.'
    };
  }
  if (!lvls.some((l) => l.min_score === 0)) {
    return {
      title: 'Missing 0.00 Floor',
      description: 'Include one band with Min Score = 0.00 so every evaluation score resolves to a band.'
    };
  }
  const withGuide = lvls.filter((l) => l.guide_percent !== null);
  if (withGuide.length > 0 && withGuide.length < lvls.length) {
    return {
      title: 'Incomplete Guide Shares',
      description: 'Guide (%) must be blank on every band or filled on all bands and sum to 100%.'
    };
  }
  if (withGuide.length === lvls.length && withGuide.length > 0) {
    const total = Math.round(withGuide.reduce((s, l) => s + (l.guide_percent ?? 0), 0) * 100) / 100;
    if (total !== 100) {
      return {
        title: 'Guide Shares Must Total 100%',
        description: `Current guide share total is ${formatNumber(total)}%. Adjust shares to equal 100% or clear all guide percentages.`
      };
    }
  }
  return null;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Rating Level Sets', to: '/pms/rating-level-sets' },
  { label: levelSet.value ? levelSet.value.name : 'Rating Level Set' }
]);

// ─── Dossier Print / Download / CSV Export & Top-Right 3-Dot Menu ────────────
function buildExportSpec(): DossierExportSpec | null {
  const target = levelSet.value;
  if (!target) return null;
  return {
    title: target.name,
    code: target.code,
    subtitle: stripRichHtml(target.description) || undefined,
    statusLabel: `${getShareStatusLabel(target.status_lookup_value_id)} · ${
      target.state === 'active' ? 'Active' : 'Inactive'
    }`,
    metadata: [
      { label: 'Code', value: target.code },
      { label: 'Framework', value: getFrameworkDisplayForSet(target.performance_framework_id) },
      { label: 'Scope', value: getSetScopeLabel(target.entity_id) },
      { label: 'Default', value: target.is_default ? 'Yes' : 'No' },
      { label: 'Maximum Score', value: scoreMax.value.toFixed(2) },
      { label: 'Bands', value: String(levels.value.length) },
      { label: 'Guide Total', value: guideTotalLabel.value }
    ],
    tableTitle: 'Rating Levels',
    columns: ['Band', 'Min Score', 'Guide (%)', 'Reward Eligible', 'Underperformance', 'Description'],
    rows: levels.value.map((lvl) => [
      lvl.name,
      formatNumber(lvl.min_score),
      lvl.guide_percent !== null ? `${formatNumber(lvl.guide_percent)}%` : '—',
      lvl.is_reward_eligible ? 'Yes' : 'No',
      lvl.is_underperformance ? 'Yes' : 'No',
      lvl.description || '—'
    ])
  };
}

function handleDownloadDossier() {
  const spec = buildExportSpec();
  if (!spec) return;
  const filename = triggerDossierDownload(spec);
  toast.success(`Downloaded ${filename}.`);
}

function handlePrintDossier() {
  const spec = buildExportSpec();
  if (!spec) return;
  triggerDossierPrint(spec);
}

function handleExportCsv() {
  const spec = buildExportSpec();
  if (!spec) return;
  const filename = triggerDossierCsvExport(spec);
  toast.success(`Exported ${filename}.`);
}

async function handleToggleSetState() {
  const target = levelSet.value;
  if (!target || isLocked.value) return;
  const ok =
    target.state === 'active'
      ? await confirmDeactivate({ entityType: 'Rating Level Set', entityName: target.name })
      : await confirmActivate({ entityType: 'Rating Level Set', entityName: target.name });
  if (!ok) return;
  target.state = target.state === 'active' ? 'inactive' : 'active';
  recordPmsActivityChange({
    entityKind: 'rating_level_set',
    recordId: target.id,
    category: 'status',
    action: `changed state to ${target.state === 'active' ? 'Active' : 'Inactive'}`
  });
  toast.info(`"${target.name}" marked ${target.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDeleteSet() {
  const target = levelSet.value;
  if (!target) return;
  if (isLocked.value) {
    toast.error(lockInfo.value.reason);
    return;
  }
  if (referenceSummary.value) {
    toast.error(`Cannot delete "${target.name}" — ${referenceSummary.value}`);
    return;
  }
  const ok = await confirmDelete({ entityType: 'Rating Level Set', entityName: target.name });
  if (!ok) return;
  ratingLevelSetsStore.value = ratingLevelSetsStore.value.filter((s) => s.id !== target.id);
  ratingLevelsStore.value = ratingLevelsStore.value.filter(
    (l) => l.rating_level_set_id !== target.id
  );
  removePmsRecordActivityLogs('rating_level_set', [target.id]);
  toast.success(`Deleted "${target.name}".`);
  router.push('/pms/rating-level-sets');
}

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  const target = levelSet.value;
  if (!target) return [];
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => router.push(`/pms/rating-level-sets/${target.id}/edit`)
    },
    { key: 'download', label: 'Download', icon: Download, onClick: handleDownloadDossier },
    { key: 'print', label: 'Print', icon: Printer, onClick: handlePrintDossier },
    { key: 'export', label: 'Export', icon: FileDown, onClick: handleExportCsv },
    { key: 'div-lifecycle', divider: true },
    {
      key: 'toggle-state',
      label: target.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: isLocked.value,
      onClick: handleToggleSetState
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      // Always clickable: on a locked or referenced record the handler says why it cannot be deleted.
      onClick: handleDeleteSet
    }
  ];
});

// ─── Add / Edit Rating Level Modal & Row 3-Dot Actions ───────────────────────
const showLevelModal = ref(false);
const editingLevel = ref<RatingLevelRecord | null>(null);

watch(setId, () => {
  showLevelModal.value = false;
});

function openEditLevelModal(lvl: RatingLevelRecord) {
  if (!levelSet.value || isLocked.value) return;
  editingLevel.value = lvl;
  showLevelModal.value = true;
}

async function handleDeleteLevel(lvl: RatingLevelRecord) {
  const target = levelSet.value;
  if (!target) return;
  if (isLocked.value) {
    toast.error(lockInfo.value.reason);
    return;
  }
  const bandRefs = getRatingLevelReferenceSummary(lvl.id);
  if (bandRefs) {
    toast.error(`Cannot delete band "${lvl.name}". ${bandRefs}`);
    return;
  }
  if (levels.value.length <= 2) {
    toast.error('A rating level set must keep at least 2 bands.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Rating Level',
    entityName: `${lvl.name} (${formatNumber(lvl.min_score)})`
  });
  if (!ok) return;
  ratingLevelsStore.value = ratingLevelsStore.value.filter((l) => l.id !== lvl.id);
  ratingLevelsStore.value
    .filter((l) => l.rating_level_set_id === target.id)
    .sort((a, b) => b.min_score - a.min_score)
    .forEach((l, idx) => {
      l.order = idx + 1;
    });
  recordPmsActivityChange({
    entityKind: 'rating_level_set',
    recordId: target.id,
    category: 'line',
    action: `deleted rating level "${lvl.name}"`
  });
  toast.success(`Deleted rating level "${lvl.name}".`);
}

function getLevelRowActionItems(lvl: RatingLevelRecord): DropdownMenuItem[] {
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => openEditLevelModal(lvl)
    },
    { key: 'div-row-delete', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: isLocked.value,
      onClick: () => handleDeleteLevel(lvl)
    }
  ];
}
</script>

<template>
  <div class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Far-Right 3-Dot Operational Menu -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="levelSet" #badge>
          <BaseBadge
            :color="getShareStatusBadgeColor(levelSet.status_lookup_value_id)"
            size="sm"
            rounded="pill"
          >
            {{ getShareStatusLabel(levelSet.status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="levelSet" class="top-actions">
        <BaseDropdownMenu :items="topMoreMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <section v-if="!levelSet" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Rating Level Set Not Found"
        description="The requested rating level set could not be found."
      />
    </section>

    <template v-else>
      <!-- Overview -->
      <section class="detail-card">
        <div class="section-header-row">
          <h2 class="section-title">Overview</h2>
          <BaseTooltip
            v-if="isLocked"
            text="Read-Only Rating Level Set"
            :supporting-text="lockInfo.reason"
            placement="bottom"
            arrow-align="end"
            :click-to-open="true"
          >
            <BaseBadge color="blue" size="sm" clickable>
              <template #icon-left><Lock :size="12" /></template>
              Locked Set
            </BaseBadge>
          </BaseTooltip>
        </div>

        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Code</span>
            <span class="kv-value kv-strong tabular-nums">{{ levelSet.code }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <BaseBadge
              :color="getFrameworkBadgeColor(levelSet.performance_framework_id)"
              size="sm"
              rounded="pill"
            >
              {{ getFrameworkDisplayForSet(levelSet.performance_framework_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getSetScopeLabel(levelSet.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Default</span>
            <span class="kv-value"><FormToggle :model-value="Boolean(levelSet.is_default)" size="sm" disabled :label="levelSet.is_default ? 'Yes' : 'No'" /></span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Bands</span>
            <span class="kv-value tabular-nums">{{ levels.length }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Maximum Score</span>
            <span class="kv-value tabular-nums">{{ scoreMax.toFixed(2) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Guide Total</span>
            <span class="kv-value kv-strong tabular-nums">{{ guideTotalLabel }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Status</span>
            <BaseBadge
              :color="getShareStatusBadgeColor(levelSet.status_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getShareStatusLabel(levelSet.status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">State</span>
            <BaseBadge :color="levelSet.state === 'active' ? 'success' : 'gray'" size="sm" rounded="pill">
              {{ levelSet.state === 'active' ? 'Active' : 'Inactive' }}
            </BaseBadge>
          </div>
          <div v-if="referenceSummary" class="kv-item kv-span-full">
            <span class="kv-label">Active References</span>
            <span class="kv-value">{{ referenceSummary }}</span>
          </div>
          <div class="kv-item kv-span-full">
            <span class="kv-label">Description</span>
            <span class="kv-value">{{ stripRichHtml(levelSet.description) || '—' }}</span>
          </div>
        </div>
      </section>

      <!-- Rating Levels -->
      <AppDataTable
        class="lines-table"
        title="Rating Levels"
        :subtitle="`A score lands in the band with the highest Min Score it reaches, from 0.00 up to ${scoreMax.toFixed(2)}.`"
        :showSearch="false"
        :showFilter="false"
        :showSort="false"
        :showColumns="false"
        :showRefresh="false"
        :showFullscreen="false"
        :showPagination="false"
        :totalEntries="visibleLevels.length"
        cellDensity="compact"
        headerColor="gray"
      >
        <template v-if="bandsAlert" #pre-table>
          <div class="table-notice">
            <BaseAlert
              type="subtle"
              status="warning"
              :title="bandsAlert.title"
              :description="bandsAlert.description"
            />
          </div>
        </template>

        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Band</th>
              <th>Min Score</th>
              <th>Guide (%)</th>
              <th>Reward Eligible</th>
              <th>Underperformance</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="visibleLevels.length === 0">
              <td colspan="6" class="empty-cell">No rating levels defined in this set yet.</td>
            </tr>
            <tr v-for="lvl in visibleLevels" :key="lvl.id">
              <td class="td-lead">
                <div class="band-cell-stack">
                  <div class="band-title-row">
                    <span v-if="lvl.colour" class="band-color-dot" :style="{ backgroundColor: lvl.colour }" />
                    <span class="band-title-text" :title="lvl.name">{{ lvl.name }}</span>
                  </div>
                  <span
                    v-if="lvl.description"
                    class="band-desc-subtext"
                    :class="{ 'band-desc-subtext--indented': Boolean(lvl.colour) }"
                    :title="lvl.description"
                  >
                    {{ lvl.description }}
                  </span>
                </div>
              </td>
              <td class="tabular-nums">{{ formatNumber(lvl.min_score) }}</td>
              <td class="tabular-nums">
                {{ lvl.guide_percent !== null ? `${formatNumber(lvl.guide_percent)}%` : '—' }}
              </td>
              <td>
                <FormToggle :modelValue="lvl.is_reward_eligible" size="sm" disabled :label="lvl.is_reward_eligible ? 'Yes' : 'No'" />
              </td>
              <td>
                <FormToggle :modelValue="lvl.is_underperformance" size="sm" disabled :label="lvl.is_underperformance ? 'Yes' : 'No'" />
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getLevelRowActionItems(lvl)" align="right" minWidth="156px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      :aria-label="`Actions for ${lvl.name}`"
                      @click.stop="toggle"
                    >
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </AppDataTable>

      <ActivityLogSection :entries="activityLogs" />

      <!-- Compact Modal: `Add Rating Level` / `Edit Rating Level` -->
      <RatingLevelModal v-model:show="showLevelModal" :level-set="levelSet" :level="editingLevel" />
    </template>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.top-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
  padding: 24px;
}

.section-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

/* A detail view has no table tools, so the empty toolbar row is dropped. */
.lines-table :deep(.toolbar-wrapper) {
  display: none;
}

.table-notice {
  padding: 0 24px 16px;
}

.th-lead,
.td-lead {
  padding-left: 18px !important;
  min-width: 220px;
  max-width: 320px;
}

.th-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 18px !important;
}

.td-actions {
  width: 80px;
  text-align: center;
  padding-right: 18px !important;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: var(--alias-radius-md);
  background: transparent;
  color: var(--alias-color-icon-secondary);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-surface-subtle);
}

.empty-cell {
  text-align: left;
  padding: 28px 18px !important;
  color: var(--alias-color-text-tertiary) !important;
  font-size: var(--qmt-font-size-sm);
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.kv-span-full {
  grid-column: 1 / -1;
}

.kv-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-secondary);
}

.kv-strong {
  font-weight: 600;
}

.band-cell-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  max-width: 100%;
}

.band-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}

.band-title-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.band-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}

.band-desc-subtext {
  display: block;
  max-width: 100%;
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.band-desc-subtext--indented {
  padding-left: 14px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 860px) {
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .kv-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
