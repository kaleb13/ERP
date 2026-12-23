<script setup lang="ts">
import { useRouter } from 'vue-router';
import BaseDrawer from '../overlays/BaseDrawer.vue';
import HelpCenterContent from './HelpCenterContent.vue';
import { useHelpCenter } from '../../../composables/useHelpCenter';

const router = useRouter();
const {
  isHelpDrawerOpen,
  helpContextTitle,
  helpContextPath,
  helpContextModule,
  helpContextIcon,
  closeHelpDrawer
} = useHelpCenter();

const handleOpenFullHelp = () => {
  const fromPath = helpContextPath.value;
  closeHelpDrawer();
  router.push(fromPath && fromPath !== '/help' ? { path: '/help', query: { from: fromPath } } : '/help');
};
</script>

<template>
  <BaseDrawer
    v-model:show="isHelpDrawerOpen"
    position="bottom"
    height="86vh"
    max-height="90vh"
    :title="`Help · ${helpContextTitle}`"
    :subtitle="`${helpContextModule} · Contextual guide, quick tips, and shortcuts`"
    :show-full-form="true"
    full-form-label="Open Help Center"
    @open-full-form="handleOpenFullHelp"
  >
    <HelpCenterContent
      :page-title="helpContextTitle"
      :module-name="helpContextModule"
      :page-path="helpContextPath"
      :page-icon="helpContextIcon"
      :compact="true"
      @open-full-help="handleOpenFullHelp"
    />
  </BaseDrawer>
</template>
