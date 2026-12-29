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
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import RatingScalePointModal from './RatingScalePointModal.vue';
import {
  ratingScalesStore,
  ratingScalePointsStore,
  getScaleUseLabel,
  getScaleUseBadgeColor,
  getScaleUseDescription,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getScalePoints,
  getTopPointValue,
  getScaleScopeLabel,
  type RatingScalePointRecord
} from './ratingScaleData';
import {
  getRatingScaleLockInfo,
  getRatingScaleReferenceInfo,
  getScalePointReferenceSummary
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

const scaleId = computed(() => Number(route.params.id));
const scale = computed(() => ratingScalesStore.value.find((s) => s.id === scaleId.value) ?? null);

const lockInfo = computed(() =>
  scale.value ? getRatingScaleLockInfo(scale.value.id) : { locked: false, reason: '' }
);
const isLocked = computed(() => lockInfo.value.locked);
const referenceInfo = computed(() =>
  scale.value ? getRatingScaleReferenceInfo(scale.value.id) : null
);

const activityLogs = computed(() => getPmsRecordActivityLogs('rating_scale', scale.value?.id));

const points = computed(() => (scale.value ? getScalePoints(scale.value.id) : []));
const topValue = computed(() => (scale.value ? getTopPointValue(scale.value.id) : null));

function formatNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

// Detail view: every point, highest value first, with no search, sort or paging.
const visiblePoints = computed(() => [...points.value].sort((a, b) => b.value - a.value));

/** The same point rules the full form enforces on Save, shown here because points are edited one at a time. */
const pointsAlert = computed<{ title: string; description: string } | null>(() => {
  const pts = points.value;
  if (pts.length < 2) {
    return {
      title: 'Minimum Points Required',
      description: 'A rating scale needs at least 2 points before it can be used for ratings.'
    };
  }
  const byValue = [...pts].sort((a, b) => b.value - a.value);
  if (byValue[0].score_percent !== 100) {
    return {
      title: 'Top Point Must Score 100%',
      description: `"${byValue[0].name}" is the highest point but scores ${formatNumber(byValue[0].score_percent)}%. Set it to 100% so ratings normalize correctly.`
    };
  }
  const inverted = byValue.find((pt, index) => index > 0 && pt.score_percent > byValue[index - 1].score_percent);
  if (inverted) {
    return {
      title: 'Score Must Rise With Value',
      description: `"${inverted.name}" scores more than a point with a higher value. Adjust the scores so they follow the point values.`
    };
  }
  return null;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Rating Scales', to: '/pms/rating-scales' },
  { label: scale.value ? scale.value.name : 'Rating Scale' }
]);

// ─── Dossier Print / Download / CSV Export & Top-Right 3-Dot Menu ────────────
function buildExportSpec(): DossierExportSpec | null {
  const target = scale.value;
  if (!target) return null;
  return {
    title: target.name,
    code: target.code,
    subtitle: getScaleUseDescription(target.use_lookup_value_id) || undefined,
    statusLabel: `${getShareStatusLabel(target.status_lookup_value_id)} · ${
      target.state === 'active' ? 'Active' : 'Inactive'
    }`,
    metadata: [
      { label: 'Code', value: target.code },
      { label: 'Purpose', value: getScaleUseLabel(target.use_lookup_value_id) },
      { label: 'Scope', value: getScaleScopeLabel(target.entity_id) },
      { label: 'Points', value: String(points.value.length) },
      { label: 'Top Value', value: formatNumber(topValue.value) }
    ],
    tableTitle: 'Scale Points',
    columns: ['Point', 'Value', 'Score (%)', 'Description'],
    rows: points.value.map((pt) => [
      pt.name,
      formatNumber(pt.value),
      `${formatNumber(pt.score_percent)}%`,
      pt.description || '—'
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

async function handleToggleScaleState() {
  const target = scale.value;
  if (!target || isLocked.value) return;
  const ok =
    target.state === 'active'
      ? await confirmDeactivate({ entityType: 'Rating Scale', entityName: `${target.name} (${target.code})` })
      : await confirmActivate({ entityType: 'Rating Scale', entityName: `${target.name} (${target.code})` });
  if (!ok) return;
  target.state = target.state === 'active' ? 'inactive' : 'active';
  recordPmsActivityChange({
    entityKind: 'rating_scale',
    recordId: target.id,
    category: 'status',
    action: `changed state to ${target.state === 'active' ? 'Active' : 'Inactive'}`
  });
  toast.info(`"${target.name}" marked ${target.state === 'active' ? 'Active' : 'Inactive'}.`);
}

async function handleDeleteScale() {
  const target = scale.value;
  if (!target) return;
  if (isLocked.value) {
    toast.error(lockInfo.value.reason);
    return;
  }
  if (referenceInfo.value?.referenced) {
    toast.error(`Cannot delete "${target.name}" — ${referenceInfo.value.summary}`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Rating Scale',
    entityName: `${target.name} (${target.code})`
  });
  if (!ok) return;
  ratingScalesStore.value = ratingScalesStore.value.filter((s) => s.id !== target.id);
  ratingScalePointsStore.value = ratingScalePointsStore.value.filter(
    (p) => p.rating_scale_id !== target.id
  );
  removePmsRecordActivityLogs('rating_scale', [target.id]);
  toast.success(`Deleted "${target.name}".`);
  router.push('/pms/rating-scales');
}

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  const target = scale.value;
  if (!target) return [];
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => router.push(`/pms/rating-scales/${target.id}/edit`)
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
      onClick: handleToggleScaleState
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      // Always clickable: on a locked or referenced record the handler says why it cannot be deleted.
      onClick: handleDeleteScale
    }
  ];
});

// ─── Add / Edit Scale Point Modal & Row 3-Dot Actions ────────────────────────
const showPointModal = ref(false);
const editingPoint = ref<RatingScalePointRecord | null>(null);

watch(scaleId, () => {
  showPointModal.value = false;
});

function openEditPointModal(pt: RatingScalePointRecord) {
  if (!scale.value || isLocked.value) return;
  editingPoint.value = pt;
  showPointModal.value = true;
}

async function handleDeletePoint(pt: RatingScalePointRecord) {
  const target = scale.value;
  if (!target) return;
  if (isLocked.value) {
    toast.error(lockInfo.value.reason);
    return;
  }
  const pointRefs = getScalePointReferenceSummary(pt.id);
  if (pointRefs) {
    toast.error(`Cannot delete point "${pt.name}". ${pointRefs}`);
    return;
  }
  if (points.value.length <= 2) {
    toast.error('A rating scale must keep at least 2 points.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Scale Point',
    entityName: `${pt.name} (${formatNumber(pt.value)})`
  });
  if (!ok) return;
  ratingScalePointsStore.value = ratingScalePointsStore.value.filter((p) => p.id !== pt.id);
  ratingScalePointsStore.value
    .filter((p) => p.rating_scale_id === target.id)
    .sort((a, b) => b.value - a.value)
    .forEach((p, idx) => {
      p.order = idx + 1;
    });
  recordPmsActivityChange({
    entityKind: 'rating_scale',
    recordId: target.id,
    category: 'line',
    action: `deleted scale point "${pt.name}"`
  });
  toast.success(`Deleted scale point "${pt.name}".`);
}

function getPointRowActionItems(pt: RatingScalePointRecord): DropdownMenuItem[] {
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => openEditPointModal(pt)
    },
    { key: 'div-row-delete', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: isLocked.value,
      onClick: () => handleDeletePoint(pt)
    }
  ];
}
</script>

<template>
  <div class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Far-Right 3-Dot Operational Menu -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="scale" #badge>
          <BaseBadge
            :color="getShareStatusBadgeColor(scale.status_lookup_value_id)"
            size="sm"
            rounded="pill"
          >
            {{ getShareStatusLabel(scale.status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="scale" class="top-actions">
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

    <section v-if="!scale" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Rating Scale Not Found"
        description="The requested rating scale could not be found."
      />
    </section>

    <template v-else>
      <!-- Overview -->
      <section class="detail-card">
        <div class="section-header-row">
          <h2 class="section-title">Overview</h2>
          <BaseTooltip
            v-if="isLocked"
            text="Read-Only Rating Scale"
            :supporting-text="lockInfo.reason"
            placement="bottom"
            arrow-align="end"
            :click-to-open="true"
          >
            <BaseBadge color="blue" size="sm" clickable>
              <template #icon-left><Lock :size="12" /></template>
              Locked Scale
            </BaseBadge>
          </BaseTooltip>
        </div>

        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Code</span>
            <span class="kv-value kv-strong tabular-nums">{{ scale.code }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Purpose</span>
            <BaseBadge :color="getScaleUseBadgeColor(scale.use_lookup_value_id)" size="sm" rounded="pill">
              {{ getScaleUseLabel(scale.use_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getScaleScopeLabel(scale.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Points</span>
            <span class="kv-value tabular-nums">{{ points.length }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Top Value</span>
            <span class="kv-value kv-strong tabular-nums">{{ formatNumber(topValue) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Status</span>
            <BaseBadge
              :color="getShareStatusBadgeColor(scale.status_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getShareStatusLabel(scale.status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">State</span>
            <BaseBadge :color="scale.state === 'active' ? 'success' : 'gray'" size="sm" rounded="pill">
              {{ scale.state === 'active' ? 'Active' : 'Inactive' }}
            </BaseBadge>
          </div>
          <div v-if="referenceInfo?.referenced" class="kv-item kv-span-full">
            <span class="kv-label">Active References</span>
            <span class="kv-value">{{ referenceInfo.summary }}</span>
          </div>
        </div>
      </section>

      <!-- Scale Points -->
      <AppDataTable
        class="points-table"
        title="Scale Points"
        subtitle="Each point carries a value and the normalized score it contributes; the highest point scores 100%."
        :showSearch="false"
        :showFilter="false"
        :showSort="false"
        :showColumns="false"
        :showRefresh="false"
        :showFullscreen="false"
        :showPagination="false"
        :totalEntries="visiblePoints.length"
        cellDensity="compact"
        headerColor="gray"
      >
        <template v-if="pointsAlert" #pre-table>
          <div class="table-notice">
            <BaseAlert
              type="subtle"
              status="warning"
              :title="pointsAlert.title"
              :description="pointsAlert.description"
            />
          </div>
        </template>

        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Point</th>
              <th>Value</th>
              <th>Score (%)</th>
              <th>Description</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="visiblePoints.length === 0">
              <td colspan="5" class="empty-cell">No scale points defined yet.</td>
            </tr>
            <tr v-for="pt in visiblePoints" :key="pt.id">
              <td class="td-lead">{{ pt.name }}</td>
              <td class="tabular-nums">{{ formatNumber(pt.value) }}</td>
              <td class="tabular-nums">{{ formatNumber(pt.score_percent) }}%</td>
              <td>
                <span class="cell-line cell-line--description" :title="pt.description || undefined">
                  {{ pt.description || '—' }}
                </span>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getPointRowActionItems(pt)" align="right" minWidth="156px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      :aria-label="`Actions for ${pt.name}`"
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

      <!-- Compact Modal: `Add Scale Point` / `Edit Scale Point` -->
      <RatingScalePointModal v-model:show="showPointModal" :scale="scale" :point="editingPoint" />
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
.points-table :deep(.toolbar-wrapper) {
  display: none;
}

.table-notice {
  padding: 0 24px 16px;
}

.cell-line {
  display: block;
  max-width: var(--cell-line-max, 220px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-line--description {
  --cell-line-max: 480px;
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
