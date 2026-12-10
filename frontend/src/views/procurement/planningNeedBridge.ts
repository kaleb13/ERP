import {
  purchaseRequisitionsStore,
  purchaseRequisitionLinesStore,
  getDepartmentLabel,
  getEntityLabel,
  getCategoryLabel,
  type PurchaseRequisitionRecord,
  type PurchaseRequisitionLineRecord
} from './purchaseRequisitionData';

export interface PlanningNeedCandidate {
  pr: PurchaseRequisitionRecord;
  line: PurchaseRequisitionLineRecord;
  approvedQty: number;
  estimatedTotal: number;
  departmentLabel: string;
  entityLabel: string;
  categoryLabel: string;
  planEntityId: string;
  planDepartmentId: string;
}

export interface ImportedPlanLinePayload {
  source_planning_need_line_id: number;
  source_pr_number: string;
  product_id: string;
  description: string;
  procurement_category_id: string;
  planned_quantity: number;
  estimated_unit_price: number;
  measurement_id: string;
  purchase_method_id: string;
  required_from: string;
  required_to: string;
  is_recurring: boolean;
  entity_id: string;
  organization_unit_id: string;
  location_id: string;
  budget_line_id: string;
  cost_center_dimension_id: string;
}

export function mapPrEntityToPlanEntityId(prEntityId: string): string {
  if (prEntityId === 'ENT-SE') return '2';
  return '3';
}

export function mapPlanEntityToPrEntityIds(planEntityId: string): string[] {
  if (planEntityId === '2') return ['ENT-SE'];
  if (planEntityId === '3') return ['ENT-SA', 'ENT-SR', 'ENT-LS'];
  return [];
}

export function mapPrDepartmentToPlanOrgUnitId(prDeptId: string | null): string {
  switch (prDeptId) {
    case 'ORG-FB':
    case 'ORG-KITCHEN':
    case 'ORG-BAR':
    case 'ORG-SPA':
      return '12';
    case 'ORG-ENG':
      return '14';
    case 'ORG-HK':
      return '15';
    case 'ORG-IT':
      return '18';
    default:
      return '';
  }
}

function mapPrProductToPlanProductId(prProductId: string | null): string {
  switch (prProductId) {
    case 'PRD-TOMA':
      return 'PROD-101';
    case 'PRD-MIX40':
      return 'PROD-205';
    case 'PRD-LAPTOP':
      return 'PROD-301';
    case 'PRD-PAPER':
      return 'PROD-302';
    default:
      return '';
  }
}

function mapPrCategoryToPlanCategoryId(prCategoryId: string): string {
  switch (prCategoryId) {
    case 'CAT-FB':
      return '11';
    case 'CAT-CAPEX':
      return '20';
    case 'CAT-IT':
      return '30';
    default:
      return '10';
  }
}

function mapPrMethodToPlanMethodId(prMethodId: string | null): string {
  switch (prMethodId) {
    case 'DIRECT':
      return '1';
    case 'RFQ':
      return '2';
    case 'OPEN_TENDER':
    case 'RESTRICTED_TENDER':
      return '3';
    case 'FRAMEWORK':
      return '5';
    default:
      return '';
  }
}

function mapPrUomToPlanUom(uom: string | null): string {
  switch ((uom || '').toLowerCase()) {
    case 'kg':
      return 'KG';
    case 'pcs':
      return 'PCS';
    case 'box':
      return 'BOX';
    case 'can':
    case 'ltr':
      return 'LTR';
    case 'lot':
    case 'set':
      return 'SET';
    default:
      return 'PCS';
  }
}

function mapPrLocationToPlanLocation(locId: string | null): string {
  if (locId === 'LOC-45') return 'LOC-ENG';
  if (locId === 'LOC-IT') return 'LOC-IT';
  return 'LOC-MAIN';
}

function mapPrBudgetLineToPlanBudgetLine(blId: string | null): string {
  if (blId === 'BL-5101') return 'BL-5100';
  if (blId === 'BL-6204') return 'BL-6200';
  if (blId) return 'BL-5400';
  return '';
}

function mapPrCostCenterToPlanCostCenter(ccId: string | null): string {
  if (ccId === 'CC-FB01' || ccId === 'CC-FB02') return 'CC-FB-01';
  if (ccId === 'CC-IT-01') return 'CC-IT-01';
  if (ccId) return 'CC-ADM-01';
  return '';
}

export function getOpenPlanningNeedLineCountForPr(prId: number): number {
  const pr = purchaseRequisitionsStore.value.find((r) => r.id === prId);
  if (
    !pr ||
    pr.type_lookup_value_id !== 'planning_need' ||
    !['approved', 'partially_converted'].includes(pr.requisition_status_lookup_value_id)
  ) {
    return 0;
  }
  return purchaseRequisitionLinesStore.value.filter(
    (l) =>
      l.purchase_requisition_id === prId &&
      l.state === 'active' &&
      l.requisition_line_status_lookup_value_id === 'approved' &&
      !l.procurement_plan_version_line_id
  ).length;
}

export function getEligiblePlanningNeedLines(opts?: {
  planEntityId?: string;
  fiscalYearId?: string;
  includeAllEntities?: boolean;
  excludeLineIds?: number[];
  onlyPrId?: number;
}): PlanningNeedCandidate[] {
  const excluded = new Set(opts?.excludeLineIds ?? []);
  const allowedPrEntities =
    opts?.planEntityId && !opts?.includeAllEntities
      ? new Set(mapPlanEntityToPrEntityIds(opts.planEntityId))
      : null;

  const prMap = new Map<number, PurchaseRequisitionRecord>();
  for (const pr of purchaseRequisitionsStore.value) {
    if (pr.state !== 'active') continue;
    if (pr.type_lookup_value_id !== 'planning_need') continue;
    if (!['approved', 'partially_converted'].includes(pr.requisition_status_lookup_value_id)) continue;
    if (opts?.onlyPrId && pr.id !== opts.onlyPrId) continue;
    if (opts?.fiscalYearId && pr.fiscal_year_id !== opts.fiscalYearId) continue;
    if (allowedPrEntities && allowedPrEntities.size > 0 && !allowedPrEntities.has(pr.entity_id)) {
      continue;
    }
    prMap.set(pr.id, pr);
  }

  const results: PlanningNeedCandidate[] = [];
  for (const line of purchaseRequisitionLinesStore.value) {
    if (line.state !== 'active') continue;
    if (line.requisition_line_status_lookup_value_id !== 'approved') continue;
    if (line.procurement_plan_version_line_id) continue;
    if (excluded.has(line.id)) continue;

    const pr = prMap.get(line.purchase_requisition_id);
    if (!pr) continue;

    const approvedQty = line.approved_quantity ?? line.requested_quantity;
    if (approvedQty <= 0) continue;

    results.push({
      pr,
      line,
      approvedQty,
      estimatedTotal: approvedQty * line.estimated_unit_price,
      departmentLabel: getDepartmentLabel(pr.organization_unit_id),
      entityLabel: getEntityLabel(pr.entity_id),
      categoryLabel: getCategoryLabel(line.procurement_category_id),
      planEntityId: mapPrEntityToPlanEntityId(pr.entity_id),
      planDepartmentId: mapPrDepartmentToPlanOrgUnitId(pr.organization_unit_id)
    });
  }

  return results;
}

export function mapPlanningNeedToPlanLine(
  candidate: PlanningNeedCandidate,
  defaults: { periodStart: string; periodEnd: string; fallbackEntityId: string }
): ImportedPlanLinePayload {
  const { pr, line, approvedQty } = candidate;
  return {
    source_planning_need_line_id: line.id,
    source_pr_number: pr.requisition_number,
    product_id: mapPrProductToPlanProductId(line.product_id),
    description: line.description,
    procurement_category_id: mapPrCategoryToPlanCategoryId(line.procurement_category_id),
    planned_quantity: approvedQty,
    estimated_unit_price: line.estimated_unit_price,
    measurement_id: mapPrUomToPlanUom(line.measurement_id),
    purchase_method_id: mapPrMethodToPlanMethodId(pr.purchase_method_id),
    required_from: line.required_date || defaults.periodStart || '2026-07-01',
    required_to: defaults.periodEnd || '2027-06-30',
    is_recurring: false,
    entity_id: candidate.planEntityId || defaults.fallbackEntityId || '2',
    organization_unit_id: candidate.planDepartmentId,
    location_id: mapPrLocationToPlanLocation(line.location_id || pr.delivery_location_id),
    budget_line_id: mapPrBudgetLineToPlanBudgetLine(line.budget_line_id),
    cost_center_dimension_id: mapPrCostCenterToPlanCostCenter(line.cost_center_dimension_id)
  };
}

export function markPlanningNeedLinesLinkedToPlan(
  links: Array<{ prLineId: number; planLineRef: string }>
): void {
  if (links.length === 0) return;

  const touchedPrIds = new Set<number>();
  for (const { prLineId, planLineRef } of links) {
    const line = purchaseRequisitionLinesStore.value.find((l) => l.id === prLineId);
    if (!line) continue;
    line.procurement_plan_version_line_id = planLineRef;
    line.converted_quantity = line.approved_quantity ?? line.requested_quantity;
    line.requisition_line_status_lookup_value_id = 'converted';
    touchedPrIds.add(line.purchase_requisition_id);
  }

  for (const prId of touchedPrIds) {
    const pr = purchaseRequisitionsStore.value.find((r) => r.id === prId);
    if (!pr) continue;
    const prLines = purchaseRequisitionLinesStore.value.filter(
      (l) => l.purchase_requisition_id === prId && l.state === 'active'
    );
    const allConverted = prLines.every(
      (l) => l.requisition_line_status_lookup_value_id === 'converted' || l.procurement_plan_version_line_id
    );
    pr.requisition_status_lookup_value_id = allConverted ? 'converted' : 'partially_converted';
  }
}
