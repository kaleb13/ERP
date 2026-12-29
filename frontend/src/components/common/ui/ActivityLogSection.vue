<!--
  Activity Log (Figma 10679:31692), as used on every detail page: always open, directly on the page
  background with no card around it. Never collapsed and never hidden when empty.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, Copy, Filter, MoreVertical } from 'lucide-vue-next';
import BaseButton from './BaseButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../overlays/BaseDropdownMenu.vue';
import { formatDisplayDate } from '../../../utils/dateFormat';
import { useToast } from '../../../composables/useToast';

export interface ActivityLogEntry {
  id: number | string;
  actor: string;
  action: string;
  changed_at: string;
  category?: string;
}

const props = defineProps<{
  entries: ActivityLogEntry[];
}>();

const { toast } = useToast();

const filterOptions = [
  { value: 'all', label: 'All Changes' },
  { value: 'edit', label: 'Field Updates' },
  { value: 'line', label: 'Line Changes' },
  { value: 'status', label: 'Status Transitions' }
];

const activeFilter = ref('all');

const filterMenuItems = computed<DropdownMenuItem[]>(() =>
  filterOptions.map((option) => ({
    key: option.value,
    label: option.label,
    icon: activeFilter.value === option.value ? Check : undefined,
    onClick: () => {
      activeFilter.value = option.value;
    }
  }))
);

const filteredEntries = computed(() =>
  activeFilter.value === 'all' ? props.entries : props.entries.filter((entry) => entry.category === activeFilter.value)
);

const moreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-log',
    label: 'Copy Activity Log',
    icon: Copy,
    onClick: () => {
      const summary = filteredEntries.value
        .map((entry) => `${entry.actor} ${entry.action} — ${formatDisplayDate(entry.changed_at)}`)
        .join('\n');
      navigator.clipboard?.writeText(summary).catch(() => {});
      toast.info('Activity log copied to clipboard.');
    }
  }
]);
</script>

<template>
  <section class="activity-section">
    <div class="activity-header">
      <h2 class="activity-title">Activity Log</h2>
      <div class="activity-actions">
        <BaseDropdownMenu :items="filterMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <BaseButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="Filter activity log"
              @click="toggle"
            >
              <Filter :size="16" />
            </BaseButton>
          </template>
        </BaseDropdownMenu>
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <BaseButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="Activity log options"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </BaseButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <div v-if="filteredEntries.length === 0" class="activity-empty">
      {{ entries.length === 0 ? 'No activity yet.' : 'No activity entries match the selected filter.' }}
    </div>
    <div v-else class="activity-timeline">
      <div
        v-for="(entry, idx) in filteredEntries"
        :key="entry.id"
        class="activity-row"
      >
        <div class="activity-track">
          <span
            class="activity-dot"
            :class="{ 'activity-dot--current': idx === 0 }"
          ></span>
          <span
            v-if="idx < filteredEntries.length - 1"
            class="activity-connector"
          ></span>
        </div>
        <p class="activity-text">
          {{ entry.actor }} {{ entry.action }} — {{ formatDisplayDate(entry.changed_at) }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
  background: transparent;
  font-family: var(--qmt-font-family-sans);
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.activity-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 10px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin-top: 8px;
  margin-bottom: 8px;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding: 2px 0 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-row:last-child .activity-text {
  padding-bottom: 0;
}
</style>
