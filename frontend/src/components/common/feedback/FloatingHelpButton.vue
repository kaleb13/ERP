<!--
  Floating Help & Guided Tour Launcher (Bottom-Right Fixed Pill)
  ==============================================================
  Opens the contextual HelpBottomDrawer right over the active page,
  automatically picking up the page's title, module, and sidebar icon.
-->
<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { MessageCircleQuestion } from 'lucide-vue-next';
import { useHelpCenter } from '../../../composables/useHelpCenter';

const route = useRoute();
const { openHelpDrawer } = useHelpCenter();

const hasUnreadHelpTip = ref(true);

const handleOpenHelp = () => {
  hasUnreadHelpTip.value = false;
  openHelpDrawer({ path: route.path });
};
</script>

<template>
  <div class="floating-help-anchor">
    <button
      type="button"
      class="floating-help-btn"
      title="Help & Guided Tour"
      aria-label="Open Help and Guided Tour"
      @click="handleOpenHelp"
    >
      <MessageCircleQuestion :size="18" :stroke-width="1.75" />
      <span v-if="hasUnreadHelpTip" class="floating-help-dot" aria-hidden="true" />
    </button>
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

.floating-help-btn:hover {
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
  background-color: var(--alias-color-icon-brand, #0b529c);
  box-shadow: 0 0 0 2px var(--alias-color-background-surface-elevated, #ffffff);
}
</style>
