import { describe, expect, it } from 'vitest';
import { mount, shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import FormSheet from '../FormSheet.vue';
import FormTemplateDetail from '../FormTemplateDetail.vue';
import FormTemplateCreate from '../FormTemplateCreate.vue';
import {
  getTemplateColumns,
  isFormTemplateLocked,
  makeFormCode,
  performanceFormTemplatesStore
} from '../monitoringSetupData';
import { getUsableFormTemplates } from '../scorecardData';
import { todayIso } from '../../../utils/dateFormat';

async function open(path = '/create') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/create', component: { template: '<div />' } },
      { path: '/:id/edit', component: { template: '<div />' } },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  const wrapper = shallowMount(FormTemplateCreate, { global: { plugins: [router], stubs: { FormEntitySelect: true } } });
  await nextTick();
  return (wrapper.vm.$ as any).setupState;
}

describe('form templates', () => {
  it('makes the codes, the order and the heading groups itself', async () => {
    const vm = await open();
    expect(vm.form.effective_from).toBe(todayIso());
    const before = performanceFormTemplatesStore.value.length;
    vm.handleSave();
    expect(performanceFormTemplatesStore.value).toHaveLength(before);
    expect(vm.problemItems.map((p: any) => p.text)).toContain('Add at least one column.');

    Object.assign(vm.form, { entity_id: '20', name: 'Quarter Sheet', purpose: 'plan', performance_framework_id: '1' });
    const row = (label: string, more = {}) => ({ ...vm.createDefaultColumnRow(), label, ...more });
    vm.columnRows = [
      row('Measure', { source: 'ScorecardMeasure.name' }),
      row('Targets'),
      row('Quarter', { is_child: true, source: 'ScorecardMeasure.target_value' }),
      row('Quarter', { is_child: true, source: 'calculated' })
    ];
    await nextTick();
    vm.handleSave();
    // The heading over the sub-columns needs no field; the calculated one needs its formula
    expect(performanceFormTemplatesStore.value).toHaveLength(before);
    vm.columnRows[3].value_expression = 'actual - target';
    vm.handleSave();
    expect(performanceFormTemplatesStore.value).toHaveLength(before + 1);

    const saved = performanceFormTemplatesStore.value[0];
    expect(saved.code).toBe('QUARTER_SHEET');
    const columns = getTemplateColumns(saved.id);
    expect(columns.map((c) => [c.code, c.parent_code, c.order])).toEqual([
      ['MEASURE', null, 1],
      ['TARGETS', null, 2],
      ['QUARTER', 'TARGETS', 3],
      ['QUARTER_2', 'TARGETS', 4]
    ]);
    expect(columns[1].data_element).toBeNull();
    expect(columns[3]).toMatchObject({ data_element: null, value_expression: 'actual - target', is_editable: false });
    expect(getUsableFormTemplates(['plan'], 1).some((t) => t.id === saved.id)).toBe(true);
    expect(getUsableFormTemplates(['plan'], 2).some((t) => t.id === saved.id)).toBe(false);
  });

  it('has three views, with every column setting in the editor', async () => {
    const vm = await open();
    const keys = () => vm.columnTableCols.map((c: any) => c.key);
    vm.view = 'split';
    expect(keys()).toEqual(['label', 'source']);
    vm.view = 'editor';
    expect(keys()).toEqual(['label', 'source', 'is_required', 'is_editable']);
    // Save from the preview brings the inputs back, or the problems could not be fixed
    vm.view = 'preview';
    vm.handleSave();
    expect(vm.view).not.toBe('preview');
  });

  it('opens in the editor on a small screen, until the user picks a view', async () => {
    const screen = { matches: false, addEventListener: () => {}, removeEventListener: () => {} };
    const before = window.matchMedia;
    window.matchMedia = (() => screen) as any;
    try {
      const vm = await open();
      expect(vm.view).toBe('editor');
      screen.matches = true;
      vm.followScreen();
      expect(vm.view).toBe('split');
      vm.pickView('preview');
      screen.matches = false;
      vm.followScreen();
      expect(vm.view).toBe('preview');
    } finally {
      window.matchMedia = before;
    }
  });

  it('ends the older version the day before the new one starts', async () => {
    const old = performanceFormTemplatesStore.value.find((t) => t.code === 'QUARTER_SHEET')!;
    old.effective_from = '2026-07-08';
    const vm = await open(`/create?cloneFrom=${old.id}`);
    expect(vm.columnRows).toHaveLength(4);
    vm.form.effective_from = '2026-07-08';
    vm.handleSave();
    expect(vm.fieldErrors.effective_from).toContain('version 1');
    vm.form.effective_from = '2027-01-01';
    vm.handleSave();
    expect(old.effective_to).toBe('2026-12-31');
    expect(performanceFormTemplatesStore.value[0]).toMatchObject({ code: 'QUARTER_SHEET', version: 2, effective_to: null });
  });

  it('keeps prescribed forms read-only and offers scorecards only plan forms', () => {
    expect(performanceFormTemplatesStore.value.filter((t) => t.is_system).every(isFormTemplateLocked)).toBe(true);
    expect(getUsableFormTemplates(['plan'], 1).some((t) => t.purpose !== 'plan')).toBe(false);
    expect(getUsableFormTemplates(['plan'], 1, 5).some((t) => t.id === 5)).toBe(true);
    expect(makeFormCode('ዕቅድ', [], 'FORM')).toBe('FORM');
  });

  it('draws the form with its heading groups, and empty rows for paper', async () => {
    const column = (key: string, more = {}) => ({
      key, parent: null, label: key, dataElement: 'ScorecardMeasure.name', formula: null, width: null, visible: true, ...more
    });
    const columns = [
      column('Measure'),
      column('Targets', { dataElement: null }),
      column('Q1', { parent: 'Targets', dataElement: 'ScorecardMeasure.target_value' }),
      column('Q2', { parent: 'Targets', formula: 'actual - target' }),
      column('Hidden', { visible: false })
    ];
    const sheet = mount(FormSheet, { props: { name: 'Quarter Sheet', columns, headerNote: '<p>Fill in ink &amp; sign</p>' } });
    const rows = sheet.findAll('thead tr').map((r) => r.findAll('th').map((h) => h.text()));
    expect(rows).toEqual([['Measure', 'Targets'], ['Q1', 'Q2']]);
    expect(sheet.findAll('thead th')[1].attributes('colspan')).toBe('2');
    expect(sheet.text()).toContain('Fill in ink & sign');
    expect(sheet.find('tbody').text()).toContain('= actual - target');
    await sheet.setProps({ showSamples: false });
    expect(sheet.find('tbody').text()).toBe('');
  });

  it('has its own page with the form, its details and its columns', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/t/:id', component: { template: '<div />' } }, { path: '/:rest(.*)*', component: { template: '<div />' } }]
    });
    await router.push('/t/5');
    const page = mount(FormTemplateDetail, { global: { plugins: [router] } });
    expect(page.find('.form-sheet').exists()).toBe(true);
    expect(page.find('.fact-list').text()).toContain('Form 4');
    expect(page.find('.erp-table').text()).toContain('Under Quarterly Targets');
    expect(page.text()).toContain('This Version Cannot Change');
  });
});
