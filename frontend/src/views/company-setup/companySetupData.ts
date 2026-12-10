import { ref } from 'vue';
import qmtLogoUrl from '../../assets/Logo.png';
import techLogoUrl from '../../assets/org-logo-tech.jpg';
import hospitalityLogoUrl from '../../assets/org-logo-hospitality.jpg';
import tradingLogoUrl from '../../assets/org-logo-trading.jpg';

export { qmtLogoUrl, techLogoUrl, hospitalityLogoUrl, tradingLogoUrl };

export type RecordState = 'active' | 'inactive';

export type EntityLevelKey =
  | 'business_group'
  | 'organization'
  | 'branch'
  | 'branch_shop';

export type EntityTabKey = EntityLevelKey | 'outlet';

export interface EntityTypeRecord {
  id: number;
  code: string;
  name: string;
  key: EntityLevelKey | 'outlet' | string;
  parent_id: number | null;
  icon: string;
  description: string;
  state: RecordState;
}

export interface CompanyEntityRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  abbreviation: string;
  entity_type_key: EntityLevelKey;
  parent_id: number | null;
  pos_type: 'retail' | 'hospitality' | 'mixed' | '';
  is_group: boolean;
  has_detail: boolean;
  state: RecordState;
  // EntityDetail fields
  legal_name: string;
  trade_name: string;
  legal_entity_type_id: string;
  date_established: string;
  tin: string;
  vat_reg_number: string;
  vat_reg_date: string;
  tax_center: string;
  email: string;
  phone: string;
  house_number: string;
  is_primary: boolean;
  logo_url: string;
  // Configuration (EntityCostingRule, EntityBaseCurrency, EntitySector, Geolocation)
  costing_rule: 'wac' | 'fifo';
  base_currency_id: string;
  sectors: string[];
  primary_sector: string;
  latitude: string;
  longitude: string;
}

export interface OutletRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  entity_id: number; // Parent Branch or Branch Shop
  default_location_name: string;
  pos_type: 'retail' | 'hospitality' | 'mixed' | '';
  state: RecordState;
}

export const posTypeOptions = [
  { value: 'retail', label: 'Retail' },
  { value: 'hospitality', label: 'Hospitality' },
  { value: 'mixed', label: 'Mixed' }
];

export const legalEntityTypeOptions = [
  { value: 'plc', label: 'Private Limited Company (PLC)' },
  { value: 'sc', label: 'Share Company (S.C.)' },
  { value: 'sole', label: 'Sole Proprietorship' },
  { value: 'ngo', label: 'Non-Governmental Organization (NGO)' },
  { value: 'gov', label: 'Public / Government Enterprise' }
];

export const costingRuleOptions = [
  { value: 'wac', label: 'Weighted Average (WAC)' },
  { value: 'fifo', label: 'First-In, First-Out (FIFO)' }
];

export const currencyOptions = [
  { value: 'ETB', label: 'Birr (ETB)' },
  { value: 'USD', label: 'US Dollar (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' }
];

export const taxCenterOptions = [
  { value: 'Large Taxpayers Office', label: 'Large Taxpayers Office' },
  { value: 'Bole Woreda', label: 'Bole Woreda' },
  { value: 'Kirkos Sub-City', label: 'Kirkos Sub-City' },
  { value: 'Yeka Sub-City', label: 'Yeka Sub-City' }
];

export const sectorOptions = [
  { value: 'Technology', label: 'Technology' },
  { value: 'Agriculture', label: 'Agriculture' },
  { value: 'Retail & Distribution', label: 'Retail & Distribution' },
  { value: 'Manufacturing', label: 'Manufacturing' },
  { value: 'Hospitality & Services', label: 'Hospitality & Services' }
];

export const entityIconOptions = [
  { value: 'Building2', label: 'Building (Group)' },
  { value: 'Layers', label: 'Layers (Organization)' },
  { value: 'GitBranch', label: 'Branch Node' },
  { value: 'Store', label: 'Storefront (Branch Shop)' },
  { value: 'Monitor', label: 'POS Terminal (Outlet)' }
];

export const entityTypesStore = ref<EntityTypeRecord[]>([
  {
    id: 1,
    code: 'BUG',
    name: 'Business Group',
    key: 'business_group',
    parent_id: null,
    icon: 'Building2',
    description: 'Top-level enterprise holding group governing all operating organizations.',
    state: 'active'
  },
  {
    id: 2,
    code: 'ORG',
    name: 'Organization',
    key: 'organization',
    parent_id: 1,
    icon: 'Layers',
    description: 'Legal operating company under a Business Group with independent tax & ledger settings.',
    state: 'active'
  },
  {
    id: 3,
    code: 'BRA',
    name: 'Branch',
    key: 'branch',
    parent_id: 2,
    icon: 'GitBranch',
    description: 'Regional or city operational branch under an Organization.',
    state: 'active'
  },
  {
    id: 4,
    code: 'SHP',
    name: 'Branch Shop',
    key: 'branch_shop',
    parent_id: 3,
    icon: 'Store',
    description: 'Retail or showroom storefront operating beneath a regional Branch.',
    state: 'active'
  },
  {
    id: 5,
    code: 'OUT',
    name: 'Outlet',
    key: 'outlet',
    parent_id: 4,
    icon: 'Monitor',
    description: 'Point-of-sale counter linked to a default stock location.',
    state: 'inactive'
  }
]);

export const entitiesStore = ref<CompanyEntityRecord[]>([
  {
    id: 101,
    uuid: 'ent-bg-001',
    code: 'QMT-BG-001',
    name: 'QMT Business Group',
    abbreviation: 'QMT',
    entity_type_key: 'business_group',
    parent_id: null,
    pos_type: 'retail',
    is_group: true,
    has_detail: true,
    state: 'active',
    legal_name: 'QMT Business Group PLC',
    trade_name: 'QMT Group',
    legal_entity_type_id: 'plc',
    date_established: '2015-04-12',
    tin: '00112548651',
    vat_reg_number: 'VAT-00-123',
    vat_reg_date: '2015-02-01',
    tax_center: 'Bole Woreda',
    email: 'office@qmt.com',
    phone: '+251 911 203 040',
    house_number: '523',
    is_primary: true,
    logo_url: qmtLogoUrl,
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Agriculture', 'Technology'],
    primary_sector: 'Technology',
    latitude: '9.0154848351',
    longitude: '38.2215'
  },
  {
    id: 201,
    uuid: 'ent-org-001',
    code: 'QMT-ORG-001',
    name: 'Qelem Meda',
    abbreviation: 'QM',
    entity_type_key: 'organization',
    parent_id: 101,
    pos_type: 'retail',
    is_group: true,
    has_detail: true,
    state: 'active',
    legal_name: 'Qelem Meda Technology PLC',
    trade_name: 'Qelem Meda',
    legal_entity_type_id: 'plc',
    date_established: '2019-06-10',
    tin: '00551982311',
    vat_reg_number: 'VAT-01-842',
    vat_reg_date: '2019-07-01',
    tax_center: 'Bole Woreda',
    email: 'office@qelemmeda.com',
    phone: '+251 911 450 220',
    house_number: '412',
    is_primary: true,
    logo_url: techLogoUrl,
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Technology', 'Retail & Distribution'],
    primary_sector: 'Technology',
    latitude: '8.9974',
    longitude: '38.7868'
  },
  {
    id: 202,
    uuid: 'ent-org-002',
    code: 'QMT-ORG-002',
    name: 'Qelem Hibr',
    abbreviation: 'QH',
    entity_type_key: 'organization',
    parent_id: 101,
    pos_type: 'hospitality',
    is_group: true,
    has_detail: true,
    state: 'active',
    legal_name: 'Qelem Hibr Hospitality PLC',
    trade_name: 'Qelem Hibr',
    legal_entity_type_id: 'plc',
    date_established: '2020-11-20',
    tin: '00612398400',
    vat_reg_number: 'VAT-02-119',
    vat_reg_date: '2020-12-01',
    tax_center: 'Kirkos Sub-City',
    email: 'contact@qelemhibr.com',
    phone: '+251 912 780 990',
    house_number: '218',
    is_primary: false,
    logo_url: hospitalityLogoUrl,
    costing_rule: 'fifo',
    base_currency_id: 'ETB',
    sectors: ['Hospitality & Services'],
    primary_sector: 'Hospitality & Services',
    latitude: '9.0120',
    longitude: '38.7580'
  },
  {
    id: 203,
    uuid: 'ent-org-003',
    code: 'QMT-ORG-003',
    name: 'Qelem Awtar',
    abbreviation: 'QA',
    entity_type_key: 'organization',
    parent_id: 101,
    pos_type: 'mixed',
    is_group: true,
    has_detail: true,
    state: 'active',
    legal_name: 'Qelem Awtar Trading PLC',
    trade_name: 'Qelem Awtar',
    legal_entity_type_id: 'plc',
    date_established: '2022-03-04',
    tin: '00799412018',
    vat_reg_number: 'VAT-03-640',
    vat_reg_date: '2022-03-18',
    tax_center: 'Yeka Sub-City',
    email: 'info@qelemawtar.com',
    phone: '+251 911 334 890',
    house_number: '88',
    is_primary: false,
    logo_url: tradingLogoUrl,
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Agriculture', 'Manufacturing'],
    primary_sector: 'Manufacturing',
    latitude: '9.0310',
    longitude: '38.8020'
  },
  {
    id: 301,
    uuid: 'ent-br-001',
    code: 'QMB-001',
    name: 'Salitemihret Branch',
    abbreviation: 'SMB',
    entity_type_key: 'branch',
    parent_id: 201,
    pos_type: 'retail',
    is_group: true,
    has_detail: true,
    state: 'active',
    legal_name: 'Qelem Meda — Salitemihret Branch',
    trade_name: 'Salitemihret Branch',
    legal_entity_type_id: 'plc',
    date_established: '2021-01-15',
    tin: '00551982311',
    vat_reg_number: 'VAT-01-842',
    vat_reg_date: '2019-07-01',
    tax_center: 'Yeka Sub-City',
    email: 'salitemihret@qelemmeda.com',
    phone: '+251 911 501 200',
    house_number: '12B',
    is_primary: true,
    logo_url: techLogoUrl,
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Retail & Distribution'],
    primary_sector: 'Retail & Distribution',
    latitude: '9.0241',
    longitude: '38.8172'
  },
  {
    id: 302,
    uuid: 'ent-br-002',
    code: 'QMT-BR-002',
    name: 'Bole Branch',
    abbreviation: 'BLB',
    entity_type_key: 'branch',
    parent_id: 201,
    pos_type: 'retail',
    is_group: true,
    has_detail: true,
    state: 'active',
    legal_name: 'Qelem Meda — Bole Branch',
    trade_name: 'Bole Branch',
    legal_entity_type_id: 'plc',
    date_established: '2022-05-10',
    tin: '00551982311',
    vat_reg_number: 'VAT-01-842',
    vat_reg_date: '2019-07-01',
    tax_center: 'Bole Woreda',
    email: 'bole@qelemmeda.com',
    phone: '+251 911 502 410',
    house_number: '74',
    is_primary: false,
    logo_url: techLogoUrl,
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Retail & Distribution'],
    primary_sector: 'Retail & Distribution',
    latitude: '8.9942',
    longitude: '38.7790'
  },
  {
    id: 303,
    uuid: 'ent-br-003',
    code: 'HBB-001',
    name: 'Hibr Branch',
    abbreviation: 'HBB',
    entity_type_key: 'branch',
    parent_id: 202,
    pos_type: 'hospitality',
    is_group: true,
    has_detail: true,
    state: 'active',
    legal_name: 'Qelem Hibr — Central Branch',
    trade_name: 'Hibr Branch',
    legal_entity_type_id: 'plc',
    date_established: '2022-09-01',
    tin: '00612398400',
    vat_reg_number: 'VAT-02-119',
    vat_reg_date: '2020-12-01',
    tax_center: 'Kirkos Sub-City',
    email: 'branch@qelemhibr.com',
    phone: '+251 912 781 100',
    house_number: '219',
    is_primary: true,
    logo_url: hospitalityLogoUrl,
    costing_rule: 'fifo',
    base_currency_id: 'ETB',
    sectors: ['Hospitality & Services'],
    primary_sector: 'Hospitality & Services',
    latitude: '9.0125',
    longitude: '38.7584'
  },
  {
    id: 401,
    uuid: 'ent-sh-001',
    code: 'QMB-SH-01',
    name: 'Salitemihret Branch Shop 1',
    abbreviation: 'SM1',
    entity_type_key: 'branch_shop',
    parent_id: 301,
    pos_type: 'retail',
    is_group: false,
    has_detail: true,
    state: 'active',
    legal_name: 'Salitemihret Retail Shop 1',
    trade_name: 'Salitemihret Shop 1',
    legal_entity_type_id: 'plc',
    date_established: '2021-04-01',
    tin: '00551982311',
    vat_reg_number: 'VAT-01-842',
    vat_reg_date: '2019-07-01',
    tax_center: 'Yeka Sub-City',
    email: 'shop1@qelemmeda.com',
    phone: '+251 911 503 100',
    house_number: '12B-G1',
    is_primary: true,
    logo_url: techLogoUrl,
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Retail & Distribution'],
    primary_sector: 'Retail & Distribution',
    latitude: '9.0242',
    longitude: '38.8174'
  },
  {
    id: 402,
    uuid: 'ent-sh-002',
    code: 'QMT-SH-02',
    name: 'Bole Flagship Shop',
    abbreviation: 'BFS',
    entity_type_key: 'branch_shop',
    parent_id: 302,
    pos_type: 'retail',
    is_group: false,
    has_detail: false,
    state: 'active',
    legal_name: 'Bole Flagship Shop',
    trade_name: 'Bole Flagship',
    legal_entity_type_id: 'plc',
    date_established: '2023-02-14',
    tin: '00551982311',
    vat_reg_number: 'VAT-01-842',
    vat_reg_date: '2019-07-01',
    tax_center: 'Bole Woreda',
    email: 'boleshop@qelemmeda.com',
    phone: '+251 911 509 800',
    house_number: '74-A',
    is_primary: false,
    logo_url: techLogoUrl,
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Retail & Distribution'],
    primary_sector: 'Retail & Distribution',
    latitude: '8.9943',
    longitude: '38.7791'
  }
]);

export const outletsStore = ref<OutletRecord[]>([
  {
    id: 501,
    uuid: 'out-001',
    code: 'OUT-SM-01',
    name: 'Corner Outlet',
    entity_id: 401,
    default_location_name: 'Salitemihret Shelf A1',
    pos_type: 'retail',
    state: 'inactive'
  },
  {
    id: 502,
    uuid: 'out-002',
    code: 'OUT-SM-02',
    name: 'Center Outlet',
    entity_id: 401,
    default_location_name: 'Salitemihret Main Floor',
    pos_type: 'retail',
    state: 'active'
  },
  {
    id: 503,
    uuid: 'out-003',
    code: 'OUT-HB-01',
    name: 'Hibr Express Counter',
    entity_id: 303,
    default_location_name: 'Hibr Lobby Counter',
    pos_type: 'hospitality',
    state: 'active'
  }
]);

export const LEVEL_META: Record<
  EntityTabKey,
  {
    label: string;
    singular: string;
    parentLevel: EntityLevelKey | null;
    parentLabel: string;
    childLabel: string;
    codePrefix: string;
  }
> = {
  business_group: {
    label: 'Business Group',
    singular: 'Business Group',
    parentLevel: null,
    parentLabel: 'None (Root)',
    childLabel: 'Organizations',
    codePrefix: 'BG'
  },
  organization: {
    label: 'Organization',
    singular: 'Organization',
    parentLevel: 'business_group',
    parentLabel: 'Business Group',
    childLabel: 'Branches',
    codePrefix: 'ORG'
  },
  branch: {
    label: 'Branch',
    singular: 'Branch',
    parentLevel: 'organization',
    parentLabel: 'Organization',
    childLabel: 'Branch Shops',
    codePrefix: 'BR'
  },
  branch_shop: {
    label: 'Branch Shop',
    singular: 'Branch Shop',
    parentLevel: 'branch',
    parentLabel: 'Branch',
    childLabel: 'Outlets',
    codePrefix: 'SH'
  },
  outlet: {
    label: 'Outlet',
    singular: 'Outlet',
    parentLevel: 'branch_shop',
    parentLabel: 'Branch / Shop',
    childLabel: 'None',
    codePrefix: 'OUT'
  }
};

export const getEntityById = (id: number | null): CompanyEntityRecord | undefined =>
  id === null ? undefined : entitiesStore.value.find((e) => e.id === id);

/** Resolve an entity's logo, walking up the parent institution chain if not directly overridden. */
export const resolveEntityLogo = (entityOrId: CompanyEntityRecord | number | null): string => {
  let cur = typeof entityOrId === 'number' || entityOrId === null ? getEntityById(entityOrId) : entityOrId;
  const visited = new Set<number>();
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    if (cur.logo_url) return cur.logo_url;
    cur = getEntityById(cur.parent_id);
  }
  return qmtLogoUrl;
};

export const getEntityChildren = (parentId: number): CompanyEntityRecord[] =>
  entitiesStore.value.filter((e) => e.parent_id === parentId);

export const getOutletsForEntity = (entityId: number): OutletRecord[] => {
  const direct = outletsStore.value.filter((o) => o.entity_id === entityId);
  const childIds = getEntityChildren(entityId).map((c) => c.id);
  const nested = outletsStore.value.filter((o) => childIds.includes(o.entity_id));
  const seen = new Set<number>();
  return [...direct, ...nested].filter((o) => {
    if (seen.has(o.id)) return false;
    seen.add(o.id);
    return true;
  });
};

export const getPosTypeLabel = (val: string): string =>
  posTypeOptions.find((o) => o.value === val)?.label ?? '—';

export const getLegalEntityTypeLabel = (val: string): string =>
  legalEntityTypeOptions.find((o) => o.value === val)?.label ?? '—';

export const getCostingRuleLabel = (val: string): string =>
  costingRuleOptions.find((o) => o.value === val)?.label ?? val.toUpperCase();

export const getCurrencyLabel = (val: string): string =>
  currencyOptions.find((o) => o.value === val)?.label ?? val;

export const stripHtml = (html: string): string =>
  html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
