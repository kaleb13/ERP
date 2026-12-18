<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  FileText, Plus, CheckCircle2, MoreVertical, X, Tag,
  ChevronDown, ChevronRight
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import AppDataTable from '../../components/AppDataTable.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormInput from '../../components/FormInput.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import FormRichText from '../../components/FormRichText.vue';
import TableFloatingBar from '../../components/TableFloatingBar.vue';
import DynamicInfoFieldsCard, { type DynamicInfoField } from '../../components/hr/DynamicInfoFieldsCard.vue';
import { type ColumnDef } from '../../components/BaseTable.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import {
  letterTemplatesData,
  LETTER_TYPE_MAP,
  AVAILABLE_MERGE_TOKENS,
  renderTemplatePreview,
  addLetterTemplate,
  updateLetterTemplate,
  deleteLetterTemplate,
  duplicateLetterTemplate,
  type LetterType,
  type LetterTemplateRecord,
  type MergeToken
} from './letterData';

const router = useRouter();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3) ───
// Exact Sidebar Page Name Only: [Monitor] > Letter Templates
const breadcrumbItems = [
  { label: 'Letter Templates' }
];

const searchQuery = ref('');
const selectedTypeFilter = ref<string>('all');
const { toast } = useToast();
const { openStateModal } = useStatusTransitionModal();

const handleOpenTemplateStateTransition = (tmpl: LetterTemplateRecord) => {
  openStateModal({
    entityType: 'Letter Template',
    entityName: `${tmpl.name} (${tmpl.code})`,
    current: tmpl.state,
    onApply: (nextState, reason) => {
      tmpl.state = nextState;
      toast.success(
        `Template "${tmpl.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};
const { confirmDelete } = useConfirmDelete();

const selectedTemplateIds = ref<number[]>([]);
const isAllTemplatesSelected = computed(
  () =>
    paginatedTemplates.value.length > 0 &&
    paginatedTemplates.value.every((t) => selectedTemplateIds.value.includes(t.id))
);
const isPartiallyTemplatesSelected = computed(() => {
  const n = paginatedTemplates.value.filter((t) => selectedTemplateIds.value.includes(t.id)).length;
  return n > 0 && n < paginatedTemplates.value.length;
});
const toggleSelectAllTemplates = (checked: boolean) => {
  const pageIds = paginatedTemplates.value.map((t) => t.id);
  if (checked) {
    selectedTemplateIds.value = Array.from(new Set([...selectedTemplateIds.value, ...pageIds]));
  } else {
    selectedTemplateIds.value = selectedTemplateIds.value.filter((id) => !pageIds.includes(id));
  }
};
const toggleSelectTemplate = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedTemplateIds.value.includes(id)) selectedTemplateIds.value.push(id);
  } else {
    selectedTemplateIds.value = selectedTemplateIds.value.filter((x) => x !== id);
  }
};
const handleBulkDuplicateTemplates = () => {
  const count = selectedTemplateIds.value.length;
  selectedTemplateIds.value.forEach((id) => duplicateLetterTemplate(id));
  toast.success(`Duplicated ${count} letter template${count === 1 ? '' : 's'}.`);
  selectedTemplateIds.value = [];
};
const handleBulkDeleteTemplates = async () => {
  const count = selectedTemplateIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? letterTemplatesData.value.find((t) => t.id === selectedTemplateIds.value[0]) : undefined;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Letter Template' : 'Letter Templates',
    entityName: single ? `${single.name} (${single.code})` : `${count} selected letter templates`,
    count
  });
  if (!ok) return;
  selectedTemplateIds.value.forEach((id) => deleteLetterTemplate(id));
  toast.success(`Deleted ${count} letter template${count === 1 ? '' : 's'}.`);
  selectedTemplateIds.value = [];
};

const showToast = (msg: string) => {
  toast.success(msg);
};

// ─── Filtered Dataset ───
const filteredTemplates = computed(() => {
  return letterTemplatesData.value.filter(t => {
    // Type filter
    if (selectedTypeFilter.value !== 'all' && t.letter_type !== selectedTypeFilter.value) return false;

    // Search query
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase();
      const matchName = t.name.toLowerCase().includes(q);
      const matchCode = t.code.toLowerCase().includes(q);
      const matchDesc = t.description.toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchDesc) return false;
    }

    return true;
  });
});

const currentPage = ref(1);
const perPage = ref(10);

const paginatedTemplates = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredTemplates.value.slice(start, start + perPage.value);
});

// ─── Table Columns (Matching Figma 7454:138158 exactly) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'select', label: '', width: '40px', sortable: false, visible: true },
  { key: 'name', label: 'Name', sortable: true, visible: true },
  { key: 'template_type', label: 'Template Type', sortable: true, visible: true },
  { key: 'approval_required', label: 'Approval Required', sortable: true, visible: true },
  { key: 'owning_entity', label: 'Owning Entity', sortable: true, visible: true },
  { key: 'status', label: 'Status', sortable: true, visible: true },
  { key: 'actions', label: 'Actions', width: '60px', sortable: false, visible: true }
]);

const handleToggleColumn = (colKey: string | { key: string; visible: boolean }) => {
  const k = typeof colKey === 'string' ? colKey : colKey.key;
  const col = tableColumns.value.find(c => c.key === k);
  if (col) {
    col.visible = typeof colKey === 'string' ? !col.visible : colKey.visible;
  }
};

const isColVisible = (key: string) => {
  const col = tableColumns.value.find(c => c.key === key);
  return col ? col.visible !== false : true;
};

// ─── Bottom Drawer State (Figma 7454:138406 & 7454:138747) ───
const isCreateDrawerOpen = ref(false);
const drawerActiveMode = ref<'split' | 'editor' | 'preview'>('split');
const drawerModeTabs: BaseTabItem<'split' | 'editor' | 'preview'>[] = [
  { id: 'split', label: 'Split View' },
  { id: 'editor', label: 'Editor' },
  { id: 'preview', label: 'Preview' }
];
const isDescriptionAccordionOpen = ref(false);

const typeOptions: { value: LetterType; label: string }[] = [
  { value: 'promotion', label: 'Promotion' },
  { value: 'experience', label: 'Experience Letter' },
  { value: 'salary_certificate', label: 'Salary Certificate' },
  { value: 'employment_confirmation', label: 'Employment Confirmation' },
  { value: 'bank_reference', label: 'Bank Reference' },
  { value: 'warning', label: 'Warning Letter' },
  { value: 'offer', label: 'Job Offer' },
  { value: 'transfer', label: 'Transfer Directive' },
  { value: 'termination', label: 'Termination Notice' }
];

// Currently selected fetch information tokens (DynamicInfoFieldsCard)
const selectedFetchTokens = ref<string[]>([
  '{{employee_name}}',
  '{{job_position}}',
  '{{department}}'
]);

const handleToggleDynamicField = (field: DynamicInfoField, checked: boolean) => {
  const idx = selectedFetchTokens.value.indexOf(field.token);
  if (checked && idx === -1) {
    selectedFetchTokens.value.push(field.token);
  } else if (!checked && idx >= 0) {
    selectedFetchTokens.value.splice(idx, 1);
  }
};

// Form state for creating template
const templateForm = ref({
  name: 'For Promotion',
  code: 'LT-PRO',
  letter_type: 'promotion' as LetterType,
  requires_approval: true,
  body: 'In recognition of your outstanding performance, leadership, and dedicated service, Executive Management is pleased to confirm your promotion.',
  description: 'Corporate promotion letter template for grade advancement and salary revision.'
});

const handleOpenCreateDrawer = () => {
  templateForm.value = {
    name: 'For Promotion',
    code: 'LT-PRO',
    letter_type: 'promotion',
    requires_approval: true,
    body: 'In recognition of your outstanding performance, leadership, and dedicated service, Executive Management is pleased to confirm your promotion.',
    description: 'Corporate promotion letter template for grade advancement and salary revision.'
  };
  selectedFetchTokens.value = ['{{employee_name}}', '{{job_position}}', '{{department}}'];
  isCreateDrawerOpen.value = true;
};

// Computed fact sheet columns for preview
const previewFactColumns = computed(() => {
  const map: Record<string, { label: string; sample: string }> = {
    '{{employee_name}}': { label: 'Full Name', sample: 'Almaz Kebede' },
    '{{employee_id}}': { label: 'Employee ID', sample: 'EMP-00124' },
    '{{employment_type}}': { label: 'Employment Type', sample: 'Permanent' },
    '{{tin}}': { label: 'TIN / Tax ID', sample: '0048291750' },
    '{{job_position}}': { label: 'Job Position', sample: 'Senior Accountant' },
    '{{position}}': { label: 'Job Position', sample: 'Senior Accountant' },
    '{{department}}': { label: 'Department / Unit', sample: 'Finance Division' },
    '{{job_grade}}': { label: 'Job Grade', sample: 'Grade IX' },
    '{{work_location}}': { label: 'Work Location', sample: 'Addis Ababa HQ' },
    '{{basic_salary}}': { label: 'Basic Salary', sample: 'ETB 32,000' },
    '{{currency}}': { label: 'Currency', sample: 'ETB' },
    '{{allowances_total}}': { label: 'Allowances Total', sample: 'ETB 4,500' },
    '{{gross_pay}}': { label: 'Gross Monthly Pay', sample: 'ETB 36,500' },
    '{{monthly_allowance}}': { label: 'Allowances', sample: 'ETB 4,500' },
    '{{effective_date}}': { label: 'Effective Date', sample: 'Jul 25, 2027' },
    '{{hire_date}}': { label: 'Hire Date', sample: 'Jan 15, 2023' },
    '{{issue_date}}': { label: 'Issue Date', sample: 'Jul 10, 2027' },
    '{{last_working_day}}': { label: 'Last Working Day', sample: 'Jul 20, 2027' },
    '{{last_working_date}}': { label: 'Last Working Date', sample: 'Jul 20, 2027' },
    '{{recipient_name}}': { label: 'Addressee Name', sample: 'HR Department' },
    '{{recipient_org}}': { label: 'Recipient Org', sample: 'Zemen Bank' },
    '{{recipient_address}}': { label: 'Recipient Address', sample: 'Bole, Addis Ababa' },
    '{{signatory_title}}': { label: 'Signatory Title', sample: 'Director of HR' },
    '{{addressed_organization}}': { label: 'Addressed Org', sample: 'Zemen Bank' }
  };

  return selectedFetchTokens.value.map(token => ({
    token,
    label: map[token]?.label || token.replace(/[{}]/g, '').replace(/_/g, ' '),
    sample: map[token]?.sample || '-'
  }));
});

const handleSaveTemplate = () => {
  if (!templateForm.value.name || !templateForm.value.code) {
    showToast('Please fill in required fields.');
    return;
  }

  addLetterTemplate({
    code: templateForm.value.code,
    name: templateForm.value.name,
    description: templateForm.value.description,
    letter_type: templateForm.value.letter_type,
    entity_id: null,
    entity_name: 'Bole Branch',
    document_type_id: 101,
    body: templateForm.value.body,
    requires_approval: templateForm.value.requires_approval,
    is_system: false,
    status: 'acceptForAll',
    user_id: 1,
    state: 'active'
  });

  isCreateDrawerOpen.value = false;
  showToast(`Template "${templateForm.value.name}" created successfully.`);
};

// Preview inspection modal
const inspectingTemplate = ref<LetterTemplateRecord | null>(null);
const isInspectionModalOpen = ref(false);

const handleInspectTemplate = (tmpl: LetterTemplateRecord) => {
  inspectingTemplate.value = tmpl;
  isInspectionModalOpen.value = true;
};
</script>

<template>
  <div class="letter-templates-page">
    <!-- Breadcrumb Standard (AGENTS.md Rule 3) -->
    <AppBreadcrumb :items="breadcrumbItems" />

    <!-- Unified Data Table Container (Matching Figma 7454:138158) -->
    <AppDataTable
      title="Letter Templates"
      subtitle="Configure corporate letter designs, dynamic merge tokens, and governance sign-off workflows."
      :columns="tableColumns"
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search letter template..."
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredTemplates.length"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
    >
      <!-- Actions Slot -->
      <template #actions>
        <AppButton variant="primary" size="sm" @click="handleOpenCreateDrawer">
          <template #icon-left>
            <Plus :size="16" />
          </template>
          Create Template
        </AppButton>
      </template>

      <!-- Table Body -->
      <template #default>
        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th v-if="isColVisible('select')" class="th-check">
                  <FormCheckbox
                    :model-value="isAllTemplatesSelected"
                    :indeterminate="isPartiallyTemplatesSelected"
                    @update:model-value="(v) => toggleSelectAllTemplates(Boolean(v))"
                  />
                </th>
                <th v-if="isColVisible('select')" class="th-row-num">#</th>
                <th v-if="isColVisible('name')" class="th-name">Name</th>
                <th v-if="isColVisible('template_type')">Template Type</th>
                <th v-if="isColVisible('approval_required')">Approval Required</th>
                <th v-if="isColVisible('owning_entity')">Owning Entity</th>
                <th v-if="isColVisible('status')">Status</th>
                <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(tmpl, _rowIdx) in paginatedTemplates"
                :key="tmpl.id"
                class="table-row-hover"
                :class="{ 'row-selected': selectedTemplateIds.includes(tmpl.id) }"
                @click="handleInspectTemplate(tmpl)"
              >
                <!-- Checkbox -->
                <td v-if="isColVisible('select')" class="td-check" @click.stop>
                  <FormCheckbox
                    :model-value="selectedTemplateIds.includes(tmpl.id)"
                    @update:model-value="(v) => toggleSelectTemplate(tmpl.id, Boolean(v))"
                  />
                </td>
                <td v-if="isColVisible('select')" class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

                <!-- Name Column (Title on top, code on bottom) -->
                <td v-if="isColVisible('name')" class="td-name">
                  <div class="template-name-cell">
                    <span class="table-name-primary">{{ tmpl.name }}</span>
                    <span class="table-code-subtext">{{ tmpl.code }}</span>
                  </div>
                </td>

                <!-- Template Type (Plain text) -->
                <td v-if="isColVisible('template_type')" class="td-tertiary">
                  <span class="cell-plain-text">{{ LETTER_TYPE_MAP[tmpl.letter_type]?.label || tmpl.letter_type }}</span>
                </td>

                <!-- Approval Required (Plain text: Yes / No) -->
                <td v-if="isColVisible('approval_required')" class="td-tertiary">
                  <span class="cell-plain-text">{{ tmpl.requires_approval ? 'Yes' : 'No' }}</span>
                </td>

                <!-- Owning Entity -->
                <td v-if="isColVisible('owning_entity')" class="td-tertiary">
                  <span class="cell-plain-text">{{ tmpl.entity_name || 'Bole Branch' }}</span>
                </td>

                <!-- Status (Active / Inactive State Pill) -->
                <td v-if="isColVisible('status')" class="td-state">
                  <BaseBadge
                    clickable
                    :color="tmpl.state === 'active' ? 'success' : 'gray'"
                    title="Click to change template state"
                    @click="handleOpenTemplateStateTransition(tmpl)"
                  >
                    {{ tmpl.state === 'active' ? 'Active' : 'Inactive' }}
                  </BaseBadge>
                </td>

                <!-- Row Actions -->
                <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                  <button class="btn-action-dots" title="More options" @click="handleInspectTemplate(tmpl)">
                    <MoreVertical :size="16" />
                  </button>
                </td>
              </tr>

              <!-- Empty State -->
              <tr v-if="filteredTemplates.length === 0">
                <td colspan="8" class="empty-state-cell">
                  <div class="empty-container">
                    <FileText :size="36" class="empty-icon" />
                    <p class="empty-title">No templates found</p>
                    <p class="empty-desc">No letter templates match the current filter or search criteria.</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </AppDataTable>

    <!-- ═══════════════════════════════════════════════════════════════════════ -->
    <!-- BOTTOM DRAWER: CREATE LETTER TEMPLATE (Figma 7454:138406 & 7454:138747) -->
    <!-- ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="isCreateDrawerOpen" class="drawer-backdrop" @click="isCreateDrawerOpen = false">
      <div class="bottom-drawer-container" @click.stop>
        <!-- Top Drag Pill -->
        <div class="drawer-drag-pill"></div>

        <!-- Drawer Header -->
        <div class="drawer-header">
          <div class="drawer-header-left">
            <h2 class="drawer-title">Create Letter Template</h2>
            <p class="drawer-subtext">Configure Letter layout and Visibility</p>
          </div>

          <div class="drawer-header-right">
            <!-- Primary Capsule View Mode Tabs (BaseTabs Standard) -->
            <BaseTabs v-model="drawerActiveMode" :tabs="drawerModeTabs" />

            <!-- Close icon button -->
            <button class="btn-close-header" @click="isCreateDrawerOpen = false">
              <X :size="18" />
            </button>
          </div>
        </div>

        <!-- Drawer Body: Side-by-Side Flex Layout -->
        <div class="drawer-split-body" :class="'mode-' + drawerActiveMode">
          <!-- LEFT PANE: CREATE FORM (Figma 7454:138747) -->
          <div v-show="drawerActiveMode === 'split' || drawerActiveMode === 'editor'" class="drawer-form-pane">
            <div class="pane-scroll-inner">
              <!-- Main Form Card -->
              <div class="figma-form-card">
                <!-- Template Name & Template Code -->
                <div class="form-grid-2">
                  <FormInput
                    v-model="templateForm.name"
                    label="Template Name *"
                    required
                  />
                  <FormInput
                    v-model="templateForm.code"
                    label="Template Code *"
                    required
                  />
                </div>

                <!-- Template Type -->
                <FormSelect
                  v-model="templateForm.letter_type"
                  label="Template Type *"
                  :options="typeOptions"
                  required
                />

                <!-- Approval Workflow Required Checkbox -->
                <FormCheckbox
                  v-model="templateForm.requires_approval"
                  label="Approval Workflow Required"
                  description="When active, outgoing letters generated from this template require authorized hr sign-off before official corporate sealing."
                />

                <!-- Dynamic Information Data Fields Picker (Figma 7528:133271) -->
                <DynamicInfoFieldsCard
                  :selected-tokens="selectedFetchTokens"
                  @toggle-field="handleToggleDynamicField"
                />

                <!-- Letter Body (Figma Node 8779:68714 Rich Text Component) -->
                <FormRichText
                  v-model="templateForm.body"
                  label="Letter Body"
                  placeholder="Enter formal letter template body (supports merge tokens like {{employee_name}}, {{position}}, etc.)..."
                  required
                  :max-length="5000"
                />
              </div>

              <!-- Accordion: Description For This template (Figma 7454:138406) -->
              <div class="figma-accordion-card">
                <div class="accordion-header" @click="isDescriptionAccordionOpen = !isDescriptionAccordionOpen">
                  <span class="accordion-title">Description For This template</span>
                  <component :is="isDescriptionAccordionOpen ? ChevronDown : ChevronRight" :size="16" class="accordion-chevron" />
                </div>

                <div v-show="isDescriptionAccordionOpen" class="accordion-body">
                  <FormInput
                    v-model="templateForm.description"
                    label="Template Governance Description"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- RIGHT PANE: REAL-TIME LIVE PREVIEW (Figma 7454:138747) -->
          <div v-show="drawerActiveMode === 'split' || drawerActiveMode === 'preview'" class="drawer-preview-pane">
            <div class="preview-scroll-viewport">
              <!-- Live Preview Test Context Pill -->
              <div class="live-test-context-pill">
                <span class="blue-dot"></span>
                <span>Live Preview Test Context</span>
              </div>

              <!-- Minimalist Document Paper Sheet -->
              <div class="figma-document-sheet">
                <!-- Letterhead Brand Row -->
                <div class="doc-header-row">
                  <div class="doc-brand-block">
                    <div class="brand-logo-m">
                      <svg width="36" height="36" viewBox="0 0 40 40" fill="none">
                        <circle cx="20" cy="20" r="19" stroke="#0B529C" stroke-width="2" />
                        <path d="M12 28L18 14L22 22L26 14L32 28" stroke="#0B529C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </div>
                    <div class="brand-text-block">
                      <h4 class="brand-company-title">Qelem Meda Technologies</h4>
                      <p class="brand-company-sub">QMT - Addis Ababa, Ethiopia.</p>
                    </div>
                  </div>

                  <div class="doc-meta-block">
                    <p class="meta-line">Ref: Place for ref no.</p>
                    <p class="meta-line">Date: Place for Date.</p>
                  </div>
                </div>

                <!-- Structured Fact Sheet Table (Directly reflects selected Fetch Tokens!) -->
                <div class="figma-fact-sheet-card">
                  <table class="figma-fact-table">
                    <thead>
                      <tr>
                        <th v-for="col in previewFactColumns" :key="col.token">
                          {{ col.label }}
                        </th>
                        <th v-if="previewFactColumns.length === 0">
                          Full Name
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td v-for="col in previewFactColumns" :key="col.token" class="fact-bold-val">
                          {{ col.sample }}
                        </td>
                        <td v-if="previewFactColumns.length === 0" class="fact-bold-val">
                          -
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <!-- Body Content Text Block -->
                <div class="figma-letter-body-block">
                  <p class="body-lead-text">
                    {{ templateForm.body || 'Body Content...' }}
                  </p>
                </div>

                <!-- Minimalist Page 1/1 Pill (Bottom-Right) -->
                <div class="page-counter-pill">
                  <span>Page 1/1</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Drawer Footer (Figma 7454:138747) -->
        <div class="drawer-footer">
          <AppButton variant="outline" size="sm" @click="isCreateDrawerOpen = false">
            <template #icon-left><X :size="14" /></template>
            <span>Close</span>
          </AppButton>

          <AppButton variant="primary" size="sm" @click="handleSaveTemplate">
            Save
          </AppButton>
        </div>
      </div>
    </div>

    <!-- Template Inspection Modal -->
    <div v-if="isInspectionModalOpen && inspectingTemplate" class="modal-backdrop" @click="isInspectionModalOpen = false">
      <div class="document-modal-content" @click.stop>
        <div class="doc-modal-header">
          <div class="doc-header-info">
            <span class="doc-code-pill">{{ inspectingTemplate.code }}</span>
            <h2 class="doc-title">{{ inspectingTemplate.name }}</h2>
          </div>
          <button class="btn-close-header" @click="isInspectionModalOpen = false">
            <X :size="18" />
          </button>
        </div>

        <div class="document-paper-container">
          <div class="figma-document-sheet modal-sheet">
            <div class="doc-header-row">
              <div class="doc-brand-block">
                <div class="brand-logo-m">
                  <svg width="36" height="36" viewBox="0 0 40 40" fill="none">
                    <circle cx="20" cy="20" r="19" stroke="#0B529C" stroke-width="2" />
                    <path d="M12 28L18 14L22 22L26 14L32 28" stroke="#0B529C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </div>
                <div class="brand-text-block">
                  <h4 class="brand-company-title">Qelem Meda Technologies</h4>
                  <p class="brand-company-sub">QMT - Addis Ababa, Ethiopia.</p>
                </div>
              </div>
              <div class="doc-meta-block">
                <p class="meta-line">Ref: {{ inspectingTemplate.code }}</p>
                <p class="meta-line">Type: {{ LETTER_TYPE_MAP[inspectingTemplate.letter_type]?.label }}</p>
              </div>
            </div>

            <div class="figma-fact-sheet-card">
              <table class="figma-fact-table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Verified Designation</th>
                    <th>Department</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td class="fact-bold-val">Sample Employee</td>
                    <td class="fact-bold-val">Verified Position</td>
                    <td class="fact-val">Assigned Department</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="figma-letter-body-block">
              <p class="body-lead-text">
                {{ inspectingTemplate.body }}
              </p>
            </div>

            <div class="page-counter-pill">
              <span>Page 1/1</span>
            </div>
          </div>
        </div>

        <div class="drawer-footer">
          <button class="btn-footer-close" @click="isInspectionModalOpen = false">
            <X :size="14" />
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>

    <TableFloatingBar
      :show="selectedTemplateIds.length > 0"
      :selected-count="selectedTemplateIds.length"
      :total-count="filteredTemplates.length"
      :show-change-status="false"
      :show-edit="false"
      :show-more="false"
      @selectAll="() => (selectedTemplateIds = filteredTemplates.map((t) => t.id))"
      @duplicate="handleBulkDuplicateTemplates"
      @delete="handleBulkDeleteTemplates"
      @clear="selectedTemplateIds = []"
    />
  </div>
</template>

<style scoped>
.letter-templates-page {
  padding: 0;
  max-width: 1400px;
  margin: 0 auto;
}

/* Table Controls */
.table-controls-wrapper {
  padding: 0 16px 14px 16px;
}

.table-filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.search-box {
  flex: 1;
  max-width: 380px;
}

.search-input {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  outline: none;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.search-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.table-toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-secondary-toolbar {
  height: 36px;
  padding: 0 14px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-secondary-toolbar:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.btn-icon-toolbar {
  width: 36px;
  height: 36px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-tertiary, #737373);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-icon-toolbar:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
}

.btn-primary-blue {
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: background-color 0.15s ease;
}

.btn-primary-blue:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Table Styles Standard */
.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 38px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
}

.erp-table td {
  height: 52px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.table-row-hover:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: pointer;
}

.th-check, .td-check {
  width: 40px;
  text-align: center;
}

.table-checkbox {
  width: 16px;
  height: 16px;
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
  cursor: pointer;
}

.template-name-cell {
  display: flex;
  flex-direction: column;
}

.table-name-primary {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
  font-size: var(--qmt-font-size-sm, 13px);
}

.table-code-subtext {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
}

.cell-plain-text {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

.btn-action-dots {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  border-radius: 6px;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

/* Pagination Bar (Figma 7454:138158) */
.figma-pagination-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.pagination-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.per-page-wrapper {
  display: flex;
  align-items: center;
  gap: 6px;
}

.per-page-select {
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  outline: none;
}

.pagination-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.btn-pag-nav {
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  cursor: pointer;
}

.btn-pag-nav:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-pag-num {
  width: 30px;
  height: 30px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-pag-num.active {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-weight: 600;
}

.pag-ellipsis {
  padding: 0 4px;
}

/* ═══════════════════════════════════════════════════════════════════════════ */
/* BOTTOM DRAWER STYLES (Figma 7454:138406 & 7454:138747)                     */
/* ═══════════════════════════════════════════════════════════════════════════ */
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(4px);
  z-index: 1050;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  animation: fadeIn 0.2s ease-out;
}

.bottom-drawer-container {
  width: 100%;
  height: 88vh;
  max-height: 92vh;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
  box-shadow: 0 -20px 40px rgba(0, 0, 0, 0.2);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.drawer-drag-pill {
  width: 44px;
  height: 4px;
  background-color: var(--alias-color-border-primary, #d4d4d4);
  border-radius: 9999px;
  margin: 8px auto 0 auto;
}

.drawer-header {
  padding: 14px 28px 16px 28px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.drawer-header-left {
  display: flex;
  flex-direction: column;
}

.drawer-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.drawer-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 2px 0 0 0;
}

.drawer-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn-close-header {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-close-header:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

/* Split Body */
.drawer-split-body {
  flex: 1;
  display: flex;
  overflow: hidden;
  height: calc(100% - 130px);
}

.drawer-split-body.mode-split .drawer-form-pane {
  width: 48%;
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.drawer-split-body.mode-split .drawer-preview-pane {
  width: 52%;
}

.drawer-split-body.mode-editor .drawer-form-pane {
  width: 100%;
  max-width: 900px;
  margin: 0 auto;
}

.drawer-split-body.mode-editor .drawer-preview-pane {
  display: none;
}

.drawer-split-body.mode-preview .drawer-form-pane {
  display: none;
}

.drawer-split-body.mode-preview .drawer-preview-pane {
  width: 100%;
}

/* Form Pane */
.drawer-form-pane {
  overflow-y: auto;
  padding: 24px 28px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.pane-scroll-inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 680px;
}

.figma-form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-field-wrapper {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.figma-field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.figma-textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  font-family: inherit;
  resize: vertical;
}

.figma-textarea:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

/* Fetch Information Card (Figma 7454:138747) */
.fetch-info-card {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 14px 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fetch-info-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.fetch-info-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.fetch-info-count-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background-color: var(--alias-color-background-info-subtle, #dff2fe);
  color: var(--alias-color-text-info, #0069a8);
  padding: 2px 8px;
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
}

.fetch-info-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
  line-height: 1.5;
}

.fetch-category-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}

.category-pill-btn {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 9999px;
  padding: 4px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}

.category-pill-btn.active {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
}

.fetch-tokens-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding-top: 8px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.token-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  user-select: none;
}

.token-checkbox {
  width: 15px;
  height: 15px;
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
}

/* Accordion Card */
.figma-accordion-card {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.accordion-header {
  padding: 14px 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  transition: background-color 0.15s ease;
}

.accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.accordion-chevron {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.accordion-body {
  padding: 16px 18px 20px 18px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

/* Right Preview Pane (Figma 7454:138747) */
.drawer-preview-pane {
  overflow-y: auto;
  padding: 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.preview-scroll-viewport {
  width: 100%;
  max-width: 680px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.live-test-context-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: var(--alias-color-background-info-subtle, #dff2fe);
  color: var(--alias-color-text-info, #0069a8);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 9999px;
  align-self: flex-start;
}

.blue-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--alias-color-background-info-strong, #0084d1);
}

.figma-document-sheet {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 36px 40px;
  min-height: 520px;
  display: flex;
  flex-direction: column;
  position: relative;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.modal-sheet {
  border: none;
  box-shadow: none;
  padding: 24px;
}

.doc-header-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
}

.doc-brand-block {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-company-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.brand-company-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 2px 0 0 0;
}

.doc-meta-block {
  text-align: right;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.5;
}

.meta-line {
  margin: 0;
}

/* Fact Sheet Table */
.figma-fact-sheet-card {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 24px;
}

.figma-fact-table {
  width: 100%;
  border-collapse: collapse;
}

.figma-fact-table th {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  padding: 10px 14px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.figma-fact-table td {
  padding: 12px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.fact-bold-val {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.figma-letter-body-block {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.7;
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 24px;
}

.body-lead-text {
  margin: 0;
}

.page-counter-pill {
  position: absolute;
  bottom: 20px;
  right: 24px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 9999px;
  padding: 4px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Drawer Footer */
.drawer-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.btn-footer-close {
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-footer-close:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.btn-footer-save {
  height: 36px;
  padding: 0 24px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-footer-save:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Inspection Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
}

.document-modal-content {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  width: 780px;
  max-width: 95vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
  overflow: hidden;
}

.doc-modal-header {
  padding: 16px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.doc-header-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.doc-code-pill {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
  padding: 2px 8px;
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
}

.doc-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.btn-close-header {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-close-header:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.document-paper-container {
  padding: 24px;
  overflow-y: auto;
  flex: 1;
}

/* Animations */
@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
