<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onDeactivated, onUnmounted, ref, useSlots, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Download, Maximize2, Printer, X } from 'lucide-vue-next';
import AppButton from '../ui/AppButton.vue';
import BaseTooltip from '../ui/BaseTooltip.vue';
import { useToast } from '../../../composables/useToast';

export type DrawerPosition = 'right' | 'bottom';

const props = withDefaults(
  defineProps<{
    /** Controls drawer visibility (use v-model:show or :show) */
    show: boolean;
    /** Placement edge: full-height 'right' slide-over or full-width 'bottom' sheet */
    position?: DrawerPosition;
    /** Panel width when position="right" (e.g. '640px', '680px', '760px') */
    width?: string;
    /** Optional explicit height when position="bottom" (e.g. '92vh', '94vh') */
    height?: string;
    /** Panel max-height when position="bottom" (e.g. '88vh', '94vh') */
    maxHeight?: string;
    /** Optional heading text when not overriding #header-left */
    title?: string;
    /** Optional 1-line subtitle below the heading */
    subtitle?: string;
    /** Shows the secondary "Open Full Form" button immediately left of the close (X) button */
    showFullForm?: boolean;
    /** Label for the top-right full-form expansion button */
    fullFormLabel?: string;
    /** Shows the top-right Print icon button (defaults to true on right-side detail preview drawers, false on bottom creation drawers) */
    showPrint?: boolean;
    /** Accessible label / tooltip for the Print icon button */
    printLabel?: string;
    /** Shows the top-right Download icon button (defaults to true on right-side detail preview drawers, false on bottom creation drawers) */
    showDownload?: boolean;
    /** Accessible label / tooltip for the Download icon button */
    downloadLabel?: string;
    /** Accessible title / aria-label for the rectangular tertiary-gray close button */
    closeLabel?: string;
    /** Close when clicking the dimmed backdrop */
    closeOnBackdrop?: boolean;
    /** Close when pressing Escape */
    closeOnEsc?: boolean;
    /** Apply standard QMT internal padding to the scrollable body */
    bodyPadding?: boolean;
    /** Stacking z-index (keep below BaseToaster 200000) */
    zIndex?: number;
  }>(),
  {
    position: 'right',
    width: '680px',
    height: '',
    maxHeight: '90vh',
    title: '',
    subtitle: '',
    showFullForm: false,
    fullFormLabel: 'Open Full Form',
    showPrint: undefined,
    printLabel: 'Print',
    showDownload: undefined,
    downloadLabel: 'Download',
    closeLabel: 'Close',
    closeOnBackdrop: true,
    closeOnEsc: true,
    bodyPadding: true,
    zIndex: 12000
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'close'): void;
  (e: 'open-full-form'): void;
  (e: 'print'): void;
  (e: 'download'): void;
}>();

const slots = useSlots();
const instance = getCurrentInstance();
const { toast } = useToast();

const headRef = ref<HTMLElement | null>(null);
const bodyRef = ref<HTMLElement | null>(null);

const effectiveShowPrint = computed(() =>
  props.showPrint !== undefined ? props.showPrint : props.position === 'right'
);
const effectiveShowDownload = computed(() =>
  props.showDownload !== undefined ? props.showDownload : props.position === 'right'
);

const safeRoute = (() => {
  try {
    return getCurrentInstance() ? useRoute() : null;
  } catch {
    return null;
  }
})();

if (safeRoute) {
  watch(
    () => safeRoute.path,
    (nextPath, prevPath) => {
      if (nextPath !== prevPath && props.show) {
        handleClose();
      }
    }
  );
}

onDeactivated(() => {
  if (props.show) {
    handleClose();
  }
});

const hasFooter = computed(() => Boolean(slots.footer || slots['footer-left']));

const panelStyle = computed(() => {
  if (props.position === 'bottom') {
    return {
      ...(props.height ? { height: props.height } : {}),
      maxHeight: props.maxHeight
    };
  }
  return {
    '--qmt-drawer-width': props.width
  } as Record<string, string>;
});

const handleClose = () => {
  emit('update:show', false);
  emit('close');
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeCsvCell(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (/[",\r\n]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

async function withExpandedCollapsibles<T>(fn: () => T): Promise<T> {
  const bodyEl = bodyRef.value;
  if (!bodyEl) return fn();
  const closedHeaders = Array.from(
    bodyEl.querySelectorAll<HTMLButtonElement>('.qmt-collapsible__header[aria-expanded="false"]')
  );
  for (const btn of closedHeaders) btn.click();
  if (closedHeaders.length > 0) await nextTick();
  try {
    return fn();
  } finally {
    for (const btn of closedHeaders) btn.click();
  }
}

const handlePrint = async () => {
  if (instance?.vnode.props?.onPrint) {
    emit('print');
    return;
  }
  emit('print');
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const snapshot = await withExpandedCollapsibles(() => {
    const badgeEl = headRef.value?.querySelector('.qmt-drawer__title-row .qmt-badge');
    return {
      title: props.title || headRef.value?.querySelector('.qmt-drawer__title')?.textContent?.trim() || 'Detail Preview',
      subtitle: props.subtitle || headRef.value?.querySelector('.qmt-drawer__sub')?.textContent?.trim() || '',
      badge: badgeEl?.textContent?.trim() || '',
      bodyHtml: bodyRef.value?.innerHTML || ''
    };
  });

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(snapshot.title)}</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #404040; margin: 28px; font-size: 13px; line-height: 1.45; }
    .print-head { border-bottom: 1px solid #e5e5e5; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .print-title { margin: 0; font-size: 18px; font-weight: 600; color: #404040; }
    .print-sub { margin: 4px 0 0; font-size: 13px; color: #737373; }
    .print-badge { display: inline-block; padding: 2px 10px; border-radius: 999px; border: 1px solid #e5e5e5; background: #fafafa; font-size: 11px; font-weight: 600; color: #404040; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 18px; }
    th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #e5e5e5; font-variant-numeric: tabular-nums; }
    th { background: #fafafa; font-size: 11px; font-weight: 600; color: #404040; }
    h2, h3, h4, .qmt-collapsible__title, .section-heading { font-size: 14px; font-weight: 600; color: #404040; margin: 14px 0 8px; }
    button.qmt-collapsible__header { all: unset; display: block; font-size: 14px; font-weight: 600; color: #404040; margin: 16px 0 8px; }
    svg.qmt-collapsible__chevron, input[type="checkbox"] { display: none; }
    .kv-grid-3, .kv-grid-2 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; margin: 8px 0 16px; }
    .kv-item { display: flex; flex-direction: column; gap: 2px; }
    .kv-label { font-size: 11px; color: #737373; font-weight: 500; }
    .kv-value { font-size: 13px; color: #404040; font-weight: 500; }
  </style>
</head>
<body>
  <div class="print-head">
    <div>
      <h1 class="print-title">${escapeHtml(snapshot.title)}</h1>
      ${snapshot.subtitle ? `<p class="print-sub">${escapeHtml(snapshot.subtitle)}</p>` : ''}
    </div>
    ${snapshot.badge ? `<span class="print-badge">${escapeHtml(snapshot.badge)}</span>` : ''}
  </div>
  <div class="print-body">${snapshot.bodyHtml}</div>
</body>
</html>`);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  }, 60);
};

const handleDownload = async () => {
  if (instance?.vnode.props?.onDownload) {
    emit('download');
    return;
  }
  emit('download');
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const csvLines = await withExpandedCollapsibles(() => {
    const lines: string[] = [];
    const titleText =
      props.title || headRef.value?.querySelector('.qmt-drawer__title')?.textContent?.trim() || 'Detail Preview';
    const subText =
      props.subtitle || headRef.value?.querySelector('.qmt-drawer__sub')?.textContent?.trim() || '';
    const badgeText =
      headRef.value?.querySelector('.qmt-drawer__title-row .qmt-badge')?.textContent?.trim() || '';

    lines.push([escapeCsvCell('Record'), escapeCsvCell(titleText)].join(','));
    if (subText) lines.push([escapeCsvCell('Reference'), escapeCsvCell(subText)].join(','));
    if (badgeText) lines.push([escapeCsvCell('State / Status'), escapeCsvCell(badgeText)].join(','));

    const bodyEl = bodyRef.value;
    if (bodyEl) {
      const kvItems = Array.from(bodyEl.querySelectorAll('.kv-item'));
      if (kvItems.length > 0) {
        lines.push('');
        lines.push([escapeCsvCell('Field'), escapeCsvCell('Value')].join(','));
        for (const item of kvItems) {
          const label = item.querySelector('.kv-label')?.textContent?.trim() || '';
          const val =
            item.querySelector('.kv-value, .qmt-badge')?.textContent?.trim() ||
            item.textContent?.replace(label, '').trim() ||
            '';
          if (label) {
            lines.push([escapeCsvCell(label), escapeCsvCell(val)].join(','));
          }
        }
      }

      const tables = Array.from(bodyEl.querySelectorAll('table'));
      for (const tbl of tables) {
        lines.push('');
        const heading =
          tbl.closest('section, .drawer-card, .qmt-collapsible')?.querySelector('h2, h3, h4, .section-heading, .qmt-collapsible__title')?.textContent?.trim() || '';
        if (heading) lines.push(escapeCsvCell(heading));

        for (const tr of Array.from(tbl.querySelectorAll('tr'))) {
          const cells = Array.from(tr.querySelectorAll('th, td')).map((c) =>
            escapeCsvCell(c.textContent || '')
          );
          if (cells.length > 0) lines.push(cells.join(','));
        }
      }
    }
    return lines;
  });

  const slugBase = (props.subtitle || props.title || 'detail-preview')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'detail-preview';

  const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugBase}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success(`Downloaded ${slugBase}.csv`);
};

const handleBackdropClick = () => {
  if (props.closeOnBackdrop) {
    handleClose();
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.show && props.closeOnEsc) {
    handleClose();
  }
};

watch(
  () => props.show,
  (open) => {
    if (typeof window === 'undefined') return;
    if (open) {
      window.addEventListener('keydown', handleKeydown);
    } else {
      window.removeEventListener('keydown', handleKeydown);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition :name="position === 'bottom' ? 'qmt-drawer-bottom' : 'qmt-drawer-right'">
      <div
        v-if="show"
        class="qmt-drawer-backdrop"
        :class="`qmt-drawer-backdrop--${position}`"
        :style="{ zIndex }"
        @click.self="handleBackdropClick"
      >
        <aside
          class="qmt-drawer-panel"
          :class="`qmt-drawer-panel--${position}`"
          :style="panelStyle"
          role="dialog"
          aria-modal="true"
          :aria-label="title || closeLabel"
        >
          <!-- Header -->
          <header ref="headRef" class="qmt-drawer__head">
            <div class="qmt-drawer__head-left">
              <slot name="header-left">
                <div class="qmt-drawer__title-group">
                  <div class="qmt-drawer__title-row">
                    <h3 v-if="title" class="qmt-drawer__title">{{ title }}</h3>
                    <slot name="title" />
                    <slot name="badge" />
                  </div>
                  <p v-if="subtitle || $slots.subtitle" class="qmt-drawer__sub">
                    <slot name="subtitle">{{ subtitle }}</slot>
                  </p>
                </div>
              </slot>
            </div>

            <div class="qmt-drawer__head-actions">
              <slot name="header-actions" />
              <AppButton
                v-if="showFullForm"
                variant="secondary-gray"
                size="md"
                @click="emit('open-full-form')"
              >
                <template #icon-left><Maximize2 :size="14" /></template>
                {{ fullFormLabel }}
              </AppButton>
              <BaseTooltip v-if="effectiveShowPrint" :text="printLabel" placement="bottom">
                <AppButton
                  variant="tertiary-gray"
                  size="md"
                  :icon-only="true"
                  :aria-label="printLabel"
                  class="qmt-drawer__print-btn"
                  @click="handlePrint"
                >
                  <Printer :size="16" />
                </AppButton>
              </BaseTooltip>
              <BaseTooltip v-if="effectiveShowDownload" :text="downloadLabel" placement="bottom">
                <AppButton
                  variant="tertiary-gray"
                  size="md"
                  :icon-only="true"
                  :aria-label="downloadLabel"
                  class="qmt-drawer__download-btn"
                  @click="handleDownload"
                >
                  <Download :size="16" />
                </AppButton>
              </BaseTooltip>
              <BaseTooltip :text="closeLabel" placement="bottom">
                <AppButton
                  variant="tertiary-gray"
                  size="md"
                  :icon-only="true"
                  :aria-label="closeLabel"
                  class="qmt-drawer__close-btn"
                  @click="handleClose"
                >
                  <X :size="16" />
                </AppButton>
              </BaseTooltip>
            </div>
          </header>

          <!-- Scrollable Body -->
          <div
            ref="bodyRef"
            class="qmt-drawer__body"
            :class="{ 'qmt-drawer__body--padded': bodyPadding }"
          >
            <slot />
          </div>

          <!-- Optional Sticky Footer -->
          <footer v-if="hasFooter" class="qmt-drawer__footer">
            <div class="qmt-drawer__footer-left">
              <slot name="footer-left" />
            </div>
            <div class="qmt-drawer__footer-right">
              <slot name="footer" />
            </div>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.qmt-drawer-backdrop {
  position: fixed;
  inset: 0;
  background-color: var(--alias-color-background-overlay, rgba(0, 0, 0, 0.42));
  backdrop-filter: blur(2px);
  display: flex;
}

.qmt-drawer-backdrop--right {
  justify-content: flex-end;
  align-items: stretch;
}

.qmt-drawer-backdrop--bottom {
  justify-content: stretch;
  align-items: flex-end;
}

.qmt-drawer-panel {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.14);
}

/* Right Drawer: Full height + matching rounded left corners */
.qmt-drawer-panel--right {
  width: min(var(--qmt-drawer-width, 680px), 100vw);
  height: 100vh;
  max-height: 100vh;
  border-top-left-radius: var(--alias-radius-2xl, 16px);
  border-bottom-left-radius: var(--alias-radius-2xl, 16px);
  border-left: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* Bottom Drawer: Full screen width + rounded top corners */
.qmt-drawer-panel--bottom {
  width: 100%;
  max-width: none;
  border-top-left-radius: var(--alias-radius-2xl, 16px);
  border-top-right-radius: var(--alias-radius-2xl, 16px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  box-shadow: 0 -10px 36px rgba(0, 0, 0, 0.14);
}

.qmt-drawer__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  flex-shrink: 0;
}

.qmt-drawer__head-left {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  flex: 1;
}

.qmt-drawer__title-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.qmt-drawer__title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.qmt-drawer__title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 1.3;
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-drawer__sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.45;
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-drawer__head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.qmt-drawer__body {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.qmt-drawer__body--padded {
  padding: 20px 24px 28px;
}

.qmt-drawer__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  flex-shrink: 0;
}

.qmt-drawer__footer-left,
.qmt-drawer__footer-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Transitions */
.qmt-drawer-right-enter-active,
.qmt-drawer-right-leave-active,
.qmt-drawer-bottom-enter-active,
.qmt-drawer-bottom-leave-active {
  transition: opacity 0.2s ease;
}

.qmt-drawer-right-enter-active .qmt-drawer-panel,
.qmt-drawer-right-leave-active .qmt-drawer-panel,
.qmt-drawer-bottom-enter-active .qmt-drawer-panel,
.qmt-drawer-bottom-leave-active .qmt-drawer-panel {
  transition: transform 0.24s cubic-bezier(0.16, 1, 0.3, 1);
}

.qmt-drawer-right-enter-from,
.qmt-drawer-right-leave-to,
.qmt-drawer-bottom-enter-from,
.qmt-drawer-bottom-leave-to {
  opacity: 0;
}

.qmt-drawer-right-enter-from .qmt-drawer-panel,
.qmt-drawer-right-leave-to .qmt-drawer-panel {
  transform: translateX(32px);
}

.qmt-drawer-bottom-enter-from .qmt-drawer-panel,
.qmt-drawer-bottom-leave-to .qmt-drawer-panel {
  transform: translateY(32px);
}

@media (max-width: 768px) {
  .qmt-drawer-backdrop--right,
  .qmt-drawer-backdrop--bottom {
    align-items: flex-end;
    justify-content: stretch;
    padding-top: 44px;
  }

  .qmt-drawer-panel--right,
  .qmt-drawer-panel--bottom {
    width: 100vw;
    max-width: 100vw;
    height: calc(100dvh - 44px) !important;
    max-height: calc(100dvh - 44px) !important;
    border-radius: 16px 16px 0 0;
    border-left: none;
    border-bottom: none;
    border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
    box-shadow: 0 -10px 36px rgba(0, 0, 0, 0.16);
  }

  .qmt-drawer__head {
    padding: 16px;
  }

  .qmt-drawer__body--padded {
    padding: 16px 16px 24px;
  }

  .qmt-drawer__footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
    flex-wrap: wrap;
  }
}
</style>
