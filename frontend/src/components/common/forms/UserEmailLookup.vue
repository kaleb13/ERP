<!--
  Email-First Core User Lookup & Inline Create Trigger
  Schema alignment: Common Module User / UserDetail -> Procurement SupplierUser.portal_user_id
  - Built directly on the authoritative QMT <FormSelect> dropdown (identical search, scrolling,
    teleporting, keyboard navigation, and selection behaviors used across DynamicSubTable cells).
  - Option layout: avatar on the left (BaseAvatar), email on top, full name + phone description below.
  - User ID is hidden from the visible row and revealed strictly on hover (`tooltip` -> native title).
  - Supports "+ Create new user for <email>" via FormSelect's `#popover-footer` slot.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { Link2, Plus, UserCheck } from 'lucide-vue-next';
import FormSelect, { type SelectOption } from './FormSelect.vue';
import {
  coreUsersStore,
  formatCoreUserCode,
  normalizeEmail,
  type CoreUserRecord
} from '../../../utils/coreUsersData';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  modelValue: string;
  selectedUserId?: number | null;
  excludeUserIds?: number[];
  label?: string;
  required?: boolean;
  optional?: boolean;
  optionalText?: string;
  requiredIndicator?: 'default' | 'asterisk' | 'optional';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  readonly?: boolean;
  error?: string;
  hint?: string;
  variant?: 'default' | 'cell';
  maxSuggestions?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  selectedUserId: null,
  excludeUserIds: () => [],
  label: '',
  required: false,
  optional: false,
  optionalText: '(Optional)',
  requiredIndicator: undefined,
  size: 'md',
  disabled: false,
  readonly: false,
  error: '',
  hint: '',
  variant: 'default',
  maxSuggestions: 0
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'select', user: CoreUserRecord): void;
  (e: 'clear'): void;
  (e: 'create-new', email: string): void;
}>();

const availableUsers = computed<CoreUserRecord[]>(() => {
  const excluded = new Set(props.excludeUserIds);
  const active = coreUsersStore.value.filter(
    (u) => u.state === 'active' && !excluded.has(u.id)
  );
  if (props.maxSuggestions && props.maxSuggestions > 0) {
    return active.slice(0, props.maxSuggestions);
  }
  return active;
});

const userOptions = computed<SelectOption[]>(() =>
  availableUsers.value.map((user) => ({
    value: user.id,
    label: user.email,
    description: `${user.full_name} · ${user.phone}`,
    avatar: user.avatar,
    avatarName: user.full_name,
    tooltip: `User ID: ${formatCoreUserCode(user.id)}`
  }))
);

const selectModelValue = computed(() => {
  if (props.selectedUserId) return props.selectedUserId;
  return props.modelValue || '';
});

const isTypedEmailValid = computed(() => EMAIL_PATTERN.test((props.modelValue || '').trim()));

const statusSubtext = computed(() => {
  if (props.variant !== 'cell') return '';
  if (props.selectedUserId) {
    return `Linked · ${formatCoreUserCode(props.selectedUserId)}`;
  }
  if ((props.modelValue || '').trim() && isTypedEmailValid.value) {
    return 'New user — will create account';
  }
  return '';
});

const canCreateForQuery = (query: string): boolean => {
  const trimmed = (query || '').trim();
  if (!trimmed) return false;
  const qNorm = normalizeEmail(trimmed);
  return !availableUsers.value.some((u) => normalizeEmail(u.email) === qNorm);
};

const handleSelectionChange = (val: string | number | boolean | null | Array<any>) => {
  if (val === '' || val === null || val === undefined) {
    emit('clear');
    emit('update:modelValue', '');
    return;
  }
  const matched = availableUsers.value.find((u) => String(u.id) === String(val));
  if (matched) {
    emit('update:modelValue', matched.email);
    emit('select', matched);
  }
};

const handleCreateNew = (query: string, close: () => void) => {
  const trimmed = (query || '').trim();
  if (!trimmed) return;
  emit('clear');
  emit('update:modelValue', trimmed);
  emit('create-new', trimmed);
  close();
};
</script>

<template>
  <div class="user-email-lookup" :class="`is-variant-${variant}`">
    <FormSelect
      :model-value="selectModelValue"
      :options="userOptions"
      :label="variant === 'default' ? label : ''"
      :required="required"
      :optional="optional"
      :optional-text="optionalText"
      :required-indicator="requiredIndicator"
      :size="size"
      :disabled="disabled"
      :readonly="readonly"
      :error="variant === 'default' ? error : ''"
      :hint="variant === 'default' ? hint : ''"
      :variant="variant"
      :searchable="true"
      :clearable="Boolean(selectedUserId || modelValue)"
      :teleport="true"
      placeholder="Select Email"
      search-placeholder="Search email, name, or phone..."
      empty-text="No matching users found"
      @update:model-value="handleSelectionChange"
    >
      <template #popover-footer="{ searchQuery, close }">
        <button
          v-if="canCreateForQuery(searchQuery)"
          type="button"
          class="lookup-create-btn"
          @click="handleCreateNew(searchQuery, close)"
        >
          <Plus :size="14" class="lookup-create-icon" />
          <span class="lookup-create-text">
            Create new user for <strong>{{ searchQuery.trim() }}</strong>
          </span>
        </button>
      </template>
    </FormSelect>

    <span v-if="variant === 'cell' && error" class="lookup-cell-feedback is-error">
      {{ error }}
    </span>
    <span
      v-else-if="variant === 'cell' && statusSubtext"
      class="lookup-cell-feedback"
      :class="{ 'is-linked-text': Boolean(selectedUserId) }"
    >
      <UserCheck v-if="selectedUserId" :size="11" class="lookup-mini-icon" />
      <Link2 v-else :size="11" class="lookup-mini-icon" />
      <span>{{ statusSubtext }}</span>
    </span>
  </div>
</template>

<style scoped>
.user-email-lookup {
  display: flex;
  flex-direction: column;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
}

.is-variant-cell {
  min-height: 42px;
  justify-content: center;
}

.lookup-create-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--qmt-input-option-radius, 6px);
  background: transparent;
  color: var(--alias-color-text-brand, #0b529c);
  font-family: inherit;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.lookup-create-btn:hover {
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
}

.lookup-create-icon {
  flex-shrink: 0;
}

.lookup-create-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lookup-cell-feedback {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 12px 4px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 1.3;
  color: var(--alias-color-text-tertiary, #737373);
}

.lookup-cell-feedback.is-linked-text {
  color: var(--alias-color-text-success, #007a55);
}

.lookup-cell-feedback.is-error {
  color: var(--qmt-input-hint-error, #c10007);
}

.lookup-mini-icon {
  flex-shrink: 0;
}
</style>
