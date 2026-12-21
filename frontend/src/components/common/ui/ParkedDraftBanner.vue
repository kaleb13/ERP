<!--
  Parked Process Resume Card (Placed Automatically Above Directory Tables)
  ========================================================================
  Displays any parked draft(s) matching the active directory route.
  Clicking the card restores the exact form inputs and navigates back to where
  the user stopped; clicking the right-hand `×` icon discards the parked draft.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowRight, Bookmark, X } from 'lucide-vue-next';
import BaseBadge from './BaseBadge.vue';
import {
  getParkedDraftsForDirectory,
  removeParkedDraft,
  resumeParkedDraft,
  type ParkedDraftEntry
} from '../../../composables/useUnsavedFormGuard';

const route = useRoute();
const router = useRouter();

const drafts = computed(() => getParkedDraftsForDirectory(route.path));

const handleResume = (draft: ParkedDraftEntry) => {
  resumeParkedDraft(draft, router);
};

const handleRemove = (draft: ParkedDraftEntry) => {
  removeParkedDraft(draft.id);
};
</script>

<template>
  <div v-if="drafts.length > 0" class="parked-draft-stack">
    <div
      v-for="draft in drafts"
      :key="draft.id"
      class="parked-draft-card"
      role="button"
      tabindex="0"
      :title="`Continue editing ${draft.title}`"
      @click="handleResume(draft)"
      @keydown.enter.prevent="handleResume(draft)"
      @keydown.space.prevent="handleResume(draft)"
    >
      <div class="parked-draft-left">
        <div class="parked-draft-icon" aria-hidden="true">
          <Bookmark :size="15" />
        </div>
        <div class="parked-draft-info">
          <div class="parked-draft-headline">
            <span class="parked-draft-title">{{ draft.title }}</span>
            <BaseBadge color="primary" size="sm">Parked</BaseBadge>
          </div>
          <span class="parked-draft-meta">
            {{ draft.entityType }} · {{ draft.summary }} · Parked {{ draft.parkedAt }}
          </span>
        </div>
      </div>

      <div class="parked-draft-right">
        <span class="parked-draft-cta">
          <span>Continue</span>
          <ArrowRight :size="14" />
        </span>
        <button
          type="button"
          class="parked-draft-close"
          aria-label="Remove parked draft"
          title="Remove parked draft"
          @click.stop="handleRemove(draft)"
        >
          <X :size="15" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.parked-draft-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.parked-draft-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
  font-family: var(--qmt-font-family-sans);
}

.parked-draft-card:hover {
  border-color: var(--alias-color-border-brand, #93c5fd);
  box-shadow: 0 2px 6px rgba(11, 82, 156, 0.08);
}

.parked-draft-card:focus-visible {
  outline: none;
  border-color: var(--alias-color-brand-blue-primary, #0b529c);
  box-shadow: 0 0 0 3px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.parked-draft-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.parked-draft-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background-color: var(--alias-color-background-brand-blue-subtle-2, #f1f7fe);
  color: var(--alias-color-brand-blue-primary, #0b529c);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.parked-draft-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.parked-draft-headline {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.parked-draft-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.parked-draft-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.parked-draft-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.parked-draft-cta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-brand-blue-primary, #0b529c);
}

.parked-draft-close {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.parked-draft-close:hover {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-icon-error, #e7000b);
}
</style>
