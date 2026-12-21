<script setup lang="ts">
import { onMounted } from 'vue';
import HaletaLoader from './HaletaLoader.vue';
import { useAppLoader } from '../../../composables/useAppLoader';

const { isAppLoading, loadingLabel, hideLoader } = useAppLoader();

onMounted(() => {
  hideLoader(680);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="haleta-overlay-fade">
      <div v-if="isAppLoading" class="haleta-app-loader-overlay" aria-live="polite">
        <HaletaLoader size="md" :label="loadingLabel" />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.haleta-app-loader-overlay {
  position: fixed;
  inset: 0;
  z-index: 210000;
  background-color: var(--alias-color-background-primary, #fafafa);
  display: flex;
  align-items: center;
  justify-content: center;
}

.haleta-overlay-fade-enter-active,
.haleta-overlay-fade-leave-active {
  transition: opacity 220ms ease;
}

.haleta-overlay-fade-enter-from,
.haleta-overlay-fade-leave-to {
  opacity: 0;
}

.haleta-overlay-fade-leave-active {
  pointer-events: none;
}
</style>
