import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import PerformancePeriodsView from '../PerformancePeriodsView.vue';
import { getPeriodTimePassed, performancePeriodsStore } from '../performancePeriodData';

async function openList() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }]
  });
  await router.push('/pms/periods');
  const wrapper = mount(PerformancePeriodsView, { global: { plugins: [router] } });
  const names = () => wrapper.findAll('.erp-row .cell-primary-title').map((e) => e.text());
  return { wrapper, router, names, page: (wrapper.vm.$ as any).setupState };
}

describe('performance periods list', () => {
  it('lists every period once, with sub-periods in date order under their year', async () => {
    const { wrapper, names } = await openList();
    expect([...names()].sort()).toEqual(performancePeriodsStore.value.map((p) => p.name).sort());
    const start = names().indexOf('FY 2026/27 Annual');
    expect(names().slice(start, start + 4)).toEqual([
      'FY 2026/27 Annual',
      'FY 2026/27 H1',
      'FY 2026/27 Q1',
      'FY 2026/27 H2'
    ]);
    wrapper.unmount();
  });

  it('closes and reopens a year without leaving the list', async () => {
    const { wrapper, router, names } = await openList();
    const before = names().length;
    await wrapper.find('.tree-toggle').trigger('click');
    expect(names().length).toBe(before - 3);
    expect(router.currentRoute.value.path).toBe('/pms/periods');
    await wrapper.find('.tree-toggle').trigger('click');
    expect(names().length).toBe(before);
    wrapper.unmount();
  });

  it('keeps the year above a found sub-period, but does not select it', async () => {
    const { wrapper, names, page } = await openList();
    page.searchQuery = 'FY 2026/27 H1';
    await nextTick();
    expect(names()).toEqual(['FY 2026/27 Annual', 'FY 2026/27 H1']);
    page.toggleSelectAll(true);
    expect(page.selectedRowIds).toEqual([2]);
    wrapper.unmount();
  });
});

it('works out the time passed from the period dates', () => {
  const period = { period_start: '2026-07-01', period_end: '2026-07-10' };
  expect(getPeriodTimePassed(period, '2026-06-30')).toEqual({ percent: 0, caption: 'Starts in 1 day' });
  expect(getPeriodTimePassed(period, '2026-07-05')).toEqual({ percent: 50, caption: '5 days left' });
  expect(getPeriodTimePassed(period, '2026-07-10')).toEqual({ percent: 100, caption: 'Last day' });
  expect(getPeriodTimePassed(period, '2026-07-11')).toEqual({ percent: 100, caption: 'Ended' });
});
