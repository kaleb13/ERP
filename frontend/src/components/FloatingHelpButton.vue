<!--
  Floating Help & Guided Tour Launcher (Bottom-Right Fixed Pill)
  ==============================================================
  Replaces the removed topbar Help icon. Displays on a clean elevated pill
  background in the bottom-right corner and opens the QMT Help & Onboarding
  dropdown menu upward.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Compass, HelpCircle, Keyboard, MessageCircleQuestion } from 'lucide-vue-next';
import BaseDropdownMenu, { type DropdownMenuItem } from './BaseDropdownMenu.vue';
import { useGuidedTour } from '../composables/useGuidedTour';
import { useToast } from '../composables/useToast';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { startTourForRoute, startTour } = useGuidedTour();

const hasUnreadHelpTip = ref(true);

const triggerQuickSearch = () => {
  window.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      metaKey: true,
      bubbles: true
    })
  );
};

const helpMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-help', sectionLabel: 'Help & Onboarding' },
  {
    key: 'tour',
    label: 'Guided Tour',
    icon: Compass,
    onClick: () => {
      hasUnreadHelpTip.value = false;
      const started = startTourForRoute(route.path);
      if (!started) {
        router.push('/inventory/stock-summary').then(() => {
          window.setTimeout(() => {
            startTour('haleta-modules-rail-update-v1', 0);
          }, 200);
        });
      }
    }
  },
  {
    key: 'shortcuts',
    label: 'Quick Search (⌘K)',
    icon: Keyboard,
    onClick: () => {
      hasUnreadHelpTip.value = false;
      triggerQuickSearch();
    }
  },
  {
    key: 'center',
    label: 'Help Center',
    icon: HelpCircle,
    onClick: () => {
      hasUnreadHelpTip.value = false;
      toast.info('Haleta ERP Help Center — press ⌘K / Ctrl+K anytime to search pages and run quick calculations.');
    }
  }
]);
</script>

<template>
  <div class="floating-help-anchor">
    <BaseDropdownMenu :items="helpMenuItems" align="right" min-width="204px">
      <template #trigger="{ toggle, isOpen }">
        <button
          type="button"
          class="floating-help-btn"
          :class="{ 'is-active': isOpen }"
          title="Help & Guided Tour"
          aria-label="Open Help and Guided Tour"
          :aria-expanded="isOpen"
          @click="hasUnreadHelpTip = false; toggle()"
        >
          <MessageCircleQuestion :size="18" :stroke-width="1.75" />
          <span v-if="hasUnreadHelpTip" class="floating-help-dot" aria-hidden="true" />
        </button>
      </template>
    </BaseDropdownMenu>
  </div>
</template>

<style scoped>
.floating-help-anchor {
  position: fixed;
  right: 22px;
  bottom: 22px;
  z-index: 950;
}

.floating-help-btn {
  position: relative;
  width: 42px;
  height: 42px;
  border-radius: var(--alias-radius-full, 9999px);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-icon-secondary, #404040);
  box-shadow:
    0 4px 12px -2px rgba(10, 13, 18, 0.1),
    0 2px 4px -1px rgba(10, 13, 18, 0.06);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
}

.floating-help-btn:hover,
.floating-help-btn.is-active {
  background-color: var(--alias-color-background-brand-blue-subtle-2, #f1f7fe);
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
  color: var(--alias-color-brand-blue-primary, #0b529c);
  box-shadow:
    0 8px 18px -4px rgba(11, 82, 156, 0.18),
    0 2px 6px -1px rgba(10, 13, 18, 0.08);
  transform: translateY(-1px);
}

.floating-help-dot {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background-color: var(--alias-color-brand-blue-primary, #0b529c);
  border: 1.5px solid var(--alias-color-background-surface-elevated, #ffffff);
  box-sizing: content-box;
}
</style>

