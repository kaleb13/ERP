<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Info, MoreVertical, Settings } from 'lucide-vue-next';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormFileUpload, { type SelectedSingleFilePayload } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import { useToast } from '../../composables/useToast';
import {
  costingRuleOptions,
  currencyOptions,
  entitiesStore,
  getEntityById,
  legalEntityTypeOptions,
  LEVEL_META,
  posTypeOptions,
  resolveEntityLogo,
  sectorOptions,
  taxCenterOptions,
  type EntityLevelKey
} from './companySetupData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() =>
  route.params.id ? Number(route.params.id) : null
);
const existingEntity = computed(() =>
  editId.value ? getEntityById(editId.value) ?? null : null
);
const isEditMode = computed(() => Boolean(existingEntity.value));

const validLevels = new Set<EntityLevelKey>([
  'business_group',
  'organization',
  'branch',
  'branch_shop'
]);

const initialLevel: EntityLevelKey = existingEntity.value
  ? existingEntity.value.entity_type_key
  : typeof route.query.type === 'string' && validLevels.has(route.query.type as EntityLevelKey)
    ? (route.query.type as EntityLevelKey)
    : 'organization';

const entityLevel = ref<EntityLevelKey>(initialLevel);
const levelMeta = computed(() => LEVEL_META[entityLevel.value]);

const activeTab = ref<'identity' | 'configuration'>('identity');
const isSaved = ref(isEditMode.value);
const fieldErrors = ref<Record<string, string>>({});

const form = ref({
  name: existingEntity.value?.name ?? (typeof route.query.name === 'string' ? route.query.name : ''),
  parent_id: existingEntity.value?.parent_id
    ? String(existingEntity.value.parent_id)
    : typeof route.query.parent_id === 'string'
      ? route.query.parent_id
      : '',
  code: existingEntity.value?.code ?? (typeof route.query.code === 'string' ? route.query.code : ''),
  abbreviation:
    existingEntity.value?.abbreviation ??
    (typeof route.query.abbreviation === 'string' ? route.query.abbreviation : ''),
  pos_type:
    existingEntity.value?.pos_type ??
    ((typeof route.query.pos_type === 'string' ? route.query.pos_type : '') as
      | 'retail'
      | 'hospitality'
      | 'mixed'
      | ''),
  is_group:
    existingEntity.value?.is_group ??
    (typeof route.query.is_group === 'string' ? route.query.is_group === '1' : true),
  legal_name: existingEntity.value?.legal_name ?? '',
  trade_name: existingEntity.value?.trade_name ?? '',
  legal_entity_type_id: existingEntity.value?.legal_entity_type_id ?? '',
  date_established: existingEntity.value?.date_established ?? '',
  tin: existingEntity.value?.tin ?? '',
  vat_reg_number: existingEntity.value?.vat_reg_number ?? '',
  vat_reg_date: existingEntity.value?.vat_reg_date ?? '',
  tax_center: existingEntity.value?.tax_center ?? '',
  email: existingEntity.value?.email ?? '',
  phone: existingEntity.value?.phone ?? '',
  house_number: existingEntity.value?.house_number ?? '',
  is_primary: existingEntity.value?.is_primary ?? false,
  logo_url: existingEntity.value?.logo_url ?? '',
  costing_rule: existingEntity.value?.costing_rule ?? ('wac' as 'wac' | 'fifo'),
  base_currency_id: existingEntity.value?.base_currency_id ?? 'ETB',
  sectors: existingEntity.value?.sectors ? [...existingEntity.value.sectors] : [],
  primary_sector: existingEntity.value?.primary_sector ?? '',
  latitude: existingEntity.value?.latitude ?? '',
  longitude: existingEntity.value?.longitude ?? ''
});

watch(
  form,
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const parentOptions = computed(() => {
  const parentLevel = levelMeta.value.parentLevel;
  if (!parentLevel) return [];
  return entitiesStore.value
    .filter((e) => e.entity_type_key === parentLevel && e.id !== editId.value)
    .map((e) => ({ value: String(e.id), label: `${e.name} (${e.code})` }));
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Entities', to: `/company-setup/entities?tab=${entityLevel.value}` },
  {
    label: isEditMode.value
      ? `Edit ${existingEntity.value?.name ?? levelMeta.value.singular}`
      : `Create ${levelMeta.value.singular}`
  }
]);

const tabs = computed<BaseTabItem<'identity' | 'configuration'>[]>(() => [
  { id: 'identity', label: `${levelMeta.value.singular} Identity`, icon: Info },
  { id: 'configuration', label: 'Configuration', icon: Settings }
]);

const logoFileName = ref('');
const resolvedLogoFileRef = computed<string>({
  get: () => {
    if (logoFileName.value) return logoFileName.value;
    if (!form.value.logo_url) return '';
    return form.value.logo_url.startsWith('data:')
      ? 'entity-logo.png'
      : form.value.logo_url.split('/').pop() || 'entity-logo.png';
  },
  set: (val) => {
    logoFileName.value = val;
    if (!val) form.value.logo_url = '';
  }
});

const handleLogoSelected = (payload: SelectedSingleFilePayload) => {
  logoFileName.value = payload.fileName;
  if (payload.dataUrl) {
    form.value.logo_url = payload.dataUrl;
  }
};

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({
    form: form.value,
    logoFileName: logoFileName.value,
    entityLevel: entityLevel.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    logoFileName.value = snap.logoFileName;
    entityLevel.value = snap.entityLevel;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

onMounted(() => {
  captureBaseline();
});

const toggleSector = (sector: string, checked: boolean) => {
  if (checked) {
    if (!form.value.sectors.includes(sector)) form.value.sectors.push(sector);
    if (!form.value.primary_sector) form.value.primary_sector = sector;
  } else {
    form.value.sectors = form.value.sectors.filter((s) => s !== sector);
    if (form.value.primary_sector === sector) {
      form.value.primary_sector = form.value.sectors[0] ?? '';
    }
  }
};

const clearForm = () => {
  form.value = {
    name: '',
    parent_id: '',
    code: '',
    abbreviation: '',
    pos_type: '',
    is_group: entityLevel.value !== 'branch_shop',
    legal_name: '',
    trade_name: '',
    legal_entity_type_id: '',
    date_established: '',
    tin: '',
    vat_reg_number: '',
    vat_reg_date: '',
    tax_center: '',
    email: '',
    phone: '',
    house_number: '',
    is_primary: false,
    logo_url: '',
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: [],
    primary_sector: '',
    latitude: '',
    longitude: ''
  };
  fieldErrors.value = {};
  clearProblems();
};

// ─── Problems to fix before saving ───
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Name is required.';
  if (levelMeta.value.parentLevel && !form.value.parent_id) {
    errors.parent_id = `Parent ${levelMeta.value.parentLabel} is required.`;
  }
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsInactive,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() =>
  fieldProblems(collectErrors(), () => {
    activeTab.value = 'identity';
  })
);

const validateForm = (asInactive: boolean): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems(asInactive);
};

// An inline error goes away as soon as its input is fixed
watch(
  form,
  () => {
    const current = collectErrors();
    Object.keys(fieldErrors.value).forEach((key) => {
      if (current[key]) fieldErrors.value[key] = current[key];
      else delete fieldErrors.value[key];
    });
  },
  { deep: true }
);

const handleSave = (saveAsInactive = false) => {
  if (!validateForm(saveAsInactive)) return;

  const trimmedName = form.value.name.trim();
  const seq =
    entitiesStore.value.filter((e) => e.entity_type_key === entityLevel.value).length + 1;
  const code =
    form.value.code.trim() ||
    `QMT-${levelMeta.value.codePrefix}-${String(seq).padStart(3, '0')}`;
  const abbr =
    form.value.abbreviation.trim().toUpperCase() ||
    trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 3)
      .toUpperCase();

  const hasDetail = Boolean(
    form.value.legal_name ||
      form.value.tin ||
      form.value.vat_reg_number ||
      form.value.email ||
      form.value.phone
  );

  if (existingEntity.value) {
    Object.assign(existingEntity.value, {
      name: trimmedName,
      code,
      abbreviation: abbr,
      parent_id: form.value.parent_id ? Number(form.value.parent_id) : null,
      pos_type: form.value.pos_type,
      is_group: form.value.is_group,
      has_detail: hasDetail,
      legal_name: form.value.legal_name.trim() || trimmedName,
      trade_name: form.value.trade_name.trim() || trimmedName,
      legal_entity_type_id: form.value.legal_entity_type_id,
      date_established: form.value.date_established,
      tin: form.value.tin.trim(),
      vat_reg_number: form.value.vat_reg_number.trim(),
      vat_reg_date: form.value.vat_reg_date,
      tax_center: form.value.tax_center,
      email: form.value.email.trim(),
      phone: form.value.phone.trim(),
      house_number: form.value.house_number.trim(),
      is_primary: form.value.is_primary,
      logo_url: form.value.logo_url,
      costing_rule: form.value.costing_rule,
      base_currency_id: form.value.base_currency_id,
      sectors: [...form.value.sectors],
      primary_sector: form.value.primary_sector,
      latitude: form.value.latitude.trim(),
      longitude: form.value.longitude.trim(),
      state: saveAsInactive ? 'inactive' : existingEntity.value.state
    });
    isSaved.value = true;
    toast.success(`Updated "${trimmedName}".`);
    router.push('/company-setup/entities');
    return;
  }

  const nextId = Math.max(100, ...entitiesStore.value.map((e) => e.id)) + 1;
  const parentEntity = form.value.parent_id ? getEntityById(Number(form.value.parent_id)) : null;

  entitiesStore.value.unshift({
    id: nextId,
    uuid: `ent-${nextId}`,
    code,
    name: trimmedName,
    abbreviation: abbr,
    entity_type_key: entityLevel.value,
    parent_id: form.value.parent_id ? Number(form.value.parent_id) : null,
    pos_type: form.value.pos_type,
    is_group: form.value.is_group,
    has_detail: hasDetail,
    state: saveAsInactive ? 'inactive' : 'active',
    legal_name: form.value.legal_name.trim() || trimmedName,
    trade_name: form.value.trade_name.trim() || trimmedName,
    legal_entity_type_id: form.value.legal_entity_type_id,
    date_established: form.value.date_established,
    tin: form.value.tin.trim(),
    vat_reg_number: form.value.vat_reg_number.trim(),
    vat_reg_date: form.value.vat_reg_date,
    tax_center: form.value.tax_center,
    email: form.value.email.trim(),
    phone: form.value.phone.trim(),
    house_number: form.value.house_number.trim(),
    is_primary: form.value.is_primary,
    logo_url: form.value.logo_url || resolveEntityLogo(parentEntity ?? null),
    costing_rule: form.value.costing_rule,
    base_currency_id: form.value.base_currency_id,
    sectors: [...form.value.sectors],
    primary_sector: form.value.primary_sector,
    latitude: form.value.latitude.trim(),
    longitude: form.value.longitude.trim()
  });

  isSaved.value = true;
  toast.success(`${levelMeta.value.singular} "${trimmedName}" saved.`);
  router.push('/company-setup/entities');
};

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-inactive',
    label: 'Save as Inactive',
    onClick: () => handleSave(true)
  }
]);
</script>

<template>
  <div class="entity-create-page">
    <!-- Transparent Top Bar directly on #FAFAFA canvas -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topBarMenuItems" minWidth="180px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              :active="isOpen"
              title="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="handleSave(false)">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsInactive ? 'Save as Inactive' : 'Save'"
      @select="goToProblem"
      @action="handleSave(problemsAsInactive)"
      @close="clearProblems"
    />

    <div class="tabs-header-wrap">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
    </div>

    <!-- TAB 1: ENTITY IDENTITY -->
    <div v-show="activeTab === 'identity'" class="tab-panel-stack">
      <div class="clean-card form-card-body">
        <div class="form-grid-3">
          <FormEntitySelect
            v-if="levelMeta.parentLevel"
            v-model="form.parent_id"
            :label="`Parent ${levelMeta.parentLabel}`"
            :options="parentOptions"
            :placeholder="`Select ${levelMeta.parentLabel}`"
            :error="fieldErrors.parent_id"
            data-problem="parent_id"
            :ignore-permission-lock="true"
            required
          />
          <FormInput
            v-model="form.name"
            label="Name"
            :error="fieldErrors.name"
            data-problem="name"
            required
          />
          <FormInput
            v-if="!levelMeta.parentLevel"
            v-model="form.code"
            label="Code"
          />
          <FormInput
            v-model="form.abbreviation"
            label="Abbreviation"
          />
        </div>

        <div class="card-row-divider" />

        <div class="form-grid-3">
          <FormInput
            v-if="levelMeta.parentLevel"
            v-model="form.code"
            label="Code"
          />
          <FormSelect
            v-model="form.pos_type"
            label="POS Type"
            :options="posTypeOptions"
            placeholder="Select Type"
          />
        </div>

        <FormCheckbox
          v-model="form.is_group"
          label="Can Have Sub-Entities"
          description="Enable when this entity governs lower-tier branches or shops."
        />
      </div>

      <!-- Collapsed-by-default Secondary Sections (Procurement Standard: inline chevron, title-only) -->
      <BaseCollapsible
        title="Legal & Tax Registration"
        :default-open="false"
        chevron-position="inline"
        radius="lg"
      >
        <div class="collapsible-form-stack">
          <div class="form-grid-3">
            <FormInput
              v-model="form.legal_name"
              label="Official Legal Name"
            />
            <FormInput
              v-model="form.trade_name"
              label="Trade Name"
            />
            <FormSelect
              v-model="form.legal_entity_type_id"
              label="Legal Entity Type"
              :options="legalEntityTypeOptions"
              placeholder="Select Type"
            />
          </div>

          <div class="form-grid-3">
            <FormInput v-model="form.date_established" type="date" label="Establishment Date" />
            <FormInput v-model="form.tin" label="TIN Number" />
            <FormInput v-model="form.vat_reg_number" label="VAT Reg Number" />
          </div>

          <div class="form-grid-3">
            <FormInput v-model="form.vat_reg_date" type="date" label="VAT Reg Date" />
            <FormSelect
              v-model="form.tax_center"
              label="Tax Center"
              :options="taxCenterOptions"
              placeholder="Select Tax Center"
            />
          </div>
        </div>
      </BaseCollapsible>

      <BaseCollapsible
        title="Contact & Branding Logo"
        :default-open="false"
        chevron-position="inline"
        radius="lg"
      >
        <div class="detail-split-layout">
          <div class="detail-fields-col">
            <div class="form-grid-2">
              <FormInput v-model="form.email" label="Contact Email" />
              <FormInput v-model="form.phone" label="Contact Phone" />
            </div>

            <FormInput v-model="form.house_number" label="House Number" />

            <FormCheckbox
              v-model="form.is_primary"
              label="Primary Branch / Shop"
              description="Mark as the primary operating address for this entity."
            />
          </div>

          <div class="upload-logo-panel">
            <FormFileUpload
              v-model:file-ref="resolvedLogoFileRef"
              :preview-url="form.logo_url"
              label="Entity Logo"
              optional
              size="sm"
              single
              show-image-preview
              accept="image/*"
              formats="PNG, JPG, or SVG up to 10 MB"
              @file-selected="handleLogoSelected"
              @remove-file="form.logo_url = ''; logoFileName = ''"
            />
          </div>
        </div>
      </BaseCollapsible>
    </div>

    <!-- TAB 2: CONFIGURATION -->
    <div v-show="activeTab === 'configuration'" class="tab-panel-stack">
      <div class="clean-card form-card-body">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.costing_rule"
            label="Costing Rule"
            :options="costingRuleOptions"
            placeholder="Select Costing Rule"
          />
          <FormSelect
            v-model="form.base_currency_id"
            label="Base Currency"
            :options="currencyOptions"
            placeholder="Select Currency"
          />
          <FormSelect
            v-model="form.primary_sector"
            label="Primary Sector"
            :options="sectorOptions"
            placeholder="Select Primary Sector"
          />
        </div>

        <div class="card-row-divider" />

        <div class="sectors-block">
          <label class="field-label">Operating Sectors</label>
          <div class="sectors-checkbox-grid">
            <FormCheckbox
              v-for="sec in sectorOptions"
              :key="sec.value"
              :model-value="form.sectors.includes(sec.value)"
              :label="sec.label"
              @update:model-value="(val) => toggleSector(sec.value, Boolean(val))"
            />
          </div>
        </div>

        <div class="card-row-divider" />

        <div class="form-grid-2">
          <FormInput v-model="form.latitude" label="Latitude" />
          <FormInput v-model="form.longitude" label="Longitude" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.entity-create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tabs-header-wrap {
  display: flex;
  align-items: center;
}

.tab-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.collapsible-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 240px;
  gap: 24px;
  align-items: start;
}

.detail-fields-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.card-row-divider {
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.sectors-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.field-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.sectors-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.upload-logo-panel {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.upload-panel-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.upload-logo-dropzone {
  position: relative;
  height: 156px;
  border: 1px dashed var(--alias-color-border-primary, #d4d4d4);
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 140ms ease;
}

.upload-logo-dropzone:hover {
  border-color: var(--alias-color-brand-blue-primary, #0b529c);
}

.uploaded-logo-preview {
  max-width: 80%;
  max-height: 80%;
  object-fit: contain;
}

.logo-remove-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.logo-remove-btn:hover {
  color: var(--alias-color-icon-error, #e7000b);
}

.upload-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}

.upload-icon-circle {
  width: 36px;
  height: 36px;
  border-radius: 9999px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-icon-tertiary, #737373);
  display: flex;
  align-items: center;
  justify-content: center;
}

.upload-cta-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.upload-sub-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

@media (max-width: 960px) {
  .detail-split-layout,
  .form-grid-3,
  .sectors-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
