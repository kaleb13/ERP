<!--
  Authoritative QMT AppBreadcrumb Component (Figma 6095:94972 & 5577:151)
  =======================================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Mandatory on EVERY page, view, and form across Haleta ERP.
  - Sits directly on the transparent canvas background (ZERO white card wrapper, ZERO border).
  - Directory listing pages: `[{ label: 'Exact Page Name' }]` (only exact page name, never module prefix).
  - Detail/create pages: `[{ label: 'Parent Page', onClick: ... }, { label: 'New / Item Name' }]`.
  - Supports optional `#badge` slot directly adjacent to active item for `<SaveStateBadge />`.

  STRICT INVARIANTS:
  - Zero Card Background: Breadcrumb and top bar MUST NEVER be wrapped in a white card container.
  - Zero Back Buttons: Breadcrumbs are the SOLE navigation mechanism to traverse up the hierarchy.
    Never place a back button (`btn-back`, `← Back to...`) anywhere in the application.
-->
<script setup lang="ts">
import type { Component } from 'vue';
import { Monitor, ChevronRight } from 'lucide-vue-next';

export interface BreadcrumbItem {
  label: string;
  to?: string | object;
  icon?: Component;
  onClick?: () => void;
}

withDefaults(
  defineProps<{
    /** List of breadcrumb trail items. The last item is treated as the current page. */
    items?: BreadcrumbItem[];
    /** Route target for the root icon link. Defaults to ERP portal Home ('/'). */
    homeTo?: string;
    /** Tooltip for the root icon link. */
    homeTitle?: string;
    /** Optional custom icon for the root link (defaults to Monitor per QMT Node 6095:94974). */
    homeIcon?: Component;
    /** Suppress bottom margin (useful when placed inside action bars / top headers). */
    noMargin?: boolean;
  }>(),
  {
    items: () => [],
    homeTo: '/',
    homeTitle: 'Home',
    homeIcon: undefined,
    noMargin: false
  }
);
</script>

<template>
  <nav aria-label="Breadcrumb" class="breadcrumb-nav" :class="{ 'no-margin': noMargin }">
    <!-- Root ERP System Icon Link (Monitor per QMT Node 6095:94974) -->
    <router-link :to="homeTo" class="breadcrumb-root-link" :title="homeTitle">
      <component :is="homeIcon || Monitor" :size="16" />
    </router-link>

    <!-- Intermediate & Final Crumb Items -->
    <template v-for="(item, index) in items" :key="index">
      <ChevronRight :size="16" class="breadcrumb-divider" />

      <!-- Clickable router-link for non-last items with a 'to' target -->
      <router-link
        v-if="item.to && index < items.length - 1"
        :to="item.to"
        class="breadcrumb-link"
        @click="item.onClick ? item.onClick() : undefined"
      >
        <component :is="item.icon" v-if="item.icon" :size="16" class="breadcrumb-item-icon" />
        <span>{{ item.label }}</span>
      </router-link>

      <!-- Clickable button for non-last items with an 'onClick' handler (in-page detail/inspect views) -->
      <button
        v-else-if="item.onClick && index < items.length - 1"
        type="button"
        class="breadcrumb-link breadcrumb-btn"
        @click="item.onClick()"
      >
        <component :is="item.icon" v-if="item.icon" :size="16" class="breadcrumb-item-icon" />
        <span>{{ item.label }}</span>
      </button>

      <!-- Non-clickable intermediate crumb (falls back to Tertiary, never active Secondary) -->
      <span v-else-if="index < items.length - 1" class="breadcrumb-inactive">
        <component :is="item.icon" v-if="item.icon" :size="16" class="breadcrumb-item-icon" />
        <span>{{ item.label }}</span>
      </span>

      <!-- Active / Current Page for the last item -->
      <span v-else class="breadcrumb-current" aria-current="page">
        <component :is="item.icon" v-if="item.icon" :size="16" class="breadcrumb-item-icon" />
        <span>{{ item.label }}</span>
      </span>
    </template>

    <!-- Inline slot immediately following current page title (e.g. SaveStateBadge) -->
    <slot name="badge" />
    <slot />

    <!-- Optional Right-aligned Breadcrumb Extra Slot -->
    <div v-if="$slots.extra" class="breadcrumb-extra">
      <slot name="extra" />
    </div>
  </nav>
</template>

<style scoped>
.breadcrumb-nav {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  margin-top: 0;
  margin-bottom: 0;
  user-select: none;
  font-family: inherit;
}

.breadcrumb-nav.no-margin {
  margin-bottom: 0 !important;
}

.breadcrumb-nav :deep(.save-state-badge) {
  margin-left: 2px;
  align-self: center;
}

.breadcrumb-root-link {
  color: var(--alias-color-icon-tertiary, #737373);
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  border-radius: var(--alias-radius-md, 6px);
  transition: all 0.15s ease;
}

.breadcrumb-root-link:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.breadcrumb-divider {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
}

.breadcrumb-link {
  color: var(--alias-color-text-tertiary, #737373);
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  border-radius: var(--alias-radius-sm, 4px);
  font-weight: 400;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  transition: all 0.15s ease;
}

.breadcrumb-link:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.breadcrumb-btn {
  background: transparent;
  border: none;
  font-family: inherit;
  cursor: pointer;
  margin: 0;
}

.breadcrumb-inactive {
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 400;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
}

.breadcrumb-current {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.breadcrumb-item-icon {
  color: currentColor;
  flex-shrink: 0;
}

.breadcrumb-extra {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

@media (max-width: 768px) {
  .breadcrumb-nav {
    flex-wrap: wrap;
    row-gap: 4px;
    column-gap: 3px;
    max-width: 100%;
    font-size: 11px;
    line-height: 15px;
  }

  .breadcrumb-nav :deep(svg) {
    width: 13px;
    height: 13px;
  }

  .breadcrumb-root-link {
    padding: 1px;
  }

  .breadcrumb-link,
  .breadcrumb-current,
  .breadcrumb-inactive {
    font-size: 11px;
    line-height: 15px;
    gap: 3px;
    padding: 1px 2px;
    max-width: 100%;
    min-width: 0;
  }

  .breadcrumb-link > span,
  .breadcrumb-current > span,
  .breadcrumb-inactive > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .breadcrumb-extra {
    width: 100%;
    margin-left: 0;
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: 6px;
  }
}
</style>
