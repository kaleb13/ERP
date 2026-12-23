<script setup lang="ts">
import { onErrorCaptured, ref, watch } from 'vue';
import { AlertTriangle, RotateCw } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';

const props = defineProps<{
  resetKey: string;
}>();

const capturedError = ref<string | null>(null);
const retryCount = ref(0);

watch(
  () => props.resetKey,
  () => {
    capturedError.value = null;
  }
);

onErrorCaptured((err, _instance, info) => {
  console.error('[RouteErrorBoundary]', info, err);
  capturedError.value =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unexpected rendering error.';
  // Returning false stops propagation so RouterView & DashboardLayout stay intact and navigation never freezes.
  return false;
});

const handleRetry = () => {
  capturedError.value = null;
  retryCount.value += 1;
};
</script>

<template>
  <div v-if="capturedError" class="route-error-boundary">
    <div class="route-error-card" role="alert">
      <div class="route-error-icon">
        <AlertTriangle :size="20" />
      </div>
      <div class="route-error-copy">
        <h3 class="route-error-title">This view encountered a display error</h3>
        <p class="route-error-desc">
          Navigation remains active — you can switch to another section or reload this view.
        </p>
        <p class="route-error-detail">{{ capturedError }}</p>
      </div>
      <div class="route-error-actions">
        <BaseButton variant="secondary-gray" size="md" @click="handleRetry">
          <template #icon-left>
            <RotateCw :size="14" />
          </template>
          Reload View
        </BaseButton>
      </div>
    </div>
  </div>
  <template v-else>
    <slot :key="retryCount" />
  </template>
</template>

<style scoped>
.route-error-boundary {
  width: 100%;
  padding: 24px 0;
}

.route-error-card {
  max-width: 640px;
  margin: 0 auto;
  padding: 20px 24px;
  border-radius: 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.route-error-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-icon-error, #e7000b);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.route-error-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.route-error-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 15px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.route-error-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.route-error-detail {
  margin: 4px 0 0;
  padding: 8px 10px;
  border-radius: 8px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11.5px);
  color: var(--alias-color-text-tertiary, #737373);
  word-break: break-word;
}

.route-error-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
