import { ref } from 'vue';
import type { BadgeColor } from '../../components/BaseBadge.vue';
import {
  purchaseOrdersStore,
  getSupplierMetadata,
  currencyCatalogue,
  taxRateCatalogue
} from './purchaseOrderData';
import { suppliersStore } from './supplierData';
import { supplierInvoicesStore } from './invoiceMatchingData';

// ═══════════════════════════════════════════════════════════════════════════
// MODULE #10: IMPORT PROCUREMENT & LANDED COST (PRMS01-11)
// Authoritative Schema: procurement-v4.sql (#0.10 & #10, lines 296-313, 3062-3235)
// ═══════════════════════════════════════════════════════════════════════════

export type RowState = 'active' | 'inactive';

export type ShipmentMode = 'sea' | 'air' | 'road' | 'rail' | 'courier' | 'multimodal';

export type ImportPaymentMode =
  | 'letter_of_credit'
  | 'tt_advance'
  | 'cad'
  | 'open_account'
  | 'franco_valuta'
  | 'consignment';

export type Incoterm = 'exw' | 'fob' | 'cfr' | 'cif' | 'dap' | 'ddp';

export type ImportShipmentStatus =
  | 'planned'
  | 'lc_opened'
  | 'shipped'
  | 'in_transit'
  | 'arrived'
  | 'under_clearance'
  | 'cleared'
  | 'received'
  | 'costed'
  | 'closed'
  | 'cancelled';

export type ImportDocumentType =
  | 'proforma_invoice'
  | 'commercial_invoice'
  | 'packing_list'
  | 'bill_of_lading'
  | 'airway_bill'
  | 'certificate_of_origin'
  | 'insurance_certificate'
  | 'insurance_policy'
  | 'lc_advice'
  | 'customs_declaration'
  | 'bank_permit'
  | 'quality_certificate'
  | 'fumigation_certificate'
  | 'pre_shipment_inspection'
  | 'delivery_order';

export type DocumentReviewResult = 'pending' | 'compliant' | 'non_compliant' | 'returned' | 'waived';

export type ImportChargeType =
  | 'freight'
  | 'insurance'
  | 'customs_duty'
  | 'excise'
  | 'surtax'
  | 'vat_on_import'
  | 'withholding_on_import'
  | 'port_handling'
  | 'demurrage'
  | 'storage'
  | 'inland_transport'
  | 'clearing_fee'
  | 'bank_charge'
  | 'lc_commission'
  | 'inspection_fee'
  | 'other';

export type ChargeAllocationBasis = 'value' | 'weight' | 'volume' | 'quantity';

export type ImportChargeStatus =
  | 'estimated'
  | 'actual'
  | 'approved'
  | 'allocated'
  | 'disputed'
  | 'cancelled';

export type LcAmendmentType =
  | 'expiry_extension'
  | 'shipment_date'
  | 'amount'
  | 'documents'
  | 'terms'
  | 'other';

export type LcAmendmentStatus = 'requested' | 'approved_by_bank' | 'rejected' | 'cancelled';

export interface WorkflowApprovalEntry {
  step_order: number;
  step_name: string;
  approver_name: string;
  approver_role: string;
  status: 'pending' | 'approved' | 'rejected' | 'returned';
  decided_at?: string;
  comment?: string;
}

export interface ImportShipmentOrderRecord {
  id: number;
  uuid?: string;
  import_shipment_id: number;
  purchase_order_id: number;
  purchase_order_number: string;
  po_fob_value: number;
  po_currency_code: string;
  po_description: string;
  state: RowState;
}

export interface ImportDocumentRecord {
  id: number;
  uuid?: string;
  reference_number: string | null;
  issued_at: string | null;
  expires_at: string | null;
  received_at: string | null;
  is_mandatory: boolean;
  is_original_received: boolean;
  verified_at: string | null;
  remarks: string | null;
  document_type: ImportDocumentType;
  review_result: DocumentReviewResult;
  import_shipment_id: number;
  document_attachment_id: number | null;
  document_attachment_name?: string | null;
  verified_by: string | null;
  state: RowState;
}

export interface ImportChargeRecord {
  id: number;
  uuid?: string;
  description: string;
  charge_amount: number;
  charge_currency_amount: number | null;
  exchange_rate: number | null;
  base_amount: number;
  is_recoverable: boolean;
  is_allocatable: boolean;
  incurred_at: string;
  reference_number: string | null;
  charge_type: ImportChargeType;
  allocation_basis: ChargeAllocationBasis;
  import_shipment_id: number;
  purchase_order_id: number | null;
  purchase_order_number?: string | null;
  supplier_invoice_reference_id: number | null;
  supplier_invoice_number?: string | null;
  supplier_id: number | null;
  supplier_name?: string | null;
  currency_id: number;
  currency_code: string;
  tax_rate_id: number | null;
  tax_rate_label?: string | null;
  landed_cost_allocation_line_id: number | null; // Read-only Accounting XFK
  document_attachment_id: number | null;
  status: ImportChargeStatus;
  state: RowState;
}

export interface ImportLcAmendmentRecord {
  id: number;
  uuid?: string;
  amendment_number: number;
  requested_at: string;
  bank_reference: string | null;
  previous_expiry: string | null;
  new_expiry: string | null;
  previous_latest_shipment_date: string | null;
  new_latest_shipment_date: string | null;
  new_expected_arrival_at: string | null;
  previous_amount: number | null;
  new_amount: number | null;
  bank_charge: number;
  reason: string;
  supplier_accepted_at: string | null;
  amendment_type: LcAmendmentType;
  import_shipment_id: number;
  document_attachment_id: number | null;
  status: LcAmendmentStatus;
  state: RowState;
}

export interface ImportShipmentRecord {
  id: number;
  uuid?: string;
  shipment_number: string;
  letter_of_credit_number: string | null;
  letter_of_credit_date: string | null;
  letter_of_credit_expiry: string | null;
  letter_of_credit_amount: number | null;
  latest_shipment_date: string | null;
  insurance_policy_number: string | null;
  insured_value: number | null;
  container_numbers: string[];
  vessel_or_flight: string | null;
  port_of_loading: string | null;
  port_of_discharge: string | null;
  final_destination: string | null;
  shipped_at: string | null;
  estimated_arrival_at: string | null;
  actual_arrival_at: string | null;
  customs_cleared_at: string | null;
  gross_weight: number | null;
  net_weight: number | null;
  volume_cbm: number | null;
  goods_value_fob: number;
  exchange_rate: number | null;
  demurrage_days: number;
  notes: string | null;
  shipment_mode: ShipmentMode;
  payment_mode: ImportPaymentMode;
  incoterm: Incoterm;
  entity_id: number;
  entity_name: string;
  supplier_id: number;
  supplier_name: string;
  clearing_agent_supplier_id: number | null;
  clearing_agent_name?: string | null;
  commission_agent_supplier_id: number | null;
  commission_agent_name?: string | null;
  insurer_supplier_id: number | null;
  insurer_name?: string | null;
  inland_transporter_supplier_id: number | null;
  inland_transporter_name?: string | null;
  currency_id: number;
  currency_code: string;
  lc_bank_account_id: number | null;
  lc_bank_account_name?: string | null;
  location_id: number | null;
  location_name?: string | null;
  landed_cost_id: number | null; // Read-only Accounting XFK
  landed_cost_ref?: string | null;
  document_id: number | null;
  document_code?: string | null;
  status: ImportShipmentStatus;
  orders: ImportShipmentOrderRecord[];
  documents: ImportDocumentRecord[];
  charges: ImportChargeRecord[];
  lc_amendments: ImportLcAmendmentRecord[];
  approvals: WorkflowApprovalEntry[];
  state: RowState;
}

// ─── Exact Lookup Options (procurement-v4.sql ##0.10 + INCOTERM) ───

export const shipmentModeOptions: Array<{ value: ShipmentMode; label: string }> = [
  { value: 'sea', label: 'Sea Freight' },
  { value: 'air', label: 'Air Freight' },
  { value: 'road', label: 'Road Freight' },
  { value: 'rail', label: 'Rail Freight' },
  { value: 'courier', label: 'Express Courier' },
  { value: 'multimodal', label: 'Multimodal (Sea + Dry Port)' }
];

export const importPaymentModeOptions: Array<{ value: ImportPaymentMode; label: string }> = [
  { value: 'letter_of_credit', label: 'Letter of Credit (LC)' },
  { value: 'tt_advance', label: 'Telegraphic Transfer (TT Advance)' },
  { value: 'cad', label: 'Cash Against Documents (CAD)' },
  { value: 'open_account', label: 'Open Account' },
  { value: 'franco_valuta', label: 'Franco Valuta' },
  { value: 'consignment', label: 'Consignment' }
];

export const incotermOptions: Array<{ value: Incoterm; label: string }> = [
  { value: 'exw', label: 'EXW — Ex Works' },
  { value: 'fob', label: 'FOB — Free On Board' },
  { value: 'cfr', label: 'CFR — Cost and Freight' },
  { value: 'cif', label: 'CIF — Cost, Insurance & Freight' },
  { value: 'dap', label: 'DAP — Delivered at Place' },
  { value: 'ddp', label: 'DDP — Delivered Duty Paid' }
];

export const importShipmentStatusOptions: Array<{ value: ImportShipmentStatus; label: string }> = [
  { value: 'planned', label: 'Planned' },
  { value: 'lc_opened', label: 'LC Opened' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'arrived', label: 'Arrived at Port' },
  { value: 'under_clearance', label: 'Under Clearance' },
  { value: 'cleared', label: 'Customs Cleared' },
  { value: 'received', label: 'Received at Store' },
  { value: 'costed', label: 'Landed Cost Posted' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' }
];

export const importDocumentTypeOptions: Array<{ value: ImportDocumentType; label: string }> = [
  { value: 'bank_permit', label: 'NBE / Bank Permit' },
  { value: 'proforma_invoice', label: 'Proforma Invoice' },
  { value: 'commercial_invoice', label: 'Commercial Invoice' },
  { value: 'packing_list', label: 'Packing List' },
  { value: 'bill_of_lading', label: 'Bill of Lading (B/L)' },
  { value: 'airway_bill', label: 'Airway Bill (AWB)' },
  { value: 'certificate_of_origin', label: 'Certificate of Origin (EUR1 / COO)' },
  { value: 'insurance_certificate', label: 'Insurance Certificate' },
  { value: 'insurance_policy', label: 'Marine / Cargo Insurance Policy' },
  { value: 'lc_advice', label: 'Bank LC Advice' },
  { value: 'customs_declaration', label: 'ERCA Customs Declaration' },
  { value: 'quality_certificate', label: 'Quality Certificate' },
  { value: 'fumigation_certificate', label: 'Fumigation Certificate' },
  { value: 'pre_shipment_inspection', label: 'Pre-Shipment Inspection' },
  { value: 'delivery_order', label: 'Port Delivery Order' }
];

export const documentReviewResultOptions: Array<{ value: DocumentReviewResult; label: string }> = [
  { value: 'pending', label: 'Pending Review' },
  { value: 'compliant', label: 'Compliant' },
  { value: 'non_compliant', label: 'Non-Compliant' },
  { value: 'returned', label: 'Returned for Correction' },
  { value: 'waived', label: 'Waived' }
];

export const importChargeTypeOptions: Array<{ value: ImportChargeType; label: string }> = [
  { value: 'freight', label: 'International Freight' },
  { value: 'insurance', label: 'Marine / Air Insurance' },
  { value: 'customs_duty', label: 'Customs Duty' },
  { value: 'excise', label: 'Excise Tax' },
  { value: 'surtax', label: 'Import Surtax' },
  { value: 'vat_on_import', label: 'VAT on Import (Recoverable)' },
  { value: 'withholding_on_import', label: 'Withholding Tax on Import' },
  { value: 'port_handling', label: 'Port & Terminal Handling' },
  { value: 'demurrage', label: 'Container Demurrage' },
  { value: 'storage', label: 'Bonded Warehouse / Storage' },
  { value: 'inland_transport', label: 'Inland Transport (Djibouti / Modjo)' },
  { value: 'clearing_fee', label: 'Customs Clearing Agent Fee' },
  { value: 'bank_charge', label: 'Bank LC / Amendment Charge' },
  { value: 'lc_commission', label: 'LC Opening Commission' },
  { value: 'inspection_fee', label: 'Pre-Shipment Inspection Fee' },
  { value: 'other', label: 'Other Import Charge' }
];

export const chargeAllocationBasisOptions: Array<{ value: ChargeAllocationBasis; label: string }> = [
  { value: 'value', label: 'By FOB Value' },
  { value: 'weight', label: 'By Gross Weight (kg)' },
  { value: 'volume', label: 'By Volume (CBM)' },
  { value: 'quantity', label: 'By Unit Quantity' }
];

export const importChargeStatusOptions: Array<{ value: ImportChargeStatus; label: string }> = [
  { value: 'estimated', label: 'Estimated' },
  { value: 'actual', label: 'Actual' },
  { value: 'approved', label: 'Approved' },
  { value: 'allocated', label: 'Allocated' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'cancelled', label: 'Cancelled' }
];

/** Manual status options for Procurement charge modal — `allocated` is strictly Accounting-owned */
export const editableImportChargeStatusOptions = importChargeStatusOptions.filter(
  (o) => o.value !== 'allocated'
);

export const lcAmendmentTypeOptions: Array<{ value: LcAmendmentType; label: string }> = [
  { value: 'expiry_extension', label: 'Expiry Extension' },
  { value: 'shipment_date', label: 'Latest Shipment Date' },
  { value: 'amount', label: 'LC Amount Change' },
  { value: 'documents', label: 'Document Terms' },
  { value: 'terms', label: 'Commercial Terms' },
  { value: 'other', label: 'Other Amendment' }
];

export const lcAmendmentStatusOptions: Array<{ value: LcAmendmentStatus; label: string }> = [
  { value: 'requested', label: 'Requested' },
  { value: 'approved_by_bank', label: 'Approved by Bank' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

export function isRecoverableChargeType(chargeType: ImportChargeType | string): boolean {
  return chargeType === 'vat_on_import';
}

export function isSeaOrMultimodalMode(mode: ShipmentMode | string): boolean {
  return mode === 'sea' || mode === 'multimodal';
}

export function isAirOrCourierMode(mode: ShipmentMode | string): boolean {
  return mode === 'air' || mode === 'courier';
}

// ─── Live Cross-Module Selectors (PRMS01–08 Reactive Stores) ───

export interface ForeignSupplierProfile {
  supplier_id: number;
  name: string;
  country: string;
  tin: string;
  vat: string;
  logoUrl?: string;
  defaultUnit: string;
}

const supplementalForeignProfiles: Record<number, ForeignSupplierProfile> = {
  801: {
    supplier_id: 801,
    name: 'Rational AG Commercial Kitchens (Germany)',
    country: 'Germany',
    tin: 'DE-811160012',
    vat: 'EORI-DE4491820',
    defaultUnit: 'Foreign Procurement & Import Desk'
  },
  802: {
    supplier_id: 802,
    name: 'Electrolux Professional S.p.A. (Italy)',
    country: 'Italy',
    tin: 'IT-00072220932',
    vat: 'EORI-IT9920144',
    defaultUnit: 'Foreign Procurement & Import Desk'
  },
  803: {
    supplier_id: 803,
    name: 'Dubai Cold-Chain Systems FZE (UAE)',
    country: 'United Arab Emirates',
    tin: 'AE-100442198',
    vat: 'TRN-1004421980003',
    defaultUnit: 'HQ Capital & Equipment Unit'
  }
};

export function getForeignSupplierProfile(id: number | string | null | undefined): ForeignSupplierProfile {
  const num = Number(id || 0);
  const liveSup = num ? suppliersStore.value.find((s) => s.id === num) : null;
  const meta = num ? getSupplierMetadata(num) : null;
  if (liveSup) {
    return {
      supplier_id: liveSup.id,
      name: liveSup.trade_name || liveSup.legal_name,
      country: liveSup.origin === 'foreign' ? 'International' : 'Ethiopia',
      tin: liveSup.tin || meta?.tin || '—',
      vat: liveSup.vat_registration_number || meta?.vatNumber || '—',
      logoUrl: liveSup.logo_url || meta?.logoUrl,
      defaultUnit: 'Foreign Procurement & Import Desk'
    };
  }
  if (supplementalForeignProfiles[num]) {
    return {
      ...supplementalForeignProfiles[num],
      logoUrl: meta?.logoUrl
    };
  }
  return {
    supplier_id: num,
    name: meta?.name || 'Foreign Supplier',
    country: 'International',
    tin: meta?.tin || '—',
    vat: meta?.vatNumber || '—',
    logoUrl: meta?.logoUrl,
    defaultUnit: 'Foreign Procurement & Import Desk'
  };
}

export function getLiveForeignSupplierOptions(): Array<{ value: string; label: string }> {
  const map = new Map<string, string>();
  // Prefer live foreign / international suppliers from suppliersStore
  suppliersStore.value
    .filter((s) => s.origin === 'foreign')
    .forEach((s) => {
      map.set(String(s.id), `${s.trade_name || s.legal_name} (Foreign)`);
    });
  Object.values(supplementalForeignProfiles).forEach((p) => {
    if (!map.has(String(p.supplier_id))) {
      map.set(String(p.supplier_id), p.name);
    }
  });
  return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
}

export function getLiveCurrencyOptions(): Array<{ value: string; label: string; code: string }> {
  return currencyCatalogue.map((c) => ({
    value: String(c.id),
    label: c.label,
    code: c.code
  }));
}

export function getLiveTaxRateOptions(): Array<{ value: string; label: string; percent: number }> {
  return taxRateCatalogue.map((t) => ({
    value: String(t.id),
    label: t.label,
    percent: t.percent
  }));
}

export interface UpstreamForeignPo {
  purchase_order_id: number;
  purchase_order_number: string;
  label: string;
  supplier_id: number;
  supplier_name: string;
  currency_id: number;
  currency_code: string;
  incoterm: Incoterm;
  fob_value: number;
  location_id: number | null;
  location_name: string;
  description: string;
}

const seedForeignPoFallback: UpstreamForeignPo[] = [
  {
    purchase_order_id: 501,
    purchase_order_number: 'PO-2026-501',
    label: 'PO-2026-501 — Rational AG Commercial Kitchens (USD 14,200.00 FOB)',
    supplier_id: 801,
    supplier_name: 'Rational AG Commercial Kitchens (Germany)',
    currency_id: 2,
    currency_code: 'USD',
    incoterm: 'fob',
    fob_value: 14200,
    location_id: 101,
    location_name: 'Addis HQ Central Equipment Warehouse',
    description: 'iCombi Pro 20-Tray Convection Ovens & Steam Generators'
  },
  {
    purchase_order_id: 562,
    purchase_order_number: 'PO-2026-562',
    label: 'PO-2026-562 — Electrolux Professional S.p.A. (USD 3,650.00 CIF)',
    supplier_id: 802,
    supplier_name: 'Electrolux Professional S.p.A. (Italy)',
    currency_id: 2,
    currency_code: 'USD',
    incoterm: 'cif',
    fob_value: 3650,
    location_id: 103,
    location_name: 'Bole Cold-Chain Hub Store',
    description: 'Blast Chiller Spare Compressors & Control Boards'
  },
  {
    purchase_order_id: 578,
    purchase_order_number: 'PO-2026-578',
    label: 'PO-2026-578 — Dubai Cold-Chain Systems FZE (USD 9,800.00 CFR)',
    supplier_id: 803,
    supplier_name: 'Dubai Cold-Chain Systems FZE (UAE)',
    currency_id: 2,
    currency_code: 'USD',
    incoterm: 'cfr',
    fob_value: 9800,
    location_id: 103,
    location_name: 'Bole Cold-Chain Hub Store',
    description: 'Modular Walk-In Freezer Evaporator Panels'
  }
];

/** Lazily merges live import/foreign POs from purchaseOrdersStore with seed import POs */
export function getLiveImportPoCatalog(): UpstreamForeignPo[] {
  const byId = new Map<number, UpstreamForeignPo>();
  purchaseOrdersStore.value
    .filter((po) => po.state === 'active' && po.status !== 'cancelled' && po.currency_code !== 'ETB')
    .forEach((po) => {
      const incotermRaw = (po.incoterm || 'fob').toLowerCase() as Incoterm;
      const validIncoterm: Incoterm = ['exw', 'fob', 'cfr', 'cif', 'dap', 'ddp'].includes(incotermRaw)
        ? incotermRaw
        : 'fob';
      byId.set(po.id, {
        purchase_order_id: po.id,
        purchase_order_number: po.order_number,
        label: `${po.order_number} — ${po.supplier_name} (${formatImportCurrency(po.grand_total, po.currency_code)} ${validIncoterm.toUpperCase()})`,
        supplier_id: po.supplier_id,
        supplier_name: po.supplier_name,
        currency_id: po.currency_id,
        currency_code: po.currency_code,
        incoterm: validIncoterm,
        fob_value: Number(po.grand_total || 0),
        location_id: 101,
        location_name: 'Addis HQ Central Equipment Warehouse',
        description: po.lines[0]?.description || po.category_name || 'Imported Goods'
      });
    });

  seedForeignPoFallback.forEach((p) => {
    if (!byId.has(p.purchase_order_id)) {
      byId.set(p.purchase_order_id, p);
    }
  });

  return Array.from(byId.values());
}

export interface LiveAgentInvoiceOption {
  value: string;
  number: string;
  label: string;
  supplier_id: number;
  supplier_name: string;
  amount: number;
  currency_id: number;
  currency_code: string;
}

const seedAgentInvoicesFallback: LiveAgentInvoiceOption[] = [
  { value: '8801', number: 'INV-ERCA-2026-441', label: 'INV-ERCA-2026-441 — ERCA Customs Assessment (ETB 213,400.00)', supplier_id: 901, supplier_name: 'ESLSE Clearing & Transit Services', amount: 213400, currency_id: 1, currency_code: 'ETB' },
  { value: '8802', number: 'INV-ESLSE-2026-889', label: 'INV-ESLSE-2026-889 — Port Handling & Modjo Terminal (ETB 41,000.00)', supplier_id: 901, supplier_name: 'ESLSE Clearing & Transit Services', amount: 41000, currency_id: 1, currency_code: 'ETB' },
  { value: '8803', number: 'INV-MACCFA-2026-102', label: 'INV-MACCFA-2026-102 — Air Freight & Clearing (ETB 92,500.00)', supplier_id: 902, supplier_name: 'MACCFA Freight Logistics PLC', amount: 92500, currency_id: 1, currency_code: 'ETB' }
];

export function getLiveAgentInvoiceOptions(): LiveAgentInvoiceOption[] {
  const map = new Map<string, LiveAgentInvoiceOption>();
  supplierInvoicesStore.value
    .filter((inv) => inv.state === 'active' && inv.status !== 'cancelled')
    .forEach((inv) => {
      map.set(String(inv.id), {
        value: String(inv.id),
        number: inv.supplier_invoice_number,
        label: `${inv.supplier_invoice_number} — ${inv.supplier_name} (${formatImportCurrency(inv.grand_total, inv.currency_code)})`,
        supplier_id: inv.supplier_id,
        supplier_name: inv.supplier_name,
        amount: inv.grand_total,
        currency_id: inv.currency_id,
        currency_code: inv.currency_code
      });
    });
  seedAgentInvoicesFallback.forEach((f) => {
    if (!map.has(f.value)) map.set(f.value, f);
  });
  return Array.from(map.values());
}

export const clearingAgentOptions = [
  { value: '901', label: 'ESLSE Clearing & Transit Services' },
  { value: '902', label: 'MACCFA Freight Logistics PLC' },
  { value: '903', label: 'Abyssinia Customs Transit & Forwarding' }
];

export const commissionAgentOptions = [
  { value: '911', label: 'Addis Euro-Tech Commercial Agents PLC' },
  { value: '912', label: 'Horn Hospitality Equipment Representatives' }
];

export const insurerOptions = [
  { value: '921', label: 'Ethiopian Insurance Corporation (EIC)' },
  { value: '922', label: 'Nyala Insurance S.C.' },
  { value: '923', label: 'Awash Insurance Company S.C.' }
];

export const inlandTransporterOptions = [
  { value: '931', label: 'Modjo-Addis Heavy Haulage Fleet PLC' },
  { value: '932', label: 'Djibouti Corridor Multimodal Logistics' }
];

export const lcBankAccountOptions = [
  { value: '7001', label: 'CBE Corporate Foreign Trade LC Account — 100044109821' },
  { value: '7002', label: 'Awash Bank International Banking FX — 013044882100' },
  { value: '7003', label: 'Dashen Bank Trade Finance — 501299400112' }
];

export const destinationLocationOptions = [
  { value: '101', label: 'Addis HQ Central Equipment Warehouse' },
  { value: '102', label: 'Modjo Dry Port Bonded Staging' },
  { value: '103', label: 'Bole Cold-Chain Hub Store' }
];

// ─── Formatting & Semantic Badge Helpers ───

export function formatImportCurrency(amount: number, currencyCode = 'ETB'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currencyCode} ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatImportEnum(val: string | null | undefined): string {
  if (!val) return '—';
  return val
    .split('_')
    .map((w) =>
      ['lc', 'tt', 'cad', 'vat', 'nbe'].includes(w.toLowerCase())
        ? w.toUpperCase()
        : w.charAt(0).toUpperCase() + w.slice(1)
    )
    .join(' ');
}

export function shipmentStatusBadgeColor(status: ImportShipmentStatus): BadgeColor {
  switch (status) {
    case 'cleared':
    case 'received':
    case 'costed':
    case 'closed':
      return 'success';
    case 'in_transit':
    case 'shipped':
    case 'lc_opened':
      return 'indigo';
    case 'arrived':
    case 'under_clearance':
      return 'warning';
    case 'planned':
      return 'blue';
    case 'cancelled':
      return 'error';
  }
}

export function paymentModeBadgeColor(mode: ImportPaymentMode): BadgeColor {
  switch (mode) {
    case 'letter_of_credit':
      return 'indigo';
    case 'tt_advance':
      return 'blue';
    case 'cad':
      return 'purple';
    case 'franco_valuta':
      return 'warning';
    default:
      return 'primary';
  }
}

export function documentReviewBadgeColor(result: DocumentReviewResult): BadgeColor {
  switch (result) {
    case 'compliant':
      return 'success';
    case 'waived':
      return 'blue';
    case 'pending':
      return 'warning';
    case 'non_compliant':
    case 'returned':
      return 'error';
  }
}

export function chargeStatusBadgeColor(status: ImportChargeStatus): BadgeColor {
  switch (status) {
    case 'allocated':
    case 'approved':
      return 'success';
    case 'actual':
      return 'blue';
    case 'estimated':
      return 'warning';
    case 'disputed':
    case 'cancelled':
      return 'error';
  }
}

export function lcAmendmentStatusBadgeColor(status: LcAmendmentStatus): BadgeColor {
  switch (status) {
    case 'approved_by_bank':
      return 'success';
    case 'requested':
      return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
  }
}

// ─── Seed Store (Exact SQL Examples: IMP-2026-031, IMP-2026-032, IMP-2026-033) ───

export const importShipmentsStore = ref<ImportShipmentRecord[]>([
  {
    id: 31,
    uuid: 'imp-uuid-31',
    shipment_number: 'IMP-2026-031',
    letter_of_credit_number: '4410/26',
    letter_of_credit_date: '2026-08-05',
    letter_of_credit_expiry: '2026-11-30',
    letter_of_credit_amount: 14200,
    latest_shipment_date: '2026-09-25',
    insurance_policy_number: 'EIC-MAR-2026-7712',
    insured_value: 15620,
    container_numbers: ['MSCU1234567'],
    vessel_or_flight: 'MSC GULSUN V.412E',
    port_of_loading: 'Hamburg, Germany',
    port_of_discharge: 'Djibouti Port',
    final_destination: 'Modjo Dry Port',
    shipped_at: '2026-09-22',
    estimated_arrival_at: '2026-10-12',
    actual_arrival_at: null,
    customs_cleared_at: null,
    gross_weight: 2840,
    net_weight: 2510,
    volume_cbm: 14.5,
    goods_value_fob: 14200,
    exchange_rate: 71.42,
    demurrage_days: 0,
    notes:
      'Priority commercial kitchen equipment shipment via Djibouti-Modjo multimodal corridor. Original Bill of Lading and EUR1 Certificate of Origin dispatched by DHL from Hamburg.',
    shipment_mode: 'sea',
    payment_mode: 'letter_of_credit',
    incoterm: 'fob',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    supplier_id: 801,
    supplier_name: 'Rational AG Commercial Kitchens (Germany)',
    clearing_agent_supplier_id: 901,
    clearing_agent_name: 'ESLSE Clearing & Transit Services',
    commission_agent_supplier_id: 911,
    commission_agent_name: 'Addis Euro-Tech Commercial Agents PLC',
    insurer_supplier_id: 921,
    insurer_name: 'Ethiopian Insurance Corporation (EIC)',
    inland_transporter_supplier_id: 931,
    inland_transporter_name: 'Modjo-Addis Heavy Haulage Fleet PLC',
    currency_id: 2,
    currency_code: 'USD',
    lc_bank_account_id: 7001,
    lc_bank_account_name: 'CBE Corporate Foreign Trade LC Account — 100044109821',
    location_id: 101,
    location_name: 'Addis HQ Central Equipment Warehouse',
    landed_cost_id: null,
    landed_cost_ref: null,
    document_id: 9501,
    document_code: 'DOC-IMP-031',
    status: 'in_transit',
    orders: [
      {
        id: 1,
        import_shipment_id: 31,
        purchase_order_id: 501,
        purchase_order_number: 'PO-2026-501',
        po_fob_value: 14200,
        po_currency_code: 'USD',
        po_description: 'iCombi Pro 20-Tray Convection Ovens & Steam Generators',
        state: 'active'
      }
    ],
    documents: [
      {
        id: 1,
        reference_number: 'NBE-2026-77812',
        issued_at: '2026-08-03',
        expires_at: '2026-12-03',
        received_at: '2026-08-04',
        is_mandatory: true,
        is_original_received: true,
        verified_at: '2026-08-05T10:15:00Z',
        remarks: 'Original NBE foreign exchange permit authenticated by CBE.',
        document_type: 'bank_permit',
        review_result: 'compliant',
        import_shipment_id: 31,
        document_attachment_id: 9501,
        document_attachment_name: 'NBE-2026-77812.pdf',
        verified_by: 'Marta Tadesse (Procurement Director)',
        state: 'active'
      },
      {
        id: 2,
        reference_number: 'MSCU-4471029',
        issued_at: '2026-09-22',
        expires_at: null,
        received_at: null,
        is_mandatory: true,
        is_original_received: false,
        verified_at: null,
        remarks: 'Scanned copy received; awaiting 3/3 original Bill of Lading via bank channel.',
        document_type: 'bill_of_lading',
        review_result: 'pending',
        import_shipment_id: 31,
        document_attachment_id: null,
        document_attachment_name: null,
        verified_by: null,
        state: 'active'
      },
      {
        id: 3,
        reference_number: 'EUR1-99213',
        issued_at: '2026-09-20',
        expires_at: null,
        received_at: null,
        is_mandatory: true,
        is_original_received: false,
        verified_at: null,
        remarks: 'Chamber-stamped original in transit with shipping documents.',
        document_type: 'certificate_of_origin',
        review_result: 'pending',
        import_shipment_id: 31,
        document_attachment_id: null,
        document_attachment_name: null,
        verified_by: null,
        state: 'active'
      }
    ],
    charges: [
      {
        id: 1,
        description: 'ERCA Customs Duty Assessment (15%)',
        charge_amount: 213400,
        charge_currency_amount: null,
        exchange_rate: null,
        base_amount: 213400,
        is_recoverable: false,
        is_allocatable: true,
        incurred_at: '2026-10-02',
        reference_number: 'ERCA-ASS-2026-441',
        charge_type: 'customs_duty',
        allocation_basis: 'value',
        import_shipment_id: 31,
        purchase_order_id: 501,
        purchase_order_number: 'PO-2026-501',
        supplier_invoice_reference_id: 8801,
        supplier_invoice_number: 'INV-ERCA-2026-441',
        supplier_id: 901,
        supplier_name: 'ESLSE Clearing & Transit Services',
        currency_id: 1,
        currency_code: 'ETB',
        tax_rate_id: 1,
        tax_rate_label: 'Customs Duty 15%',
        landed_cost_allocation_line_id: null,
        document_attachment_id: null,
        status: 'actual',
        state: 'active'
      },
      {
        id: 2,
        description: 'Import VAT (15% Recoverable — Excluded from Stock Capitalisation)',
        charge_amount: 182000,
        charge_currency_amount: null,
        exchange_rate: null,
        base_amount: 182000,
        is_recoverable: true,
        is_allocatable: false,
        incurred_at: '2026-10-02',
        reference_number: 'ERCA-VAT-2026-441',
        charge_type: 'vat_on_import',
        allocation_basis: 'value',
        import_shipment_id: 31,
        purchase_order_id: 501,
        purchase_order_number: 'PO-2026-501',
        supplier_invoice_reference_id: 8801,
        supplier_invoice_number: 'INV-ERCA-2026-441',
        supplier_id: 901,
        supplier_name: 'ESLSE Clearing & Transit Services',
        currency_id: 1,
        currency_code: 'ETB',
        tax_rate_id: 2,
        tax_rate_label: 'Import VAT 15% (Recoverable)',
        landed_cost_allocation_line_id: null,
        document_attachment_id: null,
        status: 'actual',
        state: 'active'
      },
      {
        id: 3,
        description: 'Djibouti & Modjo Dry Port Terminal Handling (Estimated)',
        charge_amount: 41000,
        charge_currency_amount: null,
        exchange_rate: null,
        base_amount: 41000,
        is_recoverable: false,
        is_allocatable: true,
        incurred_at: '2026-10-08',
        reference_number: 'EST-ESLSE-031',
        charge_type: 'port_handling',
        allocation_basis: 'value',
        import_shipment_id: 31,
        purchase_order_id: null,
        purchase_order_number: null,
        supplier_invoice_reference_id: null,
        supplier_invoice_number: null,
        supplier_id: 901,
        supplier_name: 'ESLSE Clearing & Transit Services',
        currency_id: 1,
        currency_code: 'ETB',
        tax_rate_id: null,
        tax_rate_label: null,
        landed_cost_allocation_line_id: null,
        document_attachment_id: null,
        status: 'estimated',
        state: 'active'
      }
    ],
    lc_amendments: [
      {
        id: 1,
        amendment_number: 1,
        requested_at: '2026-09-02',
        bank_reference: 'CBE/AMD/4410-01',
        previous_expiry: null,
        new_expiry: null,
        previous_latest_shipment_date: '2026-09-10',
        new_latest_shipment_date: '2026-09-25',
        new_expected_arrival_at: '2026-10-12',
        previous_amount: null,
        new_amount: null,
        bank_charge: 2850,
        reason: 'Factory testing required 15-day extension on latest shipment date.',
        supplier_accepted_at: '2026-09-05T09:00:00Z',
        amendment_type: 'shipment_date',
        import_shipment_id: 31,
        document_attachment_id: null,
        status: 'approved_by_bank',
        state: 'active'
      },
      {
        id: 2,
        amendment_number: 2,
        requested_at: '2026-10-01',
        bank_reference: 'CBE/AMD/4410-02',
        previous_expiry: '2026-10-31',
        new_expiry: '2026-11-30',
        previous_latest_shipment_date: null,
        new_latest_shipment_date: null,
        new_expected_arrival_at: null,
        previous_amount: null,
        new_amount: null,
        bank_charge: 1900,
        reason: 'Extended LC expiry by 30 days to cover document presentation window.',
        supplier_accepted_at: '2026-10-03T11:30:00Z',
        amendment_type: 'expiry_extension',
        import_shipment_id: 31,
        document_attachment_id: null,
        status: 'approved_by_bank',
        state: 'active'
      },
      {
        id: 3,
        amendment_number: 3,
        requested_at: '2026-10-10',
        bank_reference: 'CBE/AMD/4410-03',
        previous_expiry: null,
        new_expiry: null,
        previous_latest_shipment_date: null,
        new_latest_shipment_date: null,
        new_expected_arrival_at: null,
        previous_amount: null,
        new_amount: null,
        bank_charge: 950,
        reason: 'Allow third-party packing list endorsement under LC document clauses.',
        supplier_accepted_at: null,
        amendment_type: 'documents',
        import_shipment_id: 31,
        document_attachment_id: null,
        status: 'requested',
        state: 'active'
      }
    ],
    approvals: [
      {
        step_order: 1,
        step_name: 'LC Opening & NBE Permit Authorization',
        approver_name: 'Marta Tadesse',
        approver_role: 'Procurement Director',
        status: 'approved',
        decided_at: '2026-08-05 10:15',
        comment: 'LC 4410/26 and NBE permit verified.'
      },
      {
        step_order: 2,
        step_name: 'Customs Clearance & Original Docs Verification',
        approver_name: 'Dawit Bekele',
        approver_role: 'Import & Logistics Lead',
        status: 'pending',
        comment: 'Awaiting original B/L and EUR1 certificate before clearance.'
      }
    ],
    state: 'active'
  },
  {
    id: 32,
    uuid: 'imp-uuid-32',
    shipment_number: 'IMP-2026-032',
    letter_of_credit_number: null,
    letter_of_credit_date: null,
    letter_of_credit_expiry: null,
    letter_of_credit_amount: null,
    latest_shipment_date: null,
    insurance_policy_number: 'NYALA-AIR-2026-118',
    insured_value: 1375,
    container_numbers: [],
    vessel_or_flight: 'ET-3727 CARGO',
    port_of_loading: 'Milan Malpensa (MXP)',
    port_of_discharge: 'Addis Ababa Bole Cargo (ADD)',
    final_destination: 'Bole Cold-Chain Hub Store',
    shipped_at: '2026-11-16',
    estimated_arrival_at: '2026-11-20',
    actual_arrival_at: null,
    customs_cleared_at: null,
    gross_weight: 145,
    net_weight: 128,
    volume_cbm: 0.85,
    goods_value_fob: 1250,
    exchange_rate: 72.15,
    demurrage_days: 0,
    notes: 'Urgent air freight partial shipment of blast chiller control boards under PO-2026-562.',
    shipment_mode: 'air',
    payment_mode: 'tt_advance',
    incoterm: 'cif',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    supplier_id: 802,
    supplier_name: 'Electrolux Professional S.p.A. (Italy)',
    clearing_agent_supplier_id: 902,
    clearing_agent_name: 'MACCFA Freight Logistics PLC',
    commission_agent_supplier_id: null,
    commission_agent_name: null,
    insurer_supplier_id: 922,
    insurer_name: 'Nyala Insurance S.C.',
    inland_transporter_supplier_id: null,
    inland_transporter_name: null,
    currency_id: 2,
    currency_code: 'USD',
    lc_bank_account_id: 7002,
    lc_bank_account_name: 'Awash Bank International Banking FX — 013044882100',
    location_id: 103,
    location_name: 'Bole Cold-Chain Hub Store',
    landed_cost_id: null,
    landed_cost_ref: null,
    document_id: 9502,
    document_code: 'DOC-IMP-032',
    status: 'shipped',
    orders: [
      {
        id: 2,
        import_shipment_id: 32,
        purchase_order_id: 562,
        purchase_order_number: 'PO-2026-562',
        po_fob_value: 1250,
        po_currency_code: 'USD',
        po_description: 'Blast Chiller Control Boards (Partial Shipment 1 of 2)',
        state: 'active'
      }
    ],
    documents: [
      {
        id: 4,
        reference_number: 'AWB-071-8841209',
        issued_at: '2026-11-16',
        expires_at: null,
        received_at: '2026-11-17',
        is_mandatory: true,
        is_original_received: true,
        verified_at: '2026-11-17T14:20:00Z',
        remarks: 'Master Airway Bill verified at Ethiopian Cargo desk.',
        document_type: 'airway_bill',
        review_result: 'compliant',
        import_shipment_id: 32,
        document_attachment_id: 9502,
        document_attachment_name: 'AWB-071-8841209.pdf',
        verified_by: 'Marta Tadesse (Procurement Director)',
        state: 'active'
      },
      {
        id: 5,
        reference_number: 'CI-ELX-2026-881',
        issued_at: '2026-11-15',
        expires_at: null,
        received_at: '2026-11-17',
        is_mandatory: true,
        is_original_received: true,
        verified_at: '2026-11-17T14:25:00Z',
        remarks: 'Original signed commercial invoice matches TT payment.',
        document_type: 'commercial_invoice',
        review_result: 'compliant',
        import_shipment_id: 32,
        document_attachment_id: null,
        document_attachment_name: null,
        verified_by: 'Marta Tadesse (Procurement Director)',
        state: 'active'
      }
    ],
    charges: [
      {
        id: 4,
        description: 'Ethiopian Airlines Cargo Freight (MXP → ADD)',
        charge_amount: 64000,
        charge_currency_amount: null,
        exchange_rate: null,
        base_amount: 64000,
        is_recoverable: false,
        is_allocatable: true,
        incurred_at: '2026-11-16',
        reference_number: 'ET-CARGO-8841',
        charge_type: 'freight',
        allocation_basis: 'weight',
        import_shipment_id: 32,
        purchase_order_id: 562,
        purchase_order_number: 'PO-2026-562',
        supplier_invoice_reference_id: 8803,
        supplier_invoice_number: 'INV-MACCFA-2026-102',
        supplier_id: 902,
        supplier_name: 'MACCFA Freight Logistics PLC',
        currency_id: 1,
        currency_code: 'ETB',
        tax_rate_id: null,
        tax_rate_label: null,
        landed_cost_allocation_line_id: null,
        document_attachment_id: null,
        status: 'actual',
        state: 'active'
      }
    ],
    lc_amendments: [],
    approvals: [
      {
        step_order: 1,
        step_name: 'TT Advance Payment & Airway Bill Clearance',
        approver_name: 'Marta Tadesse',
        approver_role: 'Procurement Director',
        status: 'approved',
        decided_at: '2026-11-17 14:25',
        comment: 'Original AWB and commercial invoice verified.'
      }
    ],
    state: 'active'
  },
  {
    id: 33,
    uuid: 'imp-uuid-33',
    shipment_number: 'IMP-2026-033',
    letter_of_credit_number: '4472/26',
    letter_of_credit_date: '2026-10-18',
    letter_of_credit_expiry: '2027-01-15',
    letter_of_credit_amount: 2400,
    latest_shipment_date: '2026-11-25',
    insurance_policy_number: null,
    insured_value: null,
    container_numbers: [],
    vessel_or_flight: null,
    port_of_loading: 'Genoa, Italy',
    port_of_discharge: 'Djibouti Port',
    final_destination: 'Modjo Dry Port',
    shipped_at: null,
    estimated_arrival_at: '2026-12-05',
    actual_arrival_at: null,
    customs_cleared_at: null,
    gross_weight: 620,
    net_weight: 540,
    volume_cbm: 3.2,
    goods_value_fob: 2400,
    exchange_rate: null,
    demurrage_days: 0,
    notes: 'Second split shipment for PO-2026-562 heavy compressor units; awaiting vessel booking.',
    shipment_mode: 'sea',
    payment_mode: 'letter_of_credit',
    incoterm: 'fob',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    supplier_id: 802,
    supplier_name: 'Electrolux Professional S.p.A. (Italy)',
    clearing_agent_supplier_id: 901,
    clearing_agent_name: 'ESLSE Clearing & Transit Services',
    commission_agent_supplier_id: null,
    commission_agent_name: null,
    insurer_supplier_id: null,
    insurer_name: null,
    inland_transporter_supplier_id: null,
    inland_transporter_name: null,
    currency_id: 2,
    currency_code: 'USD',
    lc_bank_account_id: 7001,
    lc_bank_account_name: 'CBE Corporate Foreign Trade LC Account — 100044109821',
    location_id: 103,
    location_name: 'Bole Cold-Chain Hub Store',
    landed_cost_id: null,
    landed_cost_ref: null,
    document_id: 9503,
    document_code: 'DOC-IMP-033',
    status: 'planned',
    orders: [
      {
        id: 3,
        import_shipment_id: 33,
        purchase_order_id: 562,
        purchase_order_number: 'PO-2026-562',
        po_fob_value: 2400,
        po_currency_code: 'USD',
        po_description: 'Blast Chiller Spare Compressors (Partial Shipment 2 of 2)',
        state: 'active'
      }
    ],
    documents: [
      {
        id: 6,
        reference_number: 'NBE-2026-79104',
        issued_at: '2026-10-16',
        expires_at: '2027-01-16',
        received_at: '2026-10-18',
        is_mandatory: true,
        is_original_received: true,
        verified_at: '2026-10-18T09:10:00Z',
        remarks: 'Bank permit opened alongside LC 4472/26.',
        document_type: 'bank_permit',
        review_result: 'compliant',
        import_shipment_id: 33,
        document_attachment_id: 9503,
        document_attachment_name: 'NBE-2026-79104.pdf',
        verified_by: 'Marta Tadesse (Procurement Director)',
        state: 'active'
      }
    ],
    charges: [],
    lc_amendments: [],
    approvals: [
      {
        step_order: 1,
        step_name: 'Import Shipment Plan & LC Opening Approval',
        approver_name: 'Marta Tadesse',
        approver_role: 'Procurement Director',
        status: 'pending',
        comment: 'Pending approval to open LC and book vessel.'
      }
    ],
    state: 'active'
  }
]);

// ─── Derived Financial & Allocation Calculators ───

export interface ShipmentLandedSummary {
  fobInBirr: number;
  allocatableChargesBirr: number;
  recoverableTaxBirr: number;
  estimatedChargesBirr: number;
  actualChargesBirr: number;
  totalChargesBirr: number;
  totalLandedCostBirr: number;
  blockingMandatoryDocs: ImportDocumentRecord[];
}

export function computeShipmentLandedSummary(s: ImportShipmentRecord): ShipmentLandedSummary {
  const rate = s.exchange_rate ?? 0;
  const fobInBirr = Number((s.goods_value_fob * rate).toFixed(2));

  const activeCharges = s.charges.filter((c) => c.status !== 'cancelled' && c.state === 'active');
  const allocatableChargesBirr = Number(
    activeCharges
      .filter((c) => c.is_allocatable && !c.is_recoverable)
      .reduce((sum, c) => sum + c.base_amount, 0)
      .toFixed(2)
  );
  const recoverableTaxBirr = Number(
    activeCharges
      .filter((c) => c.is_recoverable)
      .reduce((sum, c) => sum + c.base_amount, 0)
      .toFixed(2)
  );
  const estimatedChargesBirr = Number(
    activeCharges
      .filter((c) => c.status === 'estimated')
      .reduce((sum, c) => sum + c.base_amount, 0)
      .toFixed(2)
  );
  const actualChargesBirr = Number(
    activeCharges
      .filter((c) => c.status === 'actual' || c.status === 'approved' || c.status === 'allocated')
      .reduce((sum, c) => sum + c.base_amount, 0)
      .toFixed(2)
  );
  const totalChargesBirr = Number((allocatableChargesBirr + recoverableTaxBirr).toFixed(2));

  // SQL CHECK (procurement-v4.sql:3191): cannot reach cleared while a mandatory row is not compliant+original or waived
  const blockingMandatoryDocs = s.documents.filter(
    (d) =>
      d.state === 'active' &&
      d.is_mandatory &&
      !(
        d.review_result === 'waived' ||
        (d.review_result === 'compliant' && d.is_original_received)
      )
  );

  return {
    fobInBirr,
    allocatableChargesBirr,
    recoverableTaxBirr,
    estimatedChargesBirr,
    actualChargesBirr,
    totalChargesBirr,
    totalLandedCostBirr: Number((fobInBirr + allocatableChargesBirr).toFixed(2)),
    blockingMandatoryDocs
  };
}

export interface DerivedPoAllocation {
  order: ImportShipmentOrderRecord;
  sharePercent: number;
  allocatedChargesBirr: number;
}

/** Derived proportional PO share & allocatable charge split (pure UI preview; AMS owns actual posting) */
export function getShipmentOrderAllocations(s: ImportShipmentRecord): DerivedPoAllocation[] {
  const summary = computeShipmentLandedSummary(s);
  const totalFob = s.orders.reduce((sum, o) => sum + Number(o.po_fob_value || 0), 0);
  if (s.orders.length === 0) return [];

  return s.orders.map((order) => {
    const sharePercent =
      totalFob > 0
        ? Number(((Number(order.po_fob_value || 0) / totalFob) * 100).toFixed(2))
        : Number((100 / s.orders.length).toFixed(2));
    const allocatedChargesBirr = Number(
      ((summary.allocatableChargesBirr * sharePercent) / 100).toFixed(2)
    );
    return { order, sharePercent, allocatedChargesBirr };
  });
}

// ─── Domain Actions & Guardrails (Pattern A + procurement-v4.sql) ───

export function generateNextShipmentNumber(): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const s of importShipmentsStore.value) {
    const match = s.shipment_number.match(/(\d+)$/);
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `IMP-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export function decideShipmentApproval(
  shipmentId: number,
  decision: 'approved' | 'rejected' | 'returned',
  remark: string,
  actor = 'Marta Tadesse'
): { ok: boolean; message: string } {
  const shipment = importShipmentsStore.value.find((s) => s.id === shipmentId);
  if (!shipment) return { ok: false, message: 'Shipment not found.' };
  if (shipment.state !== 'active') {
    return { ok: false, message: 'Inactive import shipments cannot be processed in workflow.' };
  }
  if (shipment.status !== 'planned') {
    return { ok: false, message: 'Only Planned shipments can be decided via initial approval workflow.' };
  }
  if ((decision === 'returned' || decision === 'rejected') && !remark.trim()) {
    return {
      ok: false,
      message:
        decision === 'returned'
          ? 'Please enter a remark explaining what needs revision.'
          : 'Please enter a mandatory reason before cancelling this shipment.'
    };
  }

  const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
  if (decision === 'approved') {
    shipment.status =
      shipment.payment_mode === 'letter_of_credit' ? 'lc_opened' : 'shipped';
    if (shipment.status === 'shipped' && !shipment.shipped_at) {
      shipment.shipped_at = new Date().toISOString().slice(0, 10);
    }
  } else if (decision === 'rejected') {
    shipment.status = 'cancelled';
  }

  const pendingStep = shipment.approvals.find((a) => a.status === 'pending');
  if (pendingStep && decision !== 'returned') {
    pendingStep.status = decision;
    pendingStep.step_name =
      decision === 'approved'
        ? `Workflow Approved (${formatImportEnum(shipment.status)})`
        : 'Import Shipment Cancelled';
    pendingStep.approver_name = actor;
    pendingStep.decided_at = nowStr;
    pendingStep.comment = remark.trim() || `Recorded decision: ${decision}.`;
  } else {
    shipment.approvals.push({
      step_order: shipment.approvals.length + 1,
      step_name:
        decision === 'returned'
          ? 'Returned for Shipment Revision'
          : decision === 'approved'
            ? `Workflow Approved (${formatImportEnum(shipment.status)})`
            : `Workflow ${formatImportEnum(decision)}`,
      approver_name: actor,
      approver_role: 'Procurement Director',
      status: decision,
      decided_at: nowStr,
      comment: remark.trim() || `Recorded decision: ${decision}.`
    });
  }

  return {
    ok: true,
    message: `${shipment.shipment_number} updated to ${formatImportEnum(shipment.status)}.`
  };
}

export function verifyImportDocument(payload: {
  shipmentId: number;
  documentId: number;
  referenceNumber: string;
  isOriginalReceived: boolean;
  reviewResult: DocumentReviewResult;
  remarks: string;
  actor?: string;
}): { ok: boolean; message: string } {
  const shipment = importShipmentsStore.value.find((s) => s.id === payload.shipmentId);
  if (!shipment) return { ok: false, message: 'Shipment not found.' };
  if (shipment.state !== 'active') {
    return { ok: false, message: 'Inactive shipments cannot verify documents.' };
  }
  if (['closed', 'cancelled'].includes(shipment.status)) {
    return { ok: false, message: 'Documents cannot be verified on closed or cancelled shipments.' };
  }
  const doc = shipment.documents.find((d) => d.id === payload.documentId);
  if (!doc) return { ok: false, message: 'Document row not found.' };

  if (payload.reviewResult === 'compliant' && !payload.isOriginalReceived) {
    return {
      ok: false,
      message: 'A scan does not clear customs: confirm Original Received before marking Compliant.'
    };
  }

  const nowIso = new Date().toISOString();
  doc.reference_number = payload.referenceNumber.trim() || doc.reference_number;
  doc.is_original_received = payload.isOriginalReceived;
  if (payload.isOriginalReceived && !doc.received_at) {
    doc.received_at = nowIso.slice(0, 10);
  }
  doc.review_result = payload.reviewResult;
  doc.remarks = payload.remarks.trim() || null;
  doc.verified_at = nowIso;
  doc.verified_by = payload.actor || 'Marta Tadesse (Procurement Director)';

  return {
    ok: true,
    message: `${formatImportEnum(doc.document_type)} updated to ${formatImportEnum(doc.review_result)}.`
  };
}

export function addOrActualizeImportCharge(payload: {
  shipmentId: number;
  chargeId?: number | null;
  chargeType: ImportChargeType;
  description: string;
  chargeAmount: number;
  currencyId: number;
  exchangeRate: number | null;
  isRecoverable: boolean;
  isAllocatable: boolean;
  allocationBasis: ChargeAllocationBasis;
  incurredAt: string;
  referenceNumber: string;
  supplierId: number | null;
  supplierInvoiceReferenceId: number | null;
  status: ImportChargeStatus;
}): { ok: boolean; message: string } {
  const shipment = importShipmentsStore.value.find((s) => s.id === payload.shipmentId);
  if (!shipment) return { ok: false, message: 'Shipment not found.' };
  if (shipment.state !== 'active') {
    return { ok: false, message: 'Inactive shipments cannot record or actualize charges.' };
  }
  if (['costed', 'closed', 'cancelled'].includes(shipment.status)) {
    return { ok: false, message: 'Import charges are locked after landed cost handover or closure.' };
  }
  if (!payload.description.trim()) return { ok: false, message: 'Charge description is required.' };
  if (payload.chargeAmount <= 0) return { ok: false, message: 'Charge amount must be positive.' };
  if (payload.status === 'allocated') {
    return { ok: false, message: 'Allocated status is owned by Accounting upon Landed Cost Handover.' };
  }

  const curOpt = getLiveCurrencyOptions().find((c) => c.value === String(payload.currencyId));
  const curCode = curOpt ? curOpt.code : 'ETB';
  const effectiveRate = curCode === 'ETB' ? null : (payload.exchangeRate || shipment.exchange_rate || 1);
  if (curCode !== 'ETB' && (!effectiveRate || effectiveRate <= 0)) {
    return { ok: false, message: 'Provide a valid Exchange Rate (ETB) for foreign-currency charges.' };
  }
  const baseAmount = Number(
    (curCode === 'ETB' ? payload.chargeAmount : payload.chargeAmount * (effectiveRate || 1)).toFixed(2)
  );
  const invOpt = getLiveAgentInvoiceOptions().find(
    (i) => i.value === String(payload.supplierInvoiceReferenceId)
  );
  const supOpt = [...clearingAgentOptions, ...insurerOptions, ...inlandTransporterOptions].find(
    (s) => s.value === String(payload.supplierId)
  );

  // Enforce SQL rule: recoverable tax (import VAT) is NEVER capitalised (is_allocatable = false)
  const finalRecoverable = payload.isRecoverable || isRecoverableChargeType(payload.chargeType);
  const finalAllocatable = finalRecoverable ? false : payload.isAllocatable;

  if (payload.chargeId) {
    const existing = shipment.charges.find((c) => c.id === payload.chargeId);
    if (!existing) return { ok: false, message: 'Charge not found.' };
    if (existing.landed_cost_allocation_line_id !== null || existing.status === 'allocated') {
      return { ok: false, message: 'Allocated charges are locked by Accounting and cannot be edited.' };
    }
    existing.charge_type = payload.chargeType;
    existing.description = payload.description.trim();
    existing.charge_amount = payload.chargeAmount;
    existing.currency_id = payload.currencyId;
    existing.currency_code = curCode;
    existing.exchange_rate = effectiveRate;
    existing.base_amount = baseAmount;
    existing.is_recoverable = finalRecoverable;
    existing.is_allocatable = finalAllocatable;
    existing.allocation_basis = payload.allocationBasis;
    existing.incurred_at = payload.incurredAt;
    existing.reference_number = payload.referenceNumber.trim() || null;
    existing.supplier_id = payload.supplierId;
    existing.supplier_name = supOpt ? supOpt.label : existing.supplier_name;
    existing.supplier_invoice_reference_id = payload.supplierInvoiceReferenceId;
    existing.supplier_invoice_number = invOpt ? invOpt.number : existing.supplier_invoice_number;
    existing.status = payload.status;
    return {
      ok: true,
      message: `Updated ${formatImportEnum(existing.charge_type)} to ${formatImportEnum(existing.status)}.`
    };
  }

  shipment.charges.push({
    id: Date.now(),
    description: payload.description.trim(),
    charge_amount: payload.chargeAmount,
    charge_currency_amount: curCode === shipment.currency_code ? payload.chargeAmount : null,
    exchange_rate: effectiveRate,
    base_amount: baseAmount,
    is_recoverable: finalRecoverable,
    is_allocatable: finalAllocatable,
    incurred_at: payload.incurredAt,
    reference_number: payload.referenceNumber.trim() || null,
    charge_type: payload.chargeType,
    allocation_basis: payload.allocationBasis,
    import_shipment_id: shipment.id,
    purchase_order_id: shipment.orders.length === 1 ? shipment.orders[0].purchase_order_id : null,
    purchase_order_number: shipment.orders.length === 1 ? shipment.orders[0].purchase_order_number : null,
    supplier_invoice_reference_id: payload.supplierInvoiceReferenceId,
    supplier_invoice_number: invOpt ? invOpt.number : null,
    supplier_id: payload.supplierId,
    supplier_name: supOpt ? supOpt.label : null,
    currency_id: payload.currencyId,
    currency_code: curCode,
    tax_rate_id: null,
    tax_rate_label: null,
    landed_cost_allocation_line_id: null,
    document_attachment_id: null,
    status: payload.status,
    state: 'active'
  });

  return {
    ok: true,
    message: `Recorded ${formatImportEnum(payload.chargeType)} (${formatImportCurrency(baseAmount, 'ETB')}).`
  };
}

function applyApprovedLcAmendmentToShipment(
  shipment: ImportShipmentRecord,
  record: ImportLcAmendmentRecord
) {
  if (record.new_expiry) shipment.letter_of_credit_expiry = record.new_expiry;
  if (record.new_latest_shipment_date) {
    shipment.latest_shipment_date = record.new_latest_shipment_date;
  }
  if (record.new_expected_arrival_at) {
    shipment.estimated_arrival_at = record.new_expected_arrival_at;
  }
  if (record.new_amount !== null) shipment.letter_of_credit_amount = record.new_amount;
  if (record.bank_charge > 0) {
    shipment.charges.push({
      id: Date.now() + 1,
      description: `LC Amendment #${record.amendment_number} Bank Fee (${formatImportEnum(record.amendment_type)})`,
      charge_amount: record.bank_charge,
      charge_currency_amount: null,
      exchange_rate: null,
      base_amount: record.bank_charge,
      is_recoverable: false,
      is_allocatable: true,
      incurred_at: record.requested_at,
      reference_number: record.bank_reference,
      charge_type: 'bank_charge',
      allocation_basis: 'value',
      import_shipment_id: shipment.id,
      purchase_order_id: null,
      supplier_invoice_reference_id: null,
      supplier_id: null,
      supplier_name: shipment.lc_bank_account_name || 'Issuing Bank',
      currency_id: 1,
      currency_code: 'ETB',
      tax_rate_id: null,
      landed_cost_allocation_line_id: null,
      document_attachment_id: null,
      status: 'actual',
      state: 'active'
    });
  }
}

export function recordLcAmendment(payload: {
  shipmentId: number;
  amendmentType: LcAmendmentType;
  requestedAt: string;
  bankReference: string;
  newExpiry: string | null;
  newLatestShipmentDate: string | null;
  newExpectedArrivalAt: string | null;
  newAmount: number | null;
  bankCharge: number;
  reason: string;
  status: LcAmendmentStatus;
}): { ok: boolean; message: string } {
  const shipment = importShipmentsStore.value.find((s) => s.id === payload.shipmentId);
  if (!shipment) return { ok: false, message: 'Shipment not found.' };
  if (shipment.state !== 'active') {
    return { ok: false, message: 'Inactive shipments cannot record LC amendments.' };
  }
  if (shipment.payment_mode !== 'letter_of_credit') {
    return { ok: false, message: 'LC amendments apply only to Letter of Credit shipments.' };
  }
  if (['closed', 'cancelled'].includes(shipment.status)) {
    return { ok: false, message: 'Cannot record LC amendments on closed or cancelled shipments.' };
  }
  if (!payload.reason.trim()) return { ok: false, message: 'Amendment reason is required.' };

  const nextNo = shipment.lc_amendments.length + 1;
  const record: ImportLcAmendmentRecord = {
    id: Date.now(),
    amendment_number: nextNo,
    requested_at: payload.requestedAt,
    bank_reference: payload.bankReference.trim() || null,
    previous_expiry: shipment.letter_of_credit_expiry,
    new_expiry: payload.newExpiry || null,
    previous_latest_shipment_date: shipment.latest_shipment_date,
    new_latest_shipment_date: payload.newLatestShipmentDate || null,
    new_expected_arrival_at: payload.newExpectedArrivalAt || null,
    previous_amount: shipment.letter_of_credit_amount,
    new_amount: payload.newAmount,
    bank_charge: payload.bankCharge || 0,
    reason: payload.reason.trim(),
    supplier_accepted_at: payload.status === 'approved_by_bank' ? new Date().toISOString() : null,
    amendment_type: payload.amendmentType,
    import_shipment_id: shipment.id,
    document_attachment_id: null,
    status: payload.status,
    state: 'active'
  };

  shipment.lc_amendments.unshift(record);

  if (payload.status === 'approved_by_bank') {
    applyApprovedLcAmendmentToShipment(shipment, record);
  }

  return {
    ok: true,
    message:
      payload.status === 'approved_by_bank'
        ? `LC Amendment #${nextNo} approved and applied to ${shipment.shipment_number}.`
        : `LC Amendment #${nextNo} requested.`
  };
}

export function approveOrRejectLcAmendment(
  shipmentId: number,
  amendmentId: number,
  approve: boolean
): { ok: boolean; message: string } {
  const shipment = importShipmentsStore.value.find((s) => s.id === shipmentId);
  if (!shipment) return { ok: false, message: 'Shipment not found.' };
  if (shipment.state !== 'active') {
    return { ok: false, message: 'Inactive shipments cannot approve or reject LC amendments.' };
  }
  const am = shipment.lc_amendments.find((a) => a.id === amendmentId);
  if (!am) return { ok: false, message: 'LC amendment not found.' };
  if (am.status !== 'requested') {
    return { ok: false, message: 'Only requested LC amendments can be approved or rejected.' };
  }

  if (approve) {
    am.status = 'approved_by_bank';
    am.supplier_accepted_at = new Date().toISOString();
    applyApprovedLcAmendmentToShipment(shipment, am);
    return { ok: true, message: `LC Amendment #${am.amendment_number} approved by bank and applied.` };
  }

  am.status = 'rejected';
  return { ok: true, message: `LC Amendment #${am.amendment_number} marked rejected.` };
}

export function advanceImportShipmentStatus(
  shipmentId: number,
  nextStatus: ImportShipmentStatus
): { ok: boolean; message: string } {
  const shipment = importShipmentsStore.value.find((s) => s.id === shipmentId);
  if (!shipment) return { ok: false, message: 'Shipment not found.' };
  if (shipment.state !== 'active') {
    return { ok: false, message: 'Inactive shipments cannot advance lifecycle milestones.' };
  }

  const today = new Date().toISOString().slice(0, 10);

  if ((nextStatus === 'shipped' || nextStatus === 'in_transit') && !shipment.shipped_at) {
    shipment.shipped_at = today;
  }

  if (nextStatus === 'cleared') {
    const summary = computeShipmentLandedSummary(shipment);
    if (summary.blockingMandatoryDocs.length > 0) {
      const names = summary.blockingMandatoryDocs
        .map((d) => formatImportEnum(d.document_type))
        .join(', ');
      return {
        ok: false,
        message: `Customs clearance blocked: mandatory original documents pending (${names}).`
      };
    }
    shipment.customs_cleared_at = today;
  }

  if (nextStatus === 'arrived' && !shipment.actual_arrival_at) {
    shipment.actual_arrival_at = today;
  }

  shipment.status = nextStatus;
  return {
    ok: true,
    message: `${shipment.shipment_number} updated to ${formatImportEnum(nextStatus)}.`
  };
}

export function handoverLandedCostToAccounting(
  shipmentId: number
): { ok: boolean; message: string } {
  const shipment = importShipmentsStore.value.find((s) => s.id === shipmentId);
  if (!shipment) return { ok: false, message: 'Shipment not found.' };
  if (shipment.state !== 'active') {
    return { ok: false, message: 'Inactive shipments cannot be handed over to Accounting.' };
  }
  if (shipment.landed_cost_id !== null) {
    return { ok: false, message: `Landed cost already handed over (${shipment.landed_cost_ref}).` };
  }
  if (!['cleared', 'received'].includes(shipment.status)) {
    return {
      ok: false,
      message: 'Shipment must be Customs Cleared or Received at Store before Accounting handover.'
    };
  }
  if (!shipment.exchange_rate || shipment.exchange_rate <= 0) {
    return {
      ok: false,
      message: 'Customs valuation exchange rate (ETB) must be frozen before Accounting handover.'
    };
  }
  const disputedCharges = shipment.charges.filter((c) => c.status === 'disputed');
  if (disputedCharges.length > 0) {
    return {
      ok: false,
      message: `Resolve ${disputedCharges.length} disputed import charge(s) before Accounting handover.`
    };
  }

  shipment.landed_cost_id = 9000 + shipment.id;
  shipment.landed_cost_ref = `LC-ACC-2026-0${shipment.id}`;
  for (const ch of shipment.charges) {
    if (ch.is_allocatable && !ch.is_recoverable && ch.status !== 'cancelled') {
      ch.status = 'allocated';
      ch.landed_cost_allocation_line_id = 50000 + ch.id;
    }
  }
  shipment.status = 'costed';

  return {
    ok: true,
    message: `Handed over to Accounting as ${shipment.landed_cost_ref}. Allocatable charges marked Allocated.`
  };
}
