import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { pmsEntitiesCatalog, getEntityById } from './performancePeriodData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 — RATING SCALES (`RatingScale` [REF] & `RatingScalePoint` [LINE])
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 76–77, 151–152, 377–413)
// ═════════════════════════════════════════════════════════════════════════════

export type RatingScaleUse =
  | 'criterion'
  | 'qualitative_measure'
  | 'survey'
  | 'initiative_impact'
  | 'achievement_level'
  | 'stakeholder_attribute';

export type LookupValueStatus =
  | 'PENDING'
  | 'ACCEPT_FOR_ALL'
  | 'ACCEPT_FOR_THIS'
  | 'REJECT';

/** Bilingual JSONB shape (`{ en, am? }`) used by backend persistence payloads. */
export interface LocalizedJsonb {
  en: string;
  am?: string;
}

export function toLocalizedJsonb(enText: string, amText?: string): LocalizedJsonb {
  const cleanAm = amText?.trim();
  return cleanAm ? { en: enText.trim(), am: cleanAm } : { en: enText.trim() };
}

export function resolveLocalizedText(value: string | LocalizedJsonb | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.en || value.am || '';
}

export interface RatingScaleRecord {
  id: number;
  uuid?: string;
  code: string;
  name: string;
  name_i18n?: LocalizedJsonb;
  use_lookup_value_id: RatingScaleUse;
  entity_id: number | null;
  status_lookup_value_id: LookupValueStatus;
  user_id?: number;
  state: 'active' | 'inactive';
}

export interface RatingScalePointRecord {
  id: number;
  uuid?: string;
  rating_scale_id: number;
  name: string;
  name_i18n?: LocalizedJsonb;
  value: number;
  score_percent: number;
  description: string | null;
  description_i18n?: LocalizedJsonb | null;
  order: number;
  state: 'active' | 'inactive';
}

export const ratingScaleUseOptions: Array<{ value: RatingScaleUse; label: string }> = [
  { value: 'criterion', label: 'Criterion' },
  { value: 'qualitative_measure', label: 'Qualitative Measure' },
  { value: 'survey', label: 'Survey' },
  { value: 'initiative_impact', label: 'Initiative Impact' },
  { value: 'achievement_level', label: 'Achievement Level' },
  { value: 'stakeholder_attribute', label: 'Stakeholder Attribute' }
];

export const lookupValueStatusOptions: Array<{ value: LookupValueStatus; label: string }> = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACCEPT_FOR_ALL', label: 'Accept for All' },
  { value: 'ACCEPT_FOR_THIS', label: 'Accept for This' },
  { value: 'REJECT', label: 'Reject' }
];

export function getScaleUseLabel(use: RatingScaleUse): string {
  switch (use) {
    case 'criterion':
      return 'Criterion';
    case 'qualitative_measure':
      return 'Qualitative Measure';
    case 'survey':
      return 'Survey';
    case 'initiative_impact':
      return 'Initiative Impact';
    case 'achievement_level':
      return 'Achievement Level';
    case 'stakeholder_attribute':
      return 'Stakeholder Attribute';
  }
}

export function getScaleUseBadgeColor(use: RatingScaleUse): BadgeColor {
  switch (use) {
    case 'criterion':
      return 'primary';
    case 'qualitative_measure':
      return 'blue';
    case 'survey':
      return 'purple';
    case 'initiative_impact':
      return 'warning';
    case 'achievement_level':
      return 'indigo';
    case 'stakeholder_attribute':
      return 'success';
  }
}

/**
 * Explains how `RATING_SCALE_USE` scopes downstream PMS pickers (`hr_pms-v9.sql` L382).
 */
export function getScaleUseDescription(use: RatingScaleUse | ''): string {
  switch (use) {
    case 'criterion':
      return 'Eligible for Behaviour, Leadership, Stakeholder, and Readiness Criteria Sets.';
    case 'qualitative_measure':
      return 'Eligible for Qualitative Scorecard Measures where targets are rated on discrete anchors.';
    case 'survey':
      return 'Eligible for Customer Satisfaction, Employee Survey, and System Effectiveness Criteria Sets.';
    case 'initiative_impact':
      return 'Eligible for Strategic Initiative impact scoring (e.g. High / Medium / Low).';
    case 'achievement_level':
      return 'Eligible for Framework Achievement Bands converting measure achievement % into discrete level points.';
    case 'stakeholder_attribute':
      return 'Eligible for Stakeholder Attribute analysis (influence, interest, mandate importance).';
    default:
      return '';
  }
}

/**
 * Normalizes a list of point `value`s onto a `0–100` `score_percent` basis (`hr_pms-v9.sql` L404)
 * relative to the scale's highest point value (`topValue`).
 */
export function computeNormalizedScorePercent(value: number, topValue: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(topValue) || topValue <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / topValue) * 10000) / 100));
}

export function getShareStatusLabel(status: LookupValueStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Pending';
    case 'ACCEPT_FOR_ALL':
      return 'Accept for All';
    case 'ACCEPT_FOR_THIS':
      return 'Accept for This';
    case 'REJECT':
      return 'Reject';
  }
}

export function getShareStatusBadgeColor(status: LookupValueStatus): BadgeColor {
  switch (status) {
    case 'PENDING':
      return 'warning';
    case 'ACCEPT_FOR_ALL':
      return 'success';
    case 'ACCEPT_FOR_THIS':
      return 'blue';
    case 'REJECT':
      return 'error';
  }
}

// Seed rows matching PMS/hr_pms-v9.sql lines 389–396
export const ratingScalesStore = ref<RatingScaleRecord[]>([
  {
    id: 1,
    code: 'FIVE_POINT',
    name: 'Five-Point Scale',
    use_lookup_value_id: 'criterion',
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 2,
    code: 'HML',
    name: 'High Medium Low',
    use_lookup_value_id: 'initiative_impact',
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 3,
    code: 'FOUR_LEVEL',
    name: 'Four-Level Achievement',
    use_lookup_value_id: 'achievement_level',
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 4,
    code: 'AGREE_5',
    name: 'Five-Point Agreement',
    use_lookup_value_id: 'survey',
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'rs-hotel-stars',
    code: 'HOTEL_STARS',
    name: 'Guest Star Rating',
    use_lookup_value_id: 'survey',
    entity_id: 7, // Haleta Retail Division (matches hr_pms-v9.sql L395: entity_id = 7)
    status_lookup_value_id: 'ACCEPT_FOR_THIS',
    user_id: 1,
    state: 'active'
  },
  {
    id: 6,
    code: 'FOUR_POINT',
    name: 'Four-Point Scale',
    use_lookup_value_id: 'criterion',
    entity_id: null,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  }
]);

// Seed points matching PMS/hr_pms-v9.sql lines 409–413 (and complete points for each scale)
export const ratingScalePointsStore = ref<RatingScalePointRecord[]>([
  // 1: FIVE_POINT
  {
    id: 1,
    rating_scale_id: 1,
    name: 'Very high',
    value: 5,
    score_percent: 100,
    description: 'Consistently exceeds standard across all deliverables.',
    order: 1,
    state: 'active'
  },
  {
    id: 2,
    rating_scale_id: 1,
    name: 'High',
    value: 4,
    score_percent: 80,
    description: 'Exceeds standard in most core areas.',
    order: 2,
    state: 'active'
  },
  {
    id: 3,
    rating_scale_id: 1,
    name: 'Medium',
    value: 3,
    score_percent: 60,
    description: 'Meets expected standard reliably.',
    order: 3,
    state: 'active'
  },
  {
    id: 4,
    rating_scale_id: 1,
    name: 'Low',
    value: 2,
    score_percent: 40,
    description: 'Below standard and requires targeted improvement.',
    order: 4,
    state: 'active'
  },
  {
    id: 5,
    rating_scale_id: 1,
    name: 'Very low',
    value: 1,
    score_percent: 20,
    description: 'Significantly below expected standard.',
    order: 5,
    state: 'active'
  },
  // 2: HML
  {
    id: 6,
    rating_scale_id: 2,
    name: 'High',
    value: 3,
    score_percent: 100,
    description: 'Major strategic contribution to core objectives.',
    order: 1,
    state: 'active'
  },
  {
    id: 7,
    rating_scale_id: 2,
    name: 'Medium',
    value: 2,
    score_percent: 66.67,
    description: 'Moderate contribution supporting unit priorities.',
    order: 2,
    state: 'active'
  },
  {
    id: 8,
    rating_scale_id: 2,
    name: 'Low',
    value: 1,
    score_percent: 33.33,
    description: 'Limited direct impact on strategic goals.',
    order: 3,
    state: 'active'
  },
  // 3: FOUR_LEVEL
  {
    id: 9,
    rating_scale_id: 3,
    name: 'Level 4',
    value: 4,
    score_percent: 100,
    description: 'Exemplary achievement beyond target.',
    order: 1,
    state: 'active'
  },
  {
    id: 10,
    rating_scale_id: 3,
    name: 'Level 3',
    value: 3,
    score_percent: 75,
    description: 'Full achievement of set standard.',
    order: 2,
    state: 'active'
  },
  {
    id: 11,
    rating_scale_id: 3,
    name: 'Level 2',
    value: 2,
    score_percent: 50,
    description: 'Partial achievement with notable gaps.',
    order: 3,
    state: 'active'
  },
  {
    id: 12,
    rating_scale_id: 3,
    name: 'Level 1',
    value: 1,
    score_percent: 25,
    description: 'Minimal achievement below threshold.',
    order: 4,
    state: 'active'
  },
  // 4: AGREE_5
  {
    id: 13,
    rating_scale_id: 4,
    name: 'Strongly agree',
    value: 5,
    score_percent: 100,
    description: null,
    order: 1,
    state: 'active'
  },
  {
    id: 14,
    rating_scale_id: 4,
    name: 'Agree',
    value: 4,
    score_percent: 80,
    description: null,
    order: 2,
    state: 'active'
  },
  {
    id: 15,
    rating_scale_id: 4,
    name: 'Neutral',
    value: 3,
    score_percent: 60,
    description: null,
    order: 3,
    state: 'active'
  },
  {
    id: 16,
    rating_scale_id: 4,
    name: 'Disagree',
    value: 2,
    score_percent: 40,
    description: null,
    order: 4,
    state: 'active'
  },
  {
    id: 17,
    rating_scale_id: 4,
    name: 'Strongly disagree',
    value: 1,
    score_percent: 20,
    description: null,
    order: 5,
    state: 'active'
  },
  // 5: HOTEL_STARS
  {
    id: 18,
    rating_scale_id: 5,
    name: '5 Stars',
    value: 5,
    score_percent: 100,
    description: 'Outstanding guest experience.',
    order: 1,
    state: 'active'
  },
  {
    id: 19,
    rating_scale_id: 5,
    name: '4 Stars',
    value: 4,
    score_percent: 80,
    description: 'Above average stay.',
    order: 2,
    state: 'active'
  },
  {
    id: 20,
    rating_scale_id: 5,
    name: '3 Stars',
    value: 3,
    score_percent: 60,
    description: 'Satisfactory stay.',
    order: 3,
    state: 'active'
  },
  {
    id: 21,
    rating_scale_id: 5,
    name: '2 Stars',
    value: 2,
    score_percent: 40,
    description: 'Below guest expectations.',
    order: 4,
    state: 'active'
  },
  {
    id: 22,
    rating_scale_id: 5,
    name: '1 Star',
    value: 1,
    score_percent: 20,
    description: 'Poor guest experience.',
    order: 5,
    state: 'active'
  },
  // 6: FOUR_POINT
  {
    id: 23,
    rating_scale_id: 6,
    name: 'Exceeds',
    value: 4,
    score_percent: 100,
    description: 'Consistently performs above criterion benchmark.',
    order: 1,
    state: 'active'
  },
  {
    id: 24,
    rating_scale_id: 6,
    name: 'Meets',
    value: 3,
    score_percent: 75,
    description: 'Reliably satisfies criterion benchmark.',
    order: 2,
    state: 'active'
  },
  {
    id: 25,
    rating_scale_id: 6,
    name: 'Developing',
    value: 2,
    score_percent: 50,
    description: 'Partially satisfies criterion with coaching needed.',
    order: 3,
    state: 'active'
  },
  {
    id: 26,
    rating_scale_id: 6,
    name: 'Needs work',
    value: 1,
    score_percent: 25,
    description: 'Does not yet meet criterion benchmark.',
    order: 4,
    state: 'active'
  }
]);

export function getScalePoints(scaleId: number): RatingScalePointRecord[] {
  return ratingScalePointsStore.value
    .filter((p) => p.rating_scale_id === scaleId)
    .sort((a, b) => a.order - b.order);
}

export function getActiveScalePoints(scaleId: number): RatingScalePointRecord[] {
  return getScalePoints(scaleId).filter((p) => p.state === 'active');
}

export function getTopPointValue(scaleId: number): number | null {
  const pts = getActiveScalePoints(scaleId);
  if (pts.length === 0) return null;
  return Math.max(...pts.map((p) => p.value));
}

export function getScaleScopeLabel(entityId: number | null): string {
  if (entityId === null) return 'Platform Seed';
  return getEntityById(entityId)?.name ?? `Entity #${entityId}`;
}

/** An entity and every parent above it (`Group -> Entity -> Branch`), nearest first. */
export function getEntityLineageIds(entityId: number | null | undefined): number[] {
  const ids: number[] = [];
  let current = entityId != null ? getEntityById(entityId) : null;
  while (current && !ids.includes(current.id)) {
    ids.push(current.id);
    current = current.parent_id ? getEntityById(current.parent_id) : null;
  }
  return ids;
}

/**
 * One rule for every Scoring & Evaluation picker (same as the Performance Survey pickers):
 * a reference record can be picked when it is active, not rejected from the shared catalog, and
 * is either a platform seed (`entity_id` NULL) or owned by the picking record's entity lineage.
 * `entityId` undefined = no entity context (entity filter skipped); null = platform record.
 */
export function isPickableReferenceRecord(
  rec: { entity_id: number | null; status_lookup_value_id: LookupValueStatus; state: 'active' | 'inactive' },
  entityId?: number | string | null
): boolean {
  if (rec.state !== 'active' || rec.status_lookup_value_id === 'REJECT') return false;
  if (entityId === undefined || rec.entity_id === null) return true;
  const numEntity = entityId === null || entityId === '' ? null : Number(entityId);
  if (numEntity === null || !Number.isFinite(numEntity)) return false;
  return getEntityLineageIds(numEntity).includes(rec.entity_id);
}

export function nextRatingScaleId(): number {
  const max = ratingScalesStore.value.reduce((acc, s) => Math.max(acc, s.id), 0);
  return max + 1;
}

export function nextRatingScalePointId(): number {
  const max = ratingScalePointsStore.value.reduce((acc, p) => Math.max(acc, p.id), 0);
  return max + 1;
}

export { pmsEntitiesCatalog, getEntityById };
