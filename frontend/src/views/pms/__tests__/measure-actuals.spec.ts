import { beforeEach, describe, expect, it } from 'vitest';
import { mount, shallowMount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import MeasureActualCreate from '../MeasureActualCreate.vue';
import MeasureActualDetail from '../MeasureActualDetail.vue';
import MeasureActualsView from '../MeasureActualsView.vue';
import ReadingModal from '../ReadingModal.vue';
import {
  actualEvidenceStore,
  computeMeasureAchievementPercent,
  getActualApprovals,
  getReadingTarget,
  getSignoffHolder,
  getPlacedSigner,
  getSignoffRules,
  placementAccountabilitiesStore,
  savePlacedSigner,
  listOpenReadingWindows,
  scorecardMeasureActualApprovalsStore,
  scorecardMeasureActualsStore,
  withUnit
} from '../measureActualData';
import { scorecardMeasuresStore } from '../scorecardData';

const seeds = [scorecardMeasureActualsStore, scorecardMeasureActualApprovalsStore, actualEvidenceStore].map(
  (store) => [store, JSON.stringify(store.value)] as const
);
const measure = (id: number) => scorecardMeasuresStore.value.find((m) => m.id === id)!;
const file = { id: 1, file_name: 'Proof.pdf', file_size: 1, mime_type: 'application/pdf', uploaded_by: 'A', uploaded_at: '2026-12-28' };

async function open(component: any, path: string, pattern: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: pattern, component: { template: '<div />' } },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  const wrapper = shallowMount(component, { global: { plugins: [router], stubs: { FormEntitySelect: true } } });
  await nextTick();
  await nextTick();
  return (wrapper.vm.$ as any).setupState;
}
const openCreate = () => open(MeasureActualCreate, '/pms/measure-actuals/create', '/pms/measure-actuals/create');

async function pick(vm: any, scorecard: string, measureId: string) {
  vm.form.scorecard_id = scorecard;
  await nextTick();
  vm.form.scorecard_measure_id = measureId;
  await nextTick();
}

describe('measure actuals', () => {
  beforeEach(() => {
    seeds.forEach(([store, json]) => ((store as any).value = JSON.parse(json)));
  });

  it('offers started dates without a reading', () => {
    const open = listOpenReadingWindows(measure(13), { start: '2026-07-08', end: '2027-01-07' });
    expect(open.some((w) => w.start === '2026-07-08')).toBe(false);
    expect(open.some((w) => w.start === '2026-08-07')).toBe(true);
  });

  it('takes the target of the same dates and never compares a month with a yearly count', () => {
    expect(getReadingTarget(measure(13), { start: '2026-08-07', end: '2026-09-05' })).toBe(52);
    expect(getReadingTarget(measure(8), { start: '2026-08-07', end: '2026-09-05' })).toBeNull();
    expect(getReadingTarget(measure(6), { start: '2026-08-07', end: '2026-09-05' })).toBe(98);
  });

  it('scores a range measure by its range', () => {
    expect(computeMeasureAchievementPercent(25, null, 'within_range', { min: 20, max: 30 })).toBe(100);
    expect(computeMeasureAchievementPercent(15, null, 'within_range', { min: 20, max: 30 })).toBe(75);
  });

  it('takes the signers from the measure, with placed ones first', () => {
    expect(getSignoffRules(measure(1)).map(getSignoffHolder)).toEqual(['Yonas Tadesse', 'Girma Bekele']);
    expect(getSignoffRules(measure(5)).map(getSignoffHolder)).toEqual(['Planning Directorate', 'Girma Bekele']);
    expect(getSignoffRules(measure(15))).toEqual([]);
  });

  it('offers only scorecards in use', async () => {
    const vm = await openCreate();
    expect(vm.scorecardOptions.map((o: any) => o.value).sort()).toEqual(['1', '10', '2', '3', '5', '8', '9']);
  });

  it('asks for evidence, then sends the reading for sign-off', async () => {
    const vm = await openCreate();
    await pick(vm, '3', '13');
    expect(vm.form.entity_id).toBe('20');
    vm.form.dates = '2026-08-07|2026-09-05';
    vm.form.actual_value = '26';
    vm.saveActual();
    expect(Object.keys(vm.errors)).toEqual(['evidence']);
    vm.evidence = [file];
    vm.saveActual();
    const saved = scorecardMeasureActualsStore.value[0];
    expect(saved).toMatchObject({ target_value: 52, achievement_percent: 50, bucket: 'month', assurance_state: 'pending' });
    expect(getActualApprovals(saved.id).map((a) => a.role)).toEqual(['validator', 'verifier']);
  });

  it('turns the list into a to-do list', async () => {
    const wrapper = mount(MeasureActualsView, {
      global: {
        plugins: [createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] })],
        stubs: { teleport: true }
      }
    });
    const page = (wrapper.vm.$ as any).setupState;
    const toEnter = page.resultsToEnter;
    expect(toEnter.length).toBeGreaterThan(1);
    expect(new Set(toEnter.map((r: any) => r.key)).size).toBe(toEnter.length);

    // The popup opens on the dates of the row that was clicked, not on the oldest ones
    const cards = wrapper.findAll('.metric-card');
    expect(cards).toHaveLength(4);
    await cards[1].trigger('click');
    expect(page.resultView).toBe('enter');
    expect(cards[1].attributes('aria-pressed')).toBe('true');
    expect(cards[0].attributes('aria-pressed')).toBe('false');
    expect(wrapper.text()).toContain('Create Result');
    const row = [...toEnter].reverse().find((r: any) => !r.record);
    await page.enterResult(row);
    const popup = (wrapper.findComponent(ReadingModal).vm.$ as any).setupState;
    expect(popup.form.start).toBe(row.start);
    expect(popup.measure.id).toBe(row.measure.id);

    page.resultView = 'sign';
    await nextTick();
    expect(page.filteredActuals).toHaveLength(page.kpiPendingSignoff);
    expect(page.filteredActuals.every((r: any) => page.waitingFor(r) !== '—')).toBe(true);
    await cards[2].trigger('click');
    expect(page.resultView).toBe('all');
    expect(wrapper.findAll('thead th').filter((h) => h.text().startsWith('Action'))).toHaveLength(1);
    page.resultView = 'returned';
    await nextTick();
    expect(page.filteredActuals.every((r: any) => r.assurance_state === 'returned')).toBe(true);
    wrapper.unmount();
  });

  it('shows the unit beside the label', () => {
    expect(['percent', 'days', 'number'].map((u) => withUnit('Result', u as any))).toEqual(['Result (%)', 'Result (days)', 'Result']);
    expect(withUnit('Result', 'currency', 'USD')).toBe('Result (USD)');
  });

  it('keeps the signer chosen on a scorecard measure, through edits and new versions', () => {
    const before = JSON.stringify(placementAccountabilitiesStore.value);
    const names = (id: number) => getSignoffRules({ id, measure_id: null }).map(getSignoffHolder);
    const own = { id: 9001, measure_id: null };
    expect(getPlacedSigner(own)).toBe('');
    savePlacedSigner(null, 9001, '201');
    expect(getPlacedSigner(own)).toBe('201');
    expect(names(9001)).toHaveLength(1);

    // The validator who signs first stays when the last signer changes, also in the next version
    const [first] = names(13);
    savePlacedSigner(13, 9002, '207');
    expect(names(9002)[0]).toBe(first);
    expect(getPlacedSigner({ id: 9002, measure_id: null })).toBe('207');
    expect(getPlacedSigner({ id: 13, measure_id: null })).toBe('201');
    const ids = placementAccountabilitiesStore.value.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);

    savePlacedSigner(9001, 9001, '');
    expect(names(9001)).toEqual([]);
    expect(getPlacedSigner({ id: 9003, measure_id: 1 })).toBe('measure');
    placementAccountabilitiesStore.value = JSON.parse(before);
  });

  it('stores a reading as final when nobody has to sign', async () => {
    const vm = await openCreate();
    await pick(vm, '3', '15');
    await nextTick();
    expect(vm.actionLabel).toBe('Save');
    expect(vm.form.dates).toBe(vm.dateOptions.at(-1).value);
    vm.form.actual_value = '10';
    vm.saveActual();
    expect(scorecardMeasureActualsStore.value[0]).toMatchObject({ data_state: 'final', assurance_state: 'not_required' });
  });

  it('enters a missing reading on its page and starts the sign-off', async () => {
    const vm = await open(MeasureActualDetail, '/pms/measure-actuals/6?record=1', '/pms/measure-actuals/:id');
    expect(vm.readingModal.open).toBe(true);
    vm.readingModal.actual_value = '70';
    vm.saveReadingModal();
    expect(vm.readingModal.errors.evidence).not.toBe('');
    vm.readingModal.evidence = [file];
    vm.saveReadingModal();
    const saved = scorecardMeasureActualsStore.value.find((r) => r.id === 6)!;
    expect(saved).toMatchObject({ actual_value: 70, data_state: 'provisional', assurance_state: 'pending' });
    expect(getActualApprovals(6)).toHaveLength(2);
  });
});
