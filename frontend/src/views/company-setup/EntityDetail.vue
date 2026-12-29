<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Info, Layers } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import {
  getCostingRuleLabel,
  getCurrencyLabel,
  getEntityById,
  getEntityChildren,
  getLegalEntityTypeLabel,
  getOutletsForEntity,
  getPosTypeLabel,
  LEVEL_META,
  resolveEntityLogo
} from './companySetupData';
import { formatDisplayDate } from '../../utils/dateFormat';

const route = useRoute();
const router = useRouter();

const entityId = computed(() => Number(route.params.id));
const entity = computed(() => getEntityById(entityId.value));

const levelMeta = computed(() =>
  entity.value ? LEVEL_META[entity.value.entity_type_key] : LEVEL_META.business_group
);

const parentEntity = computed(() =>
  entity.value ? getEntityById(entity.value.parent_id) : undefined
);

const childEntities = computed(() =>
  entity.value ? getEntityChildren(entity.value.id) : []
);

const childOutlets = computed(() =>
  entity.value ? getOutletsForEntity(entity.value.id) : []
);

const childCount = computed(() => {
  if (!entity.value) return 0;
  return entity.value.entity_type_key === 'branch_shop'
    ? childOutlets.value.length
    : childEntities.value.length;
});

const activeTab = ref<'overview' | 'children'>('overview');

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  {
    label: 'Entities',
    to: `/company-setup/entities?tab=${entity.value?.entity_type_key ?? 'business_group'}`
  },
  { label: entity.value?.name ?? 'Entity Details' }
]);

const hasChildrenTab = computed(() =>
  Boolean(entity.value && levelMeta.value.childLabel !== 'None')
);

const tabs = computed<BaseTabItem<'overview' | 'children'>[]>(() => {
  const list: BaseTabItem<'overview' | 'children'>[] = [
    { id: 'overview', label: 'Overview', icon: Info }
  ];
  if (hasChildrenTab.value && entity.value) {
    list.push({
      id: 'children',
      label: levelMeta.value.childLabel,
      icon: Layers,
      count: childCount.value
    });
  }
  return list;
});
</script>

<template>
  <div class="entity-detail-page">
    <!-- Breadcrumb Badge Fallback Law: Seal State inside breadcrumb, never duplicate inside Hero -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
      <template v-if="entity" #badge>
        <BaseBadge :color="entity.state === 'active' ? 'success' : 'gray'" size="sm">
          {{ entity.state === 'active' ? 'Active' : 'Inactive' }}
        </BaseBadge>
      </template>
    </AppBreadcrumb>

    <div v-if="!entity" class="clean-card empty-state-card">
      <p class="empty-msg">The requested entity record could not be found.</p>
    </div>

    <template v-else>
      <!-- Compact Single-Row Hero Card (Procurement Dossier Standard) -->
      <div class="dossier-hero-card">
        <div class="dossier-hero-left">
          <div class="dossier-hero-identity">
            <BaseAvatar
              class="entity-logo-avatar"
              :src="resolveEntityLogo(entity)"
              :name="entity.name"
              size="lg"
              :bordered="true"
            />
            <div class="dossier-hero-text">
              <div class="dossier-hero-title-row">
                <h1 class="dossier-hero-title">{{ entity.name }}</h1>
                <BaseBadge color="blue" size="sm">{{ levelMeta.singular }}</BaseBadge>
              </div>
              <p class="dossier-hero-sub">
                {{ entity.code }} · {{ getPosTypeLabel(entity.pos_type) }}
                <template v-if="parentEntity"> · Parent: {{ parentEntity.name }}</template>
              </p>
            </div>
          </div>

          <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
        </div>

        <div class="dossier-hero-metrics">
          <div class="dossier-hero-metric">
            <span class="dossier-metric-label">Base Currency</span>
            <span class="dossier-metric-value">{{ entity.base_currency_id }}</span>
          </div>
          <div v-if="hasChildrenTab" class="dossier-hero-metric">
            <span class="dossier-metric-label">{{ levelMeta.childLabel }}</span>
            <span class="dossier-metric-value">{{ childCount }}</span>
          </div>
        </div>
      </div>

      <!-- TAB 1: OVERVIEW (Structured primary card + collapsed secondary collapsibles) -->
      <div v-show="activeTab === 'overview'" class="sections-stack">
        <div class="dossier-section-card">
          <div class="dossier-section-head">
            <h3 class="dossier-section-title">Identity &amp; Configuration</h3>
            <span class="dossier-section-hint">Core legal identity, costing policy, and enterprise classification</span>
          </div>

          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Official Legal Name</span>
              <span class="detail-value">{{ entity.legal_name || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Trade Name</span>
              <span class="detail-value">{{ entity.trade_name || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Legal Entity Type</span>
              <span class="detail-value">{{ getLegalEntityTypeLabel(entity.legal_entity_type_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Abbreviation</span>
              <span class="detail-value">{{ entity.abbreviation || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Costing Rule</span>
              <span class="detail-value">{{ getCostingRuleLabel(entity.costing_rule) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Accounting Currency</span>
              <span class="detail-value">{{ getCurrencyLabel(entity.base_currency_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Primary Sector</span>
              <span class="detail-value">{{ entity.primary_sector || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Establishment Date</span>
              <span class="detail-value">
                {{ entity.date_established ? formatDisplayDate(entity.date_established) : '—' }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Sub-Entity Governance</span>
              <span class="detail-value">{{ entity.is_group ? 'Allows Child Entities' : 'Leaf Entity' }}</span>
            </div>
          </div>
        </div>

        <!-- Secondary Sections: Collapsed by default with inline chevron (SKILL.md #44) -->
        <BaseCollapsible
          title="Tax Registration"
          :default-open="false"
          chevron-position="inline"
          radius="lg"
        >
          <div class="detail-grid-4">
            <div class="detail-field">
              <span class="detail-label">TIN Number</span>
              <span class="detail-value">{{ entity.tin || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">VAT Reg Number</span>
              <span class="detail-value">{{ entity.vat_reg_number || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">VAT Reg Date</span>
              <span class="detail-value">
                {{ entity.vat_reg_date ? formatDisplayDate(entity.vat_reg_date) : '—' }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Tax Center</span>
              <span class="detail-value">{{ entity.tax_center || '—' }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          title="Contact & Geolocation"
          :default-open="false"
          chevron-position="inline"
          radius="lg"
        >
          <div class="detail-grid-4">
            <div class="detail-field">
              <span class="detail-label">Contact Email</span>
              <span class="detail-value">{{ entity.email || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Contact Phone</span>
              <span class="detail-value">{{ entity.phone || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">House Number</span>
              <span class="detail-value">{{ entity.house_number || '—' }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Coordinates</span>
              <span class="detail-value">
                {{ entity.latitude && entity.longitude ? `${entity.latitude}, ${entity.longitude}` : '—' }}
              </span>
            </div>
          </div>
        </BaseCollapsible>
      </div>

      <!-- TAB 2: CHILD ENTITIES / OUTLETS (Flush edge-to-edge table) -->
      <div v-show="activeTab === 'children'" class="clean-card table-only-card">
        <div v-if="entity.entity_type_key === 'branch_shop'" class="table-scroll-x">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Outlet</th>
                <th>Default Stock Location</th>
                <th>POS Type</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="childOutlets.length === 0">
                <td colspan="4" class="empty-cell">No outlets linked to {{ entity.name }}.</td>
              </tr>
              <tr v-for="outlet in childOutlets" :key="outlet.id" class="erp-row">
                <td class="td-lead">
                  <div class="lead-row">
                    <BaseAvatar
                      class="entity-logo-avatar"
                      :src="resolveEntityLogo(outlet.entity_id)"
                      :name="outlet.name"
                      size="sm"
                      :bordered="true"
                    />
                    <div class="lead-stack">
                      <span class="cell-primary">{{ outlet.name }}</span>
                      <span class="cell-sub">{{ outlet.code }}</span>
                    </div>
                  </div>
                </td>
                <td><span class="tertiary-plain-text">{{ outlet.default_location_name }}</span></td>
                <td><span class="tertiary-plain-text">{{ getPosTypeLabel(outlet.pos_type) }}</span></td>
                <td>
                  <BaseBadge :color="outlet.state === 'active' ? 'success' : 'gray'" size="sm">
                    {{ outlet.state === 'active' ? 'Active' : 'Inactive' }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else class="table-scroll-x">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Entity</th>
                <th>POS Type</th>
                <th>Costing &amp; Currency</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="childEntities.length === 0">
                <td colspan="4" class="empty-cell">
                  No {{ levelMeta.childLabel.toLowerCase() }} linked to {{ entity.name }}.
                </td>
              </tr>
              <tr
                v-for="child in childEntities"
                :key="child.id"
                class="erp-row is-clickable"
                @click="router.push(`/company-setup/entities/${child.id}`)"
              >
                <td class="td-lead">
                  <div class="lead-row">
                    <BaseAvatar
                      class="entity-logo-avatar"
                      :src="resolveEntityLogo(child)"
                      :name="child.name"
                      size="sm"
                      :bordered="true"
                    />
                    <div class="lead-stack">
                      <span class="cell-primary">{{ child.name }}</span>
                      <span class="cell-sub">{{ child.code }} • {{ child.abbreviation }}</span>
                    </div>
                  </div>
                </td>
                <td><span class="tertiary-plain-text">{{ getPosTypeLabel(child.pos_type) }}</span></td>
                <td>
                  <span class="tertiary-plain-text">
                    {{ getCostingRuleLabel(child.costing_rule) }} · {{ child.base_currency_id }}
                  </span>
                </td>
                <td>
                  <BaseBadge :color="child.state === 'active' ? 'success' : 'gray'" size="sm">
                    {{ child.state === 'active' ? 'Active' : 'Inactive' }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.entity-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
}

.empty-state-card {
  padding: 40px 24px;
  text-align: center;
}

.empty-msg {
  margin: 0;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

/* Procurement Compact Hero Dossier Card */
.dossier-hero-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 20px 24px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.dossier-hero-left {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dossier-hero-identity {
  display: flex;
  align-items: center;
  gap: 14px;
}

.entity-logo-avatar {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.entity-logo-avatar :deep(.qmt-avatar__image) {
  object-fit: cover;
}

.dossier-hero-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dossier-hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.dossier-hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.dossier-hero-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.dossier-hero-metrics {
  display: flex;
  align-items: center;
  gap: 24px;
}

.dossier-hero-metric {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.dossier-metric-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.dossier-metric-value {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.sections-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dossier-section-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.dossier-section-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dossier-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.dossier-section-hint {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 20px;
}

.detail-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 20px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  word-break: break-word;
}

.table-only-card {
  overflow: hidden;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-row {
  height: 60px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-row.is-clickable {
  cursor: pointer;
}

.erp-row.is-clickable:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.lead-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lead-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-cell {
  padding: 36px 24px !important;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 960px) {
  .detail-grid-3,
  .detail-grid-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
