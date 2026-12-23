<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { HelpCircle } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import HelpCenterContent from '../../components/common/help/HelpCenterContent.vue';
import { resolveHelpContext } from '../../composables/useHelpCenter';

const route = useRoute();

const context = computed(() => {
  const fromQuery = typeof route.query.from === 'string' ? route.query.from : '';
  if (fromQuery) {
    return resolveHelpContext(fromQuery);
  }
  return {
    title: 'Help Center',
    module: 'Haleta ERP',
    path: '/help',
    icon: HelpCircle
  };
});
</script>

<template>
  <div class="help-page">
    <AppBreadcrumb :items="[{ label: 'Help Center' }]" />
    <HelpCenterContent
      :page-title="context.title"
      :module-name="context.module"
      :page-path="context.path"
      :page-icon="context.icon"
      :compact="false"
    />
  </div>
</template>

<style scoped>
.help-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}
</style>
