import { describe, expect, it } from 'vitest';
import { mount, shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import { measuresStore } from '../d1/measuresData';
import { operatorFromPolarity, scorecardMeasuresStore, toStoredScorecardMeasure } from '../scorecardData';
import ScorecardCreate from '../ScorecardCreate.vue';

async function openForm() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pms/scorecards/create', component: ScorecardCreate },
      { path: '/pms/scorecards/:id/edit', component: ScorecardCreate },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push('/pms/scorecards/7/edit');
  const wrapper = shallowMount(ScorecardCreate, { global: { plugins: [router] } });
  await nextTick();
  return (wrapper.vm.$ as any).setupState;
}

describe('scorecard measures and targets', () => {
  it('fills a picked measure and starts a new one from the search', async () => {
    const form = await openForm();
    const row = form.measureRows[0];

    row.measure_choice = '2';
    await nextTick();
    expect(row).toMatchObject({ measure_id: '2', name: 'Avg licence processing days', unit: 'days', polarity: 'lower_is_better', frequency: 'monthly', aggregation: 'average' });
    expect(form.getMeasureChoiceError(row)).toBeUndefined();

    form.createMeasureFromSearch(row, 'Files Returned');
    await nextTick();
    expect(row).toMatchObject({ measure_choice: 'custom', measure_id: '', name: 'Files Returned', unit: '' });
    expect(form.getMeasureChoiceError(row)).toBeUndefined();
    const columns = form.measureColumns;
    for (const key of ['indicator_type', 'unit', 'polarity', 'frequency', 'aggregation', 'scoring_method', 'target_value', 'weight_percent']) {
      const column = columns.find((col: { key: string }) => col.key === key);
      expect(column, key).toBeDefined();
      expect(Boolean(column.disabled?.(row)), key).toBe(false);
    }
    row.unit = 'currency';
    row.polarity = 'within_range';
    row.scoring_method = 'qualitative';
    const keys = form.measureColumns.map((col: { key: string }) => col.key);
    expect(keys).toEqual(expect.arrayContaining(['currency_id', 'range_min', 'range_max', 'rating_scale_id']));
    expect(form.measureChoiceOptions(row)[0].label).toBe('Files Returned');
  });

  it('adds a finished new measure to the Measures page once, shared', async () => {
    const form = await openForm();
    const [first, second] = form.measureRows;
    for (const row of [first, second]) {
      form.createMeasureFromSearch(row, 'Files Returned');
      Object.assign(row, {
        component_of: '', unit: 'number', polarity: 'lower_is_better', frequency: 'monthly',
        aggregation: 'sum', scoring_method: 'linear'
      });
    }
    const before = measuresStore.value.length;
    expect(form.addNewMeasures().size).toBe(0);

    first.indicator_type = 'lag';
    second.indicator_type = 'lag';
    const ids = form.addNewMeasures();
    expect(measuresStore.value.length).toBe(before + 1);
    expect(ids.get(first.id)).toBe(ids.get(second.id));
    expect(measuresStore.value[0]).toMatchObject({
      name: 'Files Returned', unit: 'number', is_shared: true, state: 'active', indicator_type: 'lag'
    });
  });

  it('offers one Linear method, capped only when a cap is set', async () => {
    const form = await openForm();
    const row = { ...form.measureRows[0], measure_id: '', scoring_method: 'linear', score_cap_percent: 110 };
    const labels = form.scoringOptionsFor(row).map((o: { label: string }) => o.label);
    expect(labels.filter((l: string) => l.includes('Linear'))).toEqual(['Linear']);
    expect(form.savedScoringMethod(row)).toBe('capped_linear');
    expect(form.savedScoringMethod({ ...row, score_cap_percent: '' })).toBe('linear');
  });

  it('sets both target dates from one pick and keeps loaded dates', async () => {
    const form = await openForm();
    const target = form.targetRows[0];
    const [start, end] = [target.bucket_start, target.bucket_end];
    expect(target.window).toBe(`${start}|${end}`);
    expect(form.getWindowError(target)).toBeUndefined();

    form.targetRows = [target];
    await nextTick();
    const other = form.targetWindowOptions(target).find((o: { value: string }) => o.value !== target.window);
    target.window = other.value;
    await nextTick();
    expect(`${target.bucket_start}|${target.bucket_end}`).toBe(other.value);
  });

  it('starts a target at the measure frequency and offers only the same or longer intervals', async () => {
    const form = await openForm();
    const measure = form.measureRows[0];
    measure.frequency = 'quarterly';
    form.targetRows = [{ ...form.targetRows[0], measure_row_id: '', bucket: '', bucket_start: '', bucket_end: '', window: '' }];
    await nextTick();

    const target = form.targetRows[0];
    target.measure_row_id = String(measure.id);
    await nextTick();
    expect(target.bucket).toBe('quarter');
    expect(target.window).not.toBe('');
    const offered = form.bucketOptionsFor(target).map((b: { value: string }) => b.value);
    expect(offered).toContain('half_year');
    expect(offered).not.toContain('month');

    target.bucket = 'half_year';
    await nextTick();
    expect(target.bucket).toBe('half_year');
  });
});

describe('adding from a dropdown search', () => {
  it('offers Add only when nothing matches exactly, and emits the text', async () => {
    const wrapper = mount(FormSelect, {
      props: { options: [{ value: '1', label: 'Stock cover days' }], searchable: true, createLabel: 'Add', teleport: false }
    });
    await wrapper.find('button').trigger('click');
    const search = wrapper.find('.qmt-select-search__input');
    await search.setValue('stock cover days');
    expect(wrapper.find('.qmt-select-create').exists()).toBe(false);
    await search.setValue('Files Returned');
    expect(wrapper.find('.qmt-select-create').text()).toBe('Add "Files Returned"');
    await search.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('create')).toEqual([['Files Returned']]);
  });
});

describe('what a scorecard stores for a picked measure', () => {
  const full = () => scorecardMeasuresStore.value.find((m) => m.id === 3)!;

  it('stores only what differs and reads the rest from the measure', () => {
    const same = toStoredScorecardMeasure(full());
    expect(same).toMatchObject({ measure_id: 2, unit: null, polarity: null, frequency: null, scoring_method: null });

    const changed = toStoredScorecardMeasure({ ...full(), frequency: 'quarterly' });
    expect(changed).toMatchObject({ frequency: 'quarterly', scoring_method: null });
    expect(measuresStore.value.find((m) => m.id === 2)!.frequency).toBe('monthly');
    expect(full()).toMatchObject({ unit: 'days', polarity: 'lower_is_better', frequency: 'monthly', aggregation: 'average' });
  });

  it('keeps the full definition of a one-off measure', () => {
    const oneOff = scorecardMeasuresStore.value.find((m) => m.id === 2)!;
    expect(toStoredScorecardMeasure(oneOff)).toMatchObject({ measure_id: null, unit: 'percent', frequency: 'quarterly' });
  });

  it('reads the operator from the polarity and saves it only when it differs', () => {
    expect(operatorFromPolarity('higher_is_better')).toBe('at_least');
    expect(operatorFromPolarity('lower_is_better')).toBe('at_most');
    expect(operatorFromPolarity('within_range')).toBeNull();

    expect(full().target_operator).toBe('at_most');
    expect(toStoredScorecardMeasure(full()).target_operator).toBeNull();
    expect(toStoredScorecardMeasure({ ...full(), target_operator: 'exactly' }).target_operator).toBe('exactly');
  });
});
