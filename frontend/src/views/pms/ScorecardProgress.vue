<!-- Progress tab of an approved scorecard: every measure under its goal, with its results and the next one to enter. -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-vue-next';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import ProgressBar from '../../components/common/ui/ProgressBar.vue';
import { formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import ReadingModal from './ReadingModal.vue';
import {
  formatMeasureNumeric,
  getAssuranceColor,
  getAssuranceLabel,
  getStatusBandById,
  listDatesToEnter,
  readingScorecardStates,
  scorecardMeasureActualsStore,
  type ScorecardMeasureActualRecord
} from './measureActualData';
import {
  getPeriodRefById,
  getScorecardMeasures,
  getScorecardObjectives,
  measureFrequencyOptions,
  type ScorecardMeasureRecord,
  type ScorecardRecord
} from './scorecardData';
import { buildObjectiveRows, orderMeasures } from './scorecardObjectiveTree';

const props = defineProps<{ scorecard: ScorecardRecord }>();
const router = useRouter();
const modal = ref<InstanceType<typeof ReadingModal> | null>(null);

const period = computed(() => {
  const p = getPeriodRefById(props.scorecard.performance_period_id);
  return p ? { start: p.period_start, end: p.period_end } : null;
});
const canEnter = computed(
  () => props.scorecard.state === 'active' && readingScorecardStates.includes(props.scorecard.scorecard_state)
);

const awaitsSignature = (r: ScorecardMeasureActualRecord) => ['pending', 'in_progress'].includes(r.assurance_state);

interface MeasureLine {
  measure: ScorecardMeasureRecord;
  /** Entered results, latest first. */
  readings: ScorecardMeasureActualRecord[];
  /** Dates that have ended without a number. */
  late: number;
  openDates: number;
  /** A composite adds up from its components and takes no results itself. */
  isComposite: boolean;
  partOf: string;
}

const groups = computed(() => {
  const measures = getScorecardMeasures(props.scorecard.id);
  const rows = buildObjectiveRows(getScorecardObjectives(props.scorecard.id), new Set());
  const ordered = orderMeasures(rows, measures);
  const today = todayIso();
  return rows
    .map(({ objective }) => ({
      objective,
      lines: ordered
        .filter((m) => m.scorecard_objective_id === objective.id)
        .map((measure): MeasureLine => {
          const isComposite = measures.some((m) => m.component_of_id === measure.id);
          const dates = isComposite || !period.value ? [] : listDatesToEnter(measure, period.value);
          return {
            measure,
            readings: scorecardMeasureActualsStore.value
              .filter((r) => r.scorecard_measure_id === measure.id && r.state === 'active' && r.actual_value !== null)
              .sort((a, b) => b.bucket_start.localeCompare(a.bucket_start)),
            late: dates.filter((d) => d.end < today).length,
            openDates: dates.length,
            isComposite,
            partOf: measures.find((m) => m.id === measure.component_of_id)?.name ?? ''
          };
        })
    }))
    .filter((g) => g.lines.length > 0);
});

const summary = computed(() => {
  const lines = groups.value.flatMap((g) => g.lines);
  const readings = lines.flatMap((l) => l.readings);
  const late = lines.reduce((sum, l) => sum + l.late, 0);
  const due = readings.length + late;
  return {
    entered: readings.length,
    due,
    percent: due ? (readings.length / due) * 100 : 0,
    late,
    waiting: readings.filter(awaitsSignature).length,
    returned: readings.filter((r) => r.assurance_state === 'returned').length
  };
});

// Measures whose results need someone start open
const opened = ref(new Set<number>());
watch(
  () => props.scorecard.id,
  () => {
    opened.value = new Set(
      groups.value
        .flatMap((g) => g.lines)
        .filter((l) => l.readings.some((r) => awaitsSignature(r) || r.assurance_state === 'returned'))
        .map((l) => l.measure.id)
    );
  },
  { immediate: true }
);
function toggle(id: number) {
  const next = new Set(opened.value);
  if (!next.delete(id)) next.add(id);
  opened.value = next;
}

const frequencyLabel = (m: ScorecardMeasureRecord) =>
  measureFrequencyOptions.find((o) => o.value === m.frequency)?.label ?? m.frequency;

function subText(line: MeasureLine) {
  if (line.isComposite) return 'Made up of the measures below';
  const due = line.readings.length + line.late;
  const count = due ? `${line.readings.length} of ${due} entered` : 'Nothing due yet';
  return [line.partOf && `Part of ${line.partOf}`, frequencyLabel(line.measure), count].filter(Boolean).join(' · ');
}

const showNumber = (m: ScorecardMeasureRecord, value: number | null) =>
  formatMeasureNumeric(value, m.unit, m.currency_id);
const targetText = (m: ScorecardMeasureRecord, value: number | null) =>
  m.polarity === 'within_range'
    ? `${showNumber(m, m.range_min ?? null)} to ${showNumber(m, m.range_max ?? null)}`
    : showNumber(m, value);

const openReading = (r: ScorecardMeasureActualRecord) => router.push(`/pms/measure-actuals/${r.id}`);

function enter(line: MeasureLine, record: ScorecardMeasureActualRecord | null = null) {
  if (!period.value) return;
  modal.value?.open(line.measure, period.value, record);
  opened.value = new Set([...opened.value, line.measure.id]);
}
</script>

<template>
  <div class="progress-stack">
    <section v-if="groups.length === 0" class="progress-card">
      <p class="progress-empty">This scorecard has no measures to follow yet.</p>
    </section>

    <template v-else>
      <section class="progress-card">
        <div class="kv-grid">
          <div class="kv-item">
            <span class="kv-label">Results Entered</span>
            <ProgressBar
              v-if="summary.due"
              :value="summary.percent"
              :caption="`${summary.entered} of ${summary.due}`"
              ariaLabel="Results entered"
            />
            <span v-else class="kv-value">Nothing due yet</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Late</span>
            <span class="kv-value" :class="{ 'is-late': summary.late > 0 }">{{ summary.late }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Waiting for Sign-Off</span>
            <span class="kv-value">{{ summary.waiting }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Returned</span>
            <span class="kv-value" :class="{ 'is-late': summary.returned > 0 }">{{ summary.returned }}</span>
          </div>
        </div>
      </section>

      <section v-for="group in groups" :key="group.objective.id" class="progress-card is-table">
        <div class="group-heading">
          <span class="kv-label">Objective</span>
          <h2 class="section-title">{{ group.objective.name }}</h2>
        </div>
        <div class="table-scroll">
          <table class="erp-table">
            <colgroup>
              <col />
              <col class="col-number" />
              <col class="col-number" />
              <col class="col-progress" />
              <col class="col-badge" />
              <col class="col-badge" />
              <col class="col-action" />
            </colgroup>
            <thead>
              <tr>
                <th class="th-lead">Measure</th>
                <th>Target</th>
                <th>Result</th>
                <th>Achievement</th>
                <th>Target Status</th>
                <th>Sign-Off</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="line in group.lines" :key="line.measure.id">
                <tr class="measure-row">
                  <td class="td-lead">
                    <div class="tree-lead">
                      <button
                        v-if="line.readings.length"
                        type="button"
                        class="tree-toggle"
                        :aria-expanded="opened.has(line.measure.id)"
                        :aria-label="`${opened.has(line.measure.id) ? 'Hide' : 'Show'} results of ${line.measure.name}`"
                        @click="toggle(line.measure.id)"
                      >
                        <ChevronDown v-if="opened.has(line.measure.id)" :size="14" />
                        <ChevronRight v-else :size="14" />
                      </button>
                      <span v-else class="tree-toggle-space" aria-hidden="true"></span>
                      <div class="cell-stack">
                        <span class="cell-primary">{{ line.measure.name }}</span>
                        <span class="cell-sub">{{ subText(line) }}</span>
                      </div>
                    </div>
                  </td>
                  <td>{{ targetText(line.measure, line.measure.target_value) }}</td>
                  <td>
                    <div v-if="line.readings.length" class="cell-stack">
                      <span>{{ showNumber(line.measure, line.readings[0].actual_value) }}</span>
                      <span class="cell-sub">Latest</span>
                    </div>
                    <template v-else>—</template>
                  </td>
                  <td>
                    <ProgressBar
                      v-if="line.readings[0]?.achievement_percent != null"
                      :value="line.readings[0].achievement_percent"
                      ariaLabel="Achievement"
                    />
                    <template v-else>—</template>
                  </td>
                  <td>
                    <BaseBadge
                      v-if="getStatusBandById(line.readings[0]?.status_band_id)"
                      :color="getStatusBandById(line.readings[0].status_band_id)!.badge_color"
                      size="sm"
                    >
                      {{ getStatusBandById(line.readings[0].status_band_id)!.name }}
                    </BaseBadge>
                    <template v-else>—</template>
                  </td>
                  <td></td>
                  <td>
                    <AppButton
                      v-if="canEnter && line.openDates > 0"
                      variant="secondary-gray"
                      size="sm"
                      @click="enter(line)"
                    >
                      Create Result
                      <template #icon-right><ExternalLink :size="14" /></template>
                    </AppButton>
                  </td>
                </tr>
                <template v-if="opened.has(line.measure.id)">
                  <tr
                    v-for="r in line.readings"
                    :key="r.id"
                    class="reading-row"
                    tabindex="0"
                    @click="openReading(r)"
                    @keydown.enter.self="openReading(r)"
                  >
                    <td class="td-lead td-reading">{{ formatDisplayDateRange(r.bucket_start, r.bucket_end) }}</td>
                    <td>{{ targetText(line.measure, r.target_value) }}</td>
                    <td>{{ showNumber(line.measure, r.actual_value) }}</td>
                    <td>
                    <ProgressBar
                      v-if="r.achievement_percent != null"
                      :value="r.achievement_percent"
                      ariaLabel="Achievement"
                    />
                    <template v-else>—</template>
                    </td>
                    <td>
                      <BaseBadge
                        v-if="getStatusBandById(r.status_band_id)"
                        :color="getStatusBandById(r.status_band_id)!.badge_color"
                        size="sm"
                      >
                        {{ getStatusBandById(r.status_band_id)!.name }}
                      </BaseBadge>
                      <template v-else>—</template>
                    </td>
                    <td>
                      <BaseBadge :color="getAssuranceColor(r.assurance_state)" size="sm">
                        {{ getAssuranceLabel(r.assurance_state) }}
                      </BaseBadge>
                    </td>
                    <td>
                      <AppButton
                        v-if="canEnter && r.assurance_state === 'returned' && !r.locked_at"
                        variant="secondary-gray"
                        size="sm"
                        @click.stop="enter(line, r)"
                      >
                        Edit Result
                        <template #icon-right><ExternalLink :size="14" /></template>
                      </AppButton>
                      <AppButton
                        v-else-if="awaitsSignature(r)"
                        variant="secondary-gray"
                        size="sm"
                        @click.stop="openReading(r)"
                      >
                        Sign Off
                        <template #icon-right><ExternalLink :size="14" /></template>
                      </AppButton>
                    </td>
                  </tr>
                </template>
              </template>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <ReadingModal ref="modal" :scorecard-id="scorecard.id" />
  </div>
</template>

<style scoped>
.progress-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.progress-card {
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
}

.progress-card.is-table {
  padding: 0;
  overflow: hidden;
}

.progress-empty,
.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  line-height: 20px;
}

.progress-empty {
  color: var(--alias-color-text-tertiary, #737373);
}

.section-title {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.group-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 16px 24px;
}

.kv-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

.kv-item,
.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.kv-item {
  gap: 4px;
}

.kv-label,
.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-value.is-late {
  color: var(--alias-color-text-error, #c10007);
}

.table-scroll {
  overflow-x: auto;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* Fixed widths keep the columns in line from one objective to the next */
.erp-table {
  width: 100%;
  min-width: 1132px;
  table-layout: fixed;
  border-collapse: collapse;
}

.col-number {
  width: 124px;
}

.col-progress {
  width: 176px;
}

.col-badge {
  width: 136px;
}

.col-action {
  width: 176px;
}

.erp-table th {
  height: 36px;
  padding: 8px 12px;
  background: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table th.th-lead,
.erp-table td.td-lead {
  padding-left: 24px;
}

/* A result steps in under its measure's name */
.erp-table td.td-reading {
  padding-left: 68px;
}

.cell-primary {
  font-weight: 500;
}

.reading-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.reading-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.tree-lead {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tree-toggle-space {
  flex-shrink: 0;
  width: 14px;
}

.tree-toggle {
  display: inline-flex;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

@media (max-width: 900px) {
  .kv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
