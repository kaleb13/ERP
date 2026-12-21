<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router'
import DashboardLayout from './layouts/DashboardLayout.vue'
import SupplierPortalLayout from './layouts/SupplierPortalLayout.vue'
import BaseToaster from './components/common/feedback/BaseToaster.vue'
import DeleteConfirmModal from './components/common/overlays/DeleteConfirmModal.vue'
import UnsavedChangesModal from './components/common/overlays/UnsavedChangesModal.vue'
import StatusTransitionModal from './components/common/overlays/StatusTransitionModal.vue'
import FloatingHelpButton from './components/common/feedback/FloatingHelpButton.vue'
import AppLoadingOverlay from './components/common/feedback/AppLoadingOverlay.vue'
import RouteErrorBoundary from './components/common/feedback/RouteErrorBoundary.vue'
import { useTheme } from './composables/useTheme'
import { isFormRoutePath } from './composables/useUnsavedFormGuard'

const route = useRoute()
useTheme()
</script>

<template>
  <AppLoadingOverlay />
  <BaseToaster />
  <DeleteConfirmModal global />
  <UnsavedChangesModal />
  <StatusTransitionModal />
  <FloatingHelpButton v-if="!route.meta.portalLayout" />
  <SupplierPortalLayout v-if="route.meta.portalLayout">
    <RouterView v-slot="{ Component, route: viewRoute }">
      <RouteErrorBoundary :reset-key="viewRoute.fullPath">
        <component :is="Component" v-if="Component" :key="viewRoute.fullPath" />
      </RouteErrorBoundary>
    </RouterView>
  </SupplierPortalLayout>
  <div v-else-if="route.meta.noSidebar" class="fullscreen-page">
    <RouterView v-slot="{ Component, route: viewRoute }">
      <RouteErrorBoundary :reset-key="viewRoute.fullPath">
        <component :is="Component" v-if="Component" :key="viewRoute.fullPath" />
      </RouteErrorBoundary>
    </RouterView>
  </div>
  <DashboardLayout v-else>
    <RouterView v-slot="{ Component, route: viewRoute }">
      <RouteErrorBoundary :reset-key="viewRoute.fullPath">
        <component
          :is="Component"
          v-if="Component && isFormRoutePath(viewRoute.path)"
          :key="viewRoute.fullPath"
        />
        <KeepAlive v-else-if="Component" :max="30">
          <component :is="Component" :key="viewRoute.path" />
        </KeepAlive>
      </RouteErrorBoundary>
    </RouterView>
  </DashboardLayout>
</template>

<style>
/* Global reset and setup */
*,
*::before,
*::after {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html,
body {
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  overflow: hidden;
}

#app {
  height: 100%;
  width: 100%;
  overflow: hidden;
}

.fullscreen-page {
  height: 100%;
  width: 100%;
  overflow-y: auto;
}

body {
  font-family: var(--qmt-font-family-sans);
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
</style>
