import type { RouteRecordRaw } from 'vue-router';

/**
 * Designer 1 (Endris Mussa) — Isolated PMS routes.
 * Spread into `frontend/src/router/index.ts` so D1 work never conflicts with D2 / D3.
 * Only checked/active pages are enabled below — uncomment each route as we build/review one by one.
 */
export const pmsD1Routes: RouteRecordRaw[] = [
  // ── 1.1 Performance Frameworks (Designer 1 — replaces Frameworks) ─────────
  {
    path: '/pms/frameworks',
    name: 'pmsFrameworks',
    component: () => import('./PerformanceFrameworksView.vue')
  },
  {
    path: '/pms/frameworks/create',
    name: 'pmsFrameworkCreate',
    component: () => import('./PerformanceFrameworkCreate.vue')
  },
  {
    path: '/pms/frameworks/:id',
    name: 'pmsFrameworkDetail',
    component: () => import('./PerformanceFrameworkDetail.vue')
  },

  // ── 1.2 Setup pages (Designer 1 — split from Framework Setup) ─────────────
  {
    path: '/pms/directives',
    name: 'pmsDirectives',
    component: () => import('./PerformanceDirectivesView.vue')
  },
  {
    path: '/pms/directives/create',
    name: 'pmsDirectiveCreate',
    component: () => import('./PerformanceDirectiveCreate.vue')
  },
  {
    path: '/pms/initiative-criteria',
    name: 'pmsInitiativeCriteria',
    component: () => import('./InitiativeCriteriaView.vue')
  },
  {
    path: '/pms/initiative-criteria/create',
    name: 'pmsInitiativeCriterionCreate',
    component: () => import('./InitiativeCriterionCreate.vue')
  },
  {
    path: '/pms/retention-rules',
    name: 'pmsRetentionRules',
    component: () => import('./PerformanceRetentionRulesView.vue')
  },
  {
    path: '/pms/retention-rules/create',
    name: 'pmsRetentionRuleCreate',
    component: () => import('./PerformanceRetentionRuleCreate.vue')
  },

  // ── 1.3 Performance Mandates (ACTIVE — Page 3) ───────────────────────────
  {
    path: '/pms/mandates',
    name: 'pmsMandates',
    component: () => import('./MandatesView.vue')
  },

  // ── 1.4 Readiness Checklist (Designer 1) ─────────────────────────────────
  {
    path: '/pms/readiness',
    name: 'pmsReadiness',
    component: () => import('./PerformanceReadinessView.vue')
  },

  // ── 2.1 Strategic Plans (ACTIVE — Page 5 review) ─────────────────────────
  {
    path: '/pms/strategic-plans',
    name: 'pmsStrategicPlans',
    component: () => import('./StrategicPlansView.vue')
  },
  {
    path: '/pms/strategic-plans/create',
    name: 'pmsStrategicPlanCreate',
    component: () => import('./StrategicPlanCreate.vue')
  },
  {
    path: '/pms/strategic-plans/:id',
    name: 'pmsStrategicPlanDetail',
    component: () => import('./StrategicPlanDetail.vue')
  },
  {
    path: '/pms/strategic-plans/:id/edit',
    name: 'pmsStrategicPlanEdit',
    component: () => import('./StrategicPlanCreate.vue')
  },

  // ── 2.2 Objectives & Strategy Map (ACTIVE — Page 6) ──────────────────────
  {
    path: '/pms/strategy-map',
    name: 'pmsStrategyMap',
    component: () => import('./StrategyMapView.vue')
  },

  // ── 2.3 Cascade Assignments (ACTIVE — Page 7) ────────────────────────────
  {
    path: '/pms/cascade-assignments',
    name: 'pmsCascadeAssignments',
    component: () => import('./CascadeAssignmentsView.vue')
  },

  // ── 3.1 Measure Dictionary (ACTIVE — Page 8 review) ──────────────────────
  {
    path: '/pms/measures',
    name: 'pmsMeasures',
    component: () => import('./MeasuresView.vue')
  },
  {
    path: '/pms/measures/create',
    name: 'pmsMeasureCreate',
    component: () => import('./MeasureCreate.vue')
  },
  {
    path: '/pms/measures/:id',
    name: 'pmsMeasureDetail',
    component: () => import('./MeasureDetail.vue')
  },
  {
    path: '/pms/measures/:id/edit',
    name: 'pmsMeasureEdit',
    component: () => import('./MeasureCreate.vue')
  },

  // ── 3.2 Objective Measures & Targets (ACTIVE — Page 9) ───────────────────
  {
    path: '/pms/objective-measures',
    name: 'pmsObjectiveMeasures',
    component: () => import('./ObjectiveMeasuresView.vue')
  },

  // ── 3.3 Strategic Initiatives (ACTIVE — Page 10 review) ──────────────────
  {
    path: '/pms/initiatives',
    name: 'pmsInitiatives',
    component: () => import('./InitiativesView.vue')
  },
  {
    path: '/pms/initiatives/create',
    name: 'pmsInitiativeCreate',
    component: () => import('./InitiativeCreate.vue')
  },
  {
    path: '/pms/initiatives/:id',
    name: 'pmsInitiativeDetail',
    component: () => import('./InitiativeDetail.vue')
  },
  {
    path: '/pms/initiatives/:id/edit',
    name: 'pmsInitiativeEdit',
    component: () => import('./InitiativeCreate.vue')
  },

  // ── 4.1 Integrity Checks (ACTIVE — Page 11) ──────────────────────────────
  {
    path: '/pms/integrity-checks',
    name: 'pmsIntegrityChecks',
    component: () => import('./IntegrityChecksView.vue')
  },

  // ── 4.2 Compliance Cases (ACTIVE — Page 12) ──────────────────────────────
  {
    path: '/pms/compliance-cases',
    name: 'pmsComplianceCases',
    component: () => import('./ComplianceCasesView.vue')
  },

  // ── 4.3 Integrations (ACTIVE — Page 13) ──────────────────────────────────
  {
    path: '/pms/integrations',
    name: 'pmsIntegrations',
    component: () => import('./IntegrationsView.vue')
  },

  // ── 4.4 Legacy Import (ACTIVE — Page 14 review) ──────────────────────────
  {
    path: '/pms/legacy-import',
    name: 'pmsLegacyImport',
    component: () => import('./LegacyImportView.vue')
  }
];
