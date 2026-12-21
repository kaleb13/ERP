<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  PanelLeft,
  Building2,
  UserCheck,
  FileSpreadsheet,
  FileText,
  Truck,
  RotateCcw,
  Bell,
  ArrowLeftRight
} from 'lucide-vue-next';
import BaseBadge from '../components/common/ui/BaseBadge.vue';
import FormSelect from '../components/common/forms/FormSelect.vue';
import {
  portalUserProfile,
  activePortalSupplierId,
  activePortalSupplier,
  linkedPortalSuppliers,
  getUnreadCountForSupplier
} from '../views/procurement/supplierPortalData';

const route = useRoute();
const router = useRouter();
const isCollapsed = ref(false);

const accountOptions = computed(() =>
  linkedPortalSuppliers.value.map((s) => ({
    value: s.id,
    label: `${s.legal_name} (${s.code})`
  }))
);

const activeUnreadCount = computed(() =>
  activePortalSupplier.value ? getUnreadCountForSupplier(activePortalSupplier.value.id) : 0
);

const navItems = computed(() => [
  {
    path: '/portal/accounts',
    label: 'My Accounts & Alerts',
    icon: Bell,
    badge: activeUnreadCount.value > 0 ? activeUnreadCount.value : undefined
  },
  {
    path: '/portal/profile',
    label: 'Profile & Certifications',
    icon: UserCheck
  },
  {
    path: '/portal/price-lists',
    label: 'Price Lists',
    icon: FileSpreadsheet
  },
  {
    path: '/portal/tenders',
    label: 'RFQs & Invitations',
    icon: FileText
  },
  {
    path: '/portal/delivery-notices',
    label: 'Delivery Notices',
    icon: Truck
  },
  {
    path: '/portal/returns',
    label: 'Supplier Returns',
    icon: RotateCcw
  }
]);

const isActiveRoute = (path: string) =>
  route.path === path || (path === '/portal/tenders' && route.path.startsWith('/portal/tenders'));
</script>

<template>
  <div class="portal-shell">
    <!-- Left Sidebar (Matches Haleta ERP Sidebar Architecture) -->
    <aside class="portal-sidebar" :class="{ 'is-collapsed': isCollapsed }">
      <div class="sidebar-top">
        <div v-if="!isCollapsed" class="portal-brand">
          <div class="brand-mark">SP</div>
          <div class="brand-text">
            <span class="brand-title">Supplier Portal</span>
            <span class="brand-sub">Haleta ERP External</span>
          </div>
        </div>
        <button
          type="button"
          class="btn-collapse"
          :title="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
          @click="isCollapsed = !isCollapsed"
        >
          <PanelLeft :size="18" />
        </button>
      </div>

      <!-- Linked Supplier Account Switcher -->
      <div v-if="!isCollapsed" class="account-switcher-box">
        <span class="switcher-label">Active Supplier Account</span>
        <FormSelect
          v-model="activePortalSupplierId"
          :options="accountOptions"
          placeholder="Select Supplier Account"
        />
        <div v-if="activePortalSupplier" class="switcher-meta">
          <BaseBadge size="sm" color="success">
            {{ linkedPortalSuppliers.length }} Linked Accounts
          </BaseBadge>
          <span v-if="activeUnreadCount > 0" class="unread-pill">
            {{ activeUnreadCount }} unread
          </span>
        </div>
      </div>

      <!-- Portal Navigation -->
      <nav class="portal-nav">
        <button
          v-for="item in navItems"
          :key="item.path"
          type="button"
          class="portal-nav-item"
          :class="{ 'is-active': isActiveRoute(item.path) }"
          :title="isCollapsed ? item.label : undefined"
          @click="router.push(item.path)"
        >
          <component :is="item.icon" :size="18" class="nav-icon" />
          <span v-if="!isCollapsed" class="nav-label">{{ item.label }}</span>
          <BaseBadge
            v-if="!isCollapsed && item.badge"
            size="sm"
            color="warning"
            class="nav-badge"
          >
            {{ item.badge }}
          </BaseBadge>
        </button>
      </nav>

      <!-- Bottom User & Switch Back to Internal ERP -->
      <div class="sidebar-footer">
        <div v-if="!isCollapsed" class="portal-user-card">
          <Building2 :size="16" class="user-icon" />
          <div class="user-meta">
            <span class="user-name">{{ portalUserProfile.name }}</span>
            <span class="user-email">{{ portalUserProfile.email }}</span>
          </div>
        </div>
        <button
          type="button"
          class="btn-switch-erp"
          :title="isCollapsed ? 'Switch to Buyer ERP' : undefined"
          @click="router.push('/procurement/suppliers')"
        >
          <ArrowLeftRight :size="15" />
          <span v-if="!isCollapsed">Switch to Buyer ERP</span>
        </button>
      </div>
    </aside>

    <!-- Main Portal Content Area -->
    <main class="portal-main">
      <div class="portal-content">
        <slot />
      </div>
    </main>
  </div>
</template>

<style scoped>
.portal-shell {
  display: flex;
  height: 100vh;
  width: 100vw;
  background-color: var(--alias-color-background-primary, #fafafa);
  overflow: hidden;
}

.portal-sidebar {
  width: 268px;
  flex-shrink: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  padding: 16px 14px;
  gap: 16px;
  transition: width 0.2s ease;
}

.portal-sidebar.is-collapsed {
  width: 72px;
  align-items: center;
}

.sidebar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.portal-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-mark {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background-color: var(--alias-color-brand-primary, #0b529c);
  color: #ffffff;
  font-weight: 700;
  font-size: var(--qmt-font-size-sm, 14px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand-text {
  display: flex;
  flex-direction: column;
}

.brand-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.brand-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-collapse {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: transparent;
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-collapse:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.account-switcher-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.switcher-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
}

.switcher-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.unread-pill {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-warning, #e17100);
}

.portal-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  width: 100%;
}

.portal-nav-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.portal-sidebar.is-collapsed .portal-nav-item {
  justify-content: center;
  padding: 10px;
}

.portal-nav-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.portal-nav-item.is-active {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.nav-icon {
  flex-shrink: 0;
}

.nav-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-footer {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  width: 100%;
}

.portal-user-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
}

.user-icon {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.user-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.user-name {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.user-email {
  font-size: var(--qmt-font-size-xs, 12px);
  color: var(--alias-color-text-tertiary, #737373);
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn-switch-erp {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  cursor: pointer;
}

.btn-switch-erp:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.portal-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 24px 32px 48px;
}

.portal-content {
  max-width: 1280px;
  margin: 0 auto;
}
</style>
