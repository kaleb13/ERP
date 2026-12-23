<script setup lang="ts">
import { computed, type Component } from 'vue';
import {
  BookOpen,
  CheckCircle2,
  Keyboard,
  LayoutGrid,
  LifeBuoy,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Table2,
  Workflow
} from 'lucide-vue-next';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseCollapsible from '../ui/BaseCollapsible.vue';

interface Props {
  pageTitle?: string;
  moduleName?: string;
  pagePath?: string;
  pageIcon?: Component;
  compact?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  pageTitle: 'Help Center',
  moduleName: 'Haleta ERP',
  pagePath: '/help',
  pageIcon: () => LifeBuoy,
  compact: false
});

const emit = defineEmits<{
  (e: 'open-full-help'): void;
}>();

const displayTitle = computed(() => props.pageTitle || 'Help Center');
const displayModule = computed(() => props.moduleName || 'Haleta ERP');
const resolvedIcon = computed(() => props.pageIcon || LifeBuoy);

const quickGuideCards = [
  {
    id: 'table',
    gradient: 'blue' as const,
    icon: Table2,
    badge: 'Directories',
    badgeColor: 'blue' as const,
    title: 'Search, Filter & Transitions',
    description:
      'Find records fast, hide or reveal optional columns, and click mutable status or state badges to change lifecycle stages with reason tracking.'
  },
  {
    id: 'form',
    gradient: 'indigo' as const,
    icon: LayoutGrid,
    badge: 'Forms',
    badgeColor: 'indigo' as const,
    title: 'Structured 3-Column Forms',
    description:
      'Forms keep core fields at the top, optional sections collapsed below, and Save + Clear Form aligned in the breadcrumb bar so nothing gets lost.'
  },
  {
    id: 'workflow',
    gradient: 'emerald' as const,
    icon: ShieldCheck,
    badge: 'Approvals',
    badgeColor: 'success' as const,
    title: 'Workflow Rail & Activity Log',
    description:
      'Track reviewers, sign-offs, and historical audit entries in real time. Collapse the rail into focus mode whenever you need more reading room.'
  }
];

const walkthroughSteps = computed(() => [
  {
    num: 1,
    title: `Open ${displayTitle.value} and locate your record`,
    detail:
      'Use the search input, filters, or sortable column headers to narrow the list. Saved filters update the table immediately without reloading the page.'
  },
  {
    num: 2,
    title: 'Inspect details or start a new entry',
    detail:
      'Click any row to view its detail dossier or use the primary create button to start a new record. Required fields are marked clearly before saving.'
  },
  {
    num: 3,
    title: 'Use the 3-dot menu for secondary actions',
    detail:
      'View, Edit, Duplicate, Deactivate, and Delete live inside each row’s or detail page’s 3-dot menu so primary headers stay calm and predictable.'
  },
  {
    num: 4,
    title: 'Confirm status transitions and review history',
    detail:
      'Approved, locked, or superseded items stay read-only to preserve compliance. Every change is logged with user, date, and optional justification.'
  }
]);

const shortcuts = [
  { keys: 'Ctrl + K / ⌘K', desc: 'Open global search & quick calculator' },
  { keys: 'Esc', desc: 'Close active drawer, modal, or dropdown menu' },
  { keys: 'GC / EC', desc: 'Switch between Gregorian and Ethiopian dates on any date field' },
  { keys: 'Theme Toggle', desc: 'Switch between Light, Dark, and High Contrast in the top bar' }
];

const faqs = [
  {
    id: 'faq-edit',
    title: 'Where do I find the Edit button on a detail page?',
    body: 'On every view and detail dossier across Haleta ERP, Edit lives inside the top-right 3-dot (⋯) menu next to the breadcrumb. If Edit is disabled or missing, the record is locked, superseded, or awaiting approval.'
  },
  {
    id: 'faq-status',
    title: 'How do I change a record’s State or Status?',
    body: 'Click any active State (Active / Inactive) or mutable Status badge inside the table or hero header to open the confirmation modal. Some transitions require a brief reason for the audit log.'
  },
  {
    id: 'faq-calendar',
    title: 'Can I view and pick Ethiopian Calendar dates?',
    body: 'Yes. Every date field includes a compact GC / EC toggle button on the right, and the top bar lets you switch the display calendar globally across the workspace.'
  },
  {
    id: 'faq-help',
    title: 'Does this Help panel change depending on which page I am on?',
    body: 'Yes. Clicking the floating Help & Guided Tour button slides up this bottom drawer with the active page’s title, module, and icon. Use "Open Help Center" in the top right whenever you want to browse it as a full page.'
  }
];
</script>

<template>
  <div class="help-content" :class="{ 'help-content--compact': compact }">
    <!-- Consistent Top Banner (RFQ Icon Approach, Dynamic Page Icon, Zero Carousel) -->
    <section class="help-hero-card" :aria-label="`Help Guide for ${displayTitle}`">
      <!-- Left Blueprint Artwork Panel with Dynamic Page Icon -->
      <div class="help-hero-art" aria-hidden="true">
        <svg class="help-art-grid" viewBox="0 0 320 216" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="helpGridMaskGrad" cx="50%" cy="50%" r="58%">
              <stop offset="0%" stop-color="white" stop-opacity="1" />
              <stop offset="75%" stop-color="white" stop-opacity="0.55" />
              <stop offset="100%" stop-color="white" stop-opacity="0" />
            </radialGradient>
            <mask id="helpGridFadeMask">
              <rect width="320" height="216" fill="url(#helpGridMaskGrad)" />
            </mask>
          </defs>
          <g mask="url(#helpGridFadeMask)" stroke="currentColor" stroke-width="1">
            <line x1="68" y1="0" x2="68" y2="216" stroke-opacity="0.16" />
            <line x1="114" y1="0" x2="114" y2="216" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="160" y1="0" x2="160" y2="216" stroke-opacity="0.14" stroke-dasharray="3 3" />
            <line x1="206" y1="0" x2="206" y2="216" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="252" y1="0" x2="252" y2="216" stroke-opacity="0.16" />
            <line x1="0" y1="36" x2="320" y2="36" stroke-opacity="0.12" />
            <line x1="0" y1="62" x2="320" y2="62" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="0" y1="108" x2="320" y2="108" stroke-opacity="0.14" stroke-dasharray="3 3" />
            <line x1="0" y1="154" x2="320" y2="154" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="0" y1="180" x2="320" y2="180" stroke-opacity="0.12" />
            <line x1="92" y1="40" x2="228" y2="176" stroke-opacity="0.14" />
            <line x1="228" y1="40" x2="92" y2="176" stroke-opacity="0.14" />
            <circle cx="160" cy="108" r="72" stroke-opacity="0.16" />
            <circle cx="160" cy="108" r="56" stroke-opacity="0.12" stroke-dasharray="4 4" />
          </g>
        </svg>

        <div class="help-art-icon-shell">
          <div class="help-art-icon-inner">
            <component :is="resolvedIcon" :size="38" :stroke-width="1.5" class="help-art-glyph" />
          </div>
        </div>
      </div>

      <!-- Right Static Editorial Copy -->
      <div class="help-hero-body">
        <div class="help-eyebrow-row">
          <span class="help-eyebrow">Workspace Guide</span>
          <span class="help-eyebrow-sep" aria-hidden="true">·</span>
          <span class="help-eyebrow-module">{{ displayModule }}</span>
        </div>

        <h2 class="help-hero-title">{{ displayTitle }}</h2>

        <p class="help-hero-description">
          Everything you need to work confidently in {{ displayTitle }}. Search records quickly, manage lifecycle statuses with full audit tracking, follow guided forms, and use built-in shortcuts across Haleta ERP without losing your place.
        </p>

        <div class="help-hero-meta">
          <BaseBadge color="blue" size="sm">
            <template #icon-left><BookOpen :size="12" /></template>
            Contextual Help
          </BaseBadge>
          <span class="help-path-label">{{ pagePath }}</span>
        </div>
      </div>
    </section>

    <!-- 3 Gradient Quick-Guide Cards With 3 Distinct Template Icons (No Icon Background) -->
    <section class="help-visual-grid">
      <article v-for="card in quickGuideCards" :key="card.id" class="help-visual-card">
        <div
          class="help-card-gradient"
          :class="`help-card-gradient--${card.gradient}`"
          aria-hidden="true"
        >
          <component :is="card.icon" :size="44" :stroke-width="1.5" class="help-gradient-glyph" />
        </div>

        <div class="help-visual-copy">
          <BaseBadge :color="card.badgeColor" size="sm">{{ card.badge }}</BaseBadge>
          <h3 class="help-visual-title">{{ card.title }}</h3>
          <p class="help-visual-desc">{{ card.description }}</p>
        </div>
      </article>
    </section>

    <!-- Main 2-Column Help Body -->
    <div class="help-body-grid">
      <!-- Left: Step-by-Step Walkthrough -->
      <section class="help-card">
        <div class="help-card-header">
          <div class="help-card-icon">
            <Workflow :size="18" />
          </div>
          <div>
            <h3 class="help-card-title">Getting Started with {{ displayTitle }}</h3>
            <p class="help-card-sub">Recommended workflow steps for everyday work in {{ displayModule }}.</p>
          </div>
        </div>

        <ol class="help-steps-list">
          <li v-for="step in walkthroughSteps" :key="step.num" class="help-step-item">
            <span class="help-step-num tabular-nums">{{ step.num }}</span>
            <div class="help-step-body">
              <h4 class="help-step-title">{{ step.title }}</h4>
              <p class="help-step-detail">{{ step.detail }}</p>
            </div>
          </li>
        </ol>
      </section>

      <!-- Right: Shortcuts & At-a-Glance Tips -->
      <section class="help-card">
        <div class="help-card-header">
          <div class="help-card-icon">
            <Keyboard :size="18" />
          </div>
          <div>
            <h3 class="help-card-title">Shortcuts &amp; Quick Controls</h3>
            <p class="help-card-sub">Built-in controls available on every Haleta ERP screen.</p>
          </div>
        </div>

        <div class="help-shortcut-list">
          <div v-for="item in shortcuts" :key="item.keys" class="help-shortcut-row">
            <span class="help-kbd tabular-nums">{{ item.keys }}</span>
            <span class="help-shortcut-desc">{{ item.desc }}</span>
          </div>
        </div>

        <div class="help-checklist">
          <div class="help-check-row">
            <Search :size="14" class="help-check-icon" />
            <span>Global search also works as a quick calculator</span>
          </div>
          <div class="help-check-row">
            <Table2 :size="14" class="help-check-icon" />
            <span>Use column toggles to personalize dense tables</span>
          </div>
          <div class="help-check-row">
            <ShieldCheck :size="14" class="help-check-icon" />
            <span>Role permissions automatically lock restricted actions</span>
          </div>
          <div class="help-check-row">
            <CheckCircle2 :size="14" class="help-check-icon" />
            <span>Unsaved changes prompt you before navigating away</span>
          </div>
        </div>
      </section>
    </div>

    <!-- Interactive FAQ Accordions -->
    <section class="help-faq-stack">
      <div class="help-section-heading">
        <h3 class="help-section-title">Frequently Asked Questions</h3>
        <p class="help-section-sub">Common answers for navigating forms, approvals, and calendar dates.</p>
      </div>
      <BaseCollapsible
        v-for="item in faqs"
        :key="item.id"
        :title="item.title"
        chevron-position="inline"
        :default-open="false"
        radius="lg"
      >
        <p class="help-faq-body">{{ item.body }}</p>
      </BaseCollapsible>
    </section>

    <!-- Support Contact Card -->
    <section class="help-support-card">
      <BaseAlert
        type="subtle"
        status="info"
        title="Need more help from the Haleta team?"
        description="Placeholder support details — reach our internal desk anytime during business hours for access requests, data questions, or module training."
      >
        <template #button>
          <BaseButton
            v-if="compact"
            variant="primary"
            size="md"
            @click="emit('open-full-help')"
          >
            Open Help Center
          </BaseButton>
        </template>
      </BaseAlert>

      <div class="help-contact-row">
        <div class="help-contact-chip">
          <Mail :size="15" />
          <span>support@haletaerp.et</span>
        </div>
        <div class="help-contact-chip">
          <Phone :size="15" />
          <span class="tabular-nums">+251 11 550 0000</span>
        </div>
        <div class="help-contact-chip">
          <LifeBuoy :size="15" />
          <span>Response SLA: Within 4 business hours</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.help-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  box-sizing: border-box;
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
}

/* Generous horizontal breathing room & centered measure inside the bottom drawer */
.help-content--compact {
  max-width: 1120px;
  margin: 0 auto;
  padding: 8px 32px 32px;
}

/* ─── Consistent Top Banner (matches Procurement RFQ Icon Approach) ─── */
.help-hero-card {
  position: relative;
  display: grid;
  grid-template-columns: minmax(220px, 300px) minmax(0, 1fr);
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.04));
  overflow: hidden;
}

.help-hero-art {
  position: relative;
  min-height: 196px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 50% 50%,
    var(--alias-color-background-brand-blue-subtle) 0%,
    var(--alias-color-background-brand-blue-surface) 70%
  );
  border-right: 1px solid var(--alias-color-border-subtle);
  overflow: hidden;
}

.help-art-grid {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  color: var(--alias-color-icon-brand);
  pointer-events: none;
}

.help-art-icon-shell {
  position: relative;
  z-index: 2;
  width: 92px;
  height: 92px;
  padding: 5px;
  border-radius: 24px;
  background: linear-gradient(
    145deg,
    var(--primitive-color-brand-blue-400) 0%,
    var(--primitive-color-brand-blue-600) 56%,
    var(--primitive-color-brand-blue-700) 100%
  );
  box-shadow:
    0 16px 32px -8px rgba(11, 82, 156, 0.34),
    0 4px 12px -2px rgba(12, 101, 189, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
  box-sizing: border-box;
}

.help-art-icon-inner {
  width: 100%;
  height: 100%;
  border-radius: 19px;
  border: 1.5px solid rgba(255, 255, 255, 0.45);
  background: linear-gradient(
    160deg,
    rgba(255, 255, 255, 0.16) 0%,
    rgba(255, 255, 255, 0.04) 100%
  );
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.help-art-glyph {
  color: var(--primitive-color-neutral-50);
  filter: drop-shadow(0 2px 4px rgba(11, 82, 156, 0.32));
}

.help-hero-body {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 26px 32px;
  min-width: 0;
  background: transparent;
}

.help-eyebrow-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
}

.help-eyebrow {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  text-transform: uppercase;
  color: var(--alias-color-text-brand-primary);
}

.help-eyebrow-sep,
.help-eyebrow-module {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
}

.help-hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-2xl);
  font-weight: 600;
  line-height: 28px;
  color: var(--alias-color-text-secondary);
}

.help-hero-description {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 21px;
  color: var(--alias-color-text-tertiary);
  max-width: 72ch;
}

.help-hero-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.help-path-label {
  font-size: var(--qmt-font-size-xs);
  color: var(--alias-color-text-tertiary);
}

/* ─── 3 Gradient Quick-Guide Cards Centered with Page Icon ─── */
.help-visual-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.help-visual-card {
  display: flex;
  flex-direction: column;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
}

.help-card-gradient {
  height: 124px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid var(--alias-color-border-subtle);
}

.help-card-gradient--blue {
  background: linear-gradient(
    135deg,
    var(--primitive-color-brand-blue-500, #1677d8) 0%,
    var(--primitive-color-brand-blue-700, #0b529c) 100%
  );
}

.help-card-gradient--indigo {
  background: linear-gradient(
    135deg,
    #6366f1 0%,
    #4338ca 100%
  );
}

.help-card-gradient--emerald {
  background: linear-gradient(
    135deg,
    #10b981 0%,
    #047857 100%
  );
}

.help-gradient-glyph {
  color: var(--primitive-color-neutral-50, #fafafa);
  filter: drop-shadow(0 4px 10px rgba(10, 13, 18, 0.22));
}

.help-visual-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px 20px 20px;
}

.help-visual-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

.help-visual-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 19px;
  color: var(--alias-color-text-tertiary);
}

/* ─── Main Body Grid ─── */
.help-body-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.help-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
}

.help-card-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.help-card-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background-color: var(--alias-color-background-brand-blue-surface);
  color: var(--alias-color-icon-brand);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.help-card-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary);
}

.help-card-sub {
  margin: 2px 0 0;
  font-size: var(--qmt-font-size-sm);
  color: var(--alias-color-text-tertiary);
}

.help-steps-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.help-step-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.help-step-num {
  width: 26px;
  height: 26px;
  border-radius: 9999px;
  background-color: var(--alias-color-background-brand-blue-surface);
  color: var(--alias-color-text-brand-primary);
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}

.help-step-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.help-step-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

.help-step-detail {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  line-height: 19px;
  color: var(--alias-color-text-tertiary);
}

.help-shortcut-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.help-shortcut-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary);
  border: 1px solid var(--alias-color-border-subtle);
}

.help-kbd {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-primary);
  border-radius: 6px;
  padding: 3px 8px;
  white-space: nowrap;
}

.help-shortcut-desc {
  font-size: var(--qmt-font-size-sm);
  color: var(--alias-color-text-tertiary);
  text-align: right;
}

.help-checklist {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.help-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm);
  color: var(--alias-color-text-secondary);
}

.help-check-icon {
  color: var(--alias-color-icon-brand);
  flex-shrink: 0;
}

/* ─── FAQ Stack ─── */
.help-faq-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.help-section-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.help-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.help-section-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  color: var(--alias-color-text-tertiary);
}

.help-faq-body {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  line-height: 20px;
  color: var(--alias-color-text-tertiary);
}

/* ─── Support Footer Card ─── */
.help-support-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 20px 24px;
}

.help-contact-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.help-contact-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 12px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary);
  border: 1px solid var(--alias-color-border-subtle);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

@media (max-width: 1024px) {
  .help-visual-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .help-body-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .help-content--compact {
    padding: 4px 8px 20px;
  }
  .help-hero-card {
    grid-template-columns: 1fr;
  }
  .help-hero-art {
    min-height: 140px;
    border-right: none;
    border-bottom: 1px solid var(--alias-color-border-subtle);
  }
  .help-hero-body {
    padding: 20px;
  }
  .help-visual-grid {
    grid-template-columns: 1fr;
  }
}
</style>
