import { expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import MeasureShareModal from '../MeasureShareModal.vue';
import ScorecardCreate from '../ScorecardCreate.vue';
import ScorecardDetail from '../ScorecardDetail.vue';
import { sharePath } from '../measureShares';
import {
  getScorecardMeasures,
  scorecardMeasureAssignmentsStore,
  scorecardsStore
} from '../scorecardData';

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/pms/scorecards/create', component: ScorecardCreate },
    { path: '/pms/scorecards/:id/edit', component: ScorecardCreate },
    { path: '/pms/scorecards/:id', component: ScorecardDetail },
    { path: '/:rest(.*)*', component: { template: '<div />' } }
  ]
});
const sharesOf = (id: number) =>
  scorecardMeasureAssignmentsStore.value.filter((a) => a.scorecard_measure_id === id);

it('proposes shares, works out their targets and refuses more than 100% for units', async () => {
  const card = scorecardsStore.value.find((s) => s.id === 7)!;
  const measure = { ...getScorecardMeasures(7)[0], aggregation: 'sum' as const, target_value: 1000 };
  const wrapper = mount(MeasureShareModal, {
    props: { show: true, scorecard: card, measures: [measure], measureId: null },
    global: { plugins: [router], stubs: { teleport: true } }
  });
  const form = (wrapper.vm.$ as any).setupState;
  form.submit();
  await nextTick();
  expect(wrapper.text()).toContain('Measure is required');
  form.pickedId = String(measure.id);
  await nextTick();
  expect(form.rows).toEqual([]);
  expect(form.holderOptions.map((o: any) => o.value)).not.toContain(`unit:${card.organization_unit_id}`);

  form.rows = [form.createShareRow(), form.createShareRow()];
  form.submit();
  await nextTick();
  expect(form.holderTypeError(form.rows[0])).toBe('Shared With is required');
  expect(form.holderOptionsFor(form.rows[0])).toEqual([]);

  // The name lists only the chosen type, and another type empties it
  form.rows[0].holder_type = 'employee';
  const people = form.holderOptionsFor(form.rows[0]).map((o: any) => o.value);
  expect(people.length).toBeGreaterThan(0);
  expect(people.every((v: string) => v.startsWith('employee:'))).toBe(true);
  form.rows[0].holder = people[0];
  form.rows[0].holder_type = 'unit';
  await nextTick();
  expect(form.rows[0].holder).toBe('');

  Object.assign(form.rows[0], { holder_type: 'unit', holder: 'unit:51', contribution_percent: 70 });
  Object.assign(form.rows[1], { holder_type: 'unit', holder: 'unit:52', contribution_percent: 40 });
  await nextTick();
  expect(form.rows.map((r: any) => r.target_value)).toEqual([700, 400]);
  form.submit();
  expect(sharesOf(measure.id)).toHaveLength(0);

  form.rows[0].target_value = 650;
  form.rows[1].contribution_percent = 30;
  await nextTick();
  expect(form.rows.map((r: any) => r.target_value)).toEqual([650, 300]);
  form.submit();
  expect(sharesOf(measure.id).map((a) => [a.organization_unit_id, a.contribution_percent, a.assignment_state])).toEqual([
    [51, 70, 'proposed'],
    [52, 30, 'proposed']
  ]);
  wrapper.unmount();
});

it('approves a share, and rejects one only with a reason', async () => {
  await router.push('/pms/scorecards/7');
  const wrapper = mount(ScorecardDetail, { global: { plugins: [router] } });
  const page = (wrapper.vm.$ as any).setupState;
  const measure = getScorecardMeasures(7)[0];
  page.detailTab = 'measures';
  await nextTick();
  const section = wrapper.find('.shares-card');
  expect(section.text()).toContain('2 to approve');
  expect(section.findAll('button').map((b) => b.text())).toEqual([
    'Share Measure', 'Approve', 'Reject', 'Approve', 'Reject'
  ]);
  const link = wrapper.find('.measures-table .share-count');
  expect(link.text()).toBe('2 shares');
  await link.trigger('click');
  expect(page.showMeasureDrawer).toBe(false);
  expect(wrapper.findAll('.shares-card tr.is-marked')).toHaveLength(2);
  const [first, second] = page.sharesOf(measure.id);
  page.acceptShare(first);
  expect(sharesOf(measure.id)[0].assignment_state).toBe('approved');
  expect(sharesOf(measure.id)[0].approved_at).toBeTruthy();

  page.askRejectReason(second);
  page.confirmRejectShare();
  expect(page.rejectError).toBe('Reason is required');
  page.rejectReason = 'Too much for this unit';
  page.confirmRejectShare();
  expect(sharesOf(measure.id)[1]).toMatchObject({ assignment_state: 'rejected', note: 'Too much for this unit' });
  await nextTick();
  expect(wrapper.find('.shares-card').text()).toContain('Too much for this unit');
  wrapper.unmount();
});

it('opens the right tab ready to fill from the row menus', async () => {
  const open = async (path: string, view: any) => {
    await router.push(path);
    const wrapper = mount(view, { global: { plugins: [router], stubs: { teleport: true } } });
    await new Promise((done) => setTimeout(done, 20));
    return { wrapper, page: (wrapper.vm.$ as any).setupState };
  };
  const saved = getScorecardMeasures(7).length;
  const form = await open('/pms/scorecards/7/edit?add=measure', ScorecardCreate);
  expect(form.page.activeTab).toBe('measures');
  expect(form.page.measureRows).toHaveLength(saved + 1);
  form.wrapper.unmount();

  const fresh = await open('/pms/scorecards/create?periodId=1', ScorecardCreate);
  expect(fresh.page.form.performance_period_id).toBe('1');
  expect(fresh.page.form.entity_id).not.toBe('');
  fresh.wrapper.unmount();

  const detail = await open('/pms/scorecards/2?action=share', ScorecardDetail);
  expect(detail.page.pageTab).toBe('details');
  expect(detail.page.detailTab).toBe('measures');
  expect(detail.page.showShareModal).toBe(true);
  expect(router.currentRoute.value.query).toEqual({});
  detail.wrapper.unmount();
});

it('takes shares on the create form and keeps approved ones that did not change', async () => {
  await router.push('/pms/scorecards/7/edit');
  const wrapper = mount(ScorecardCreate, { global: { plugins: [router], stubs: { teleport: true } } });
  await nextTick();
  const form = (wrapper.vm.$ as any).setupState;
  expect(form.sharesOpen).toBe(false);
  const [first, other] = form.measureRows;
  const before = sharesOf(first.id);
  expect(form.shareRows.map((s: any) => s.id)).toEqual(before.map((a) => a.id));

  Object.assign(other, { aggregation: 'sum', target_value: 1000 });
  form.shareRows = [...form.shareRows, form.createMeasureShareRow(), form.createMeasureShareRow()];
  const added = () => form.shareRows.slice(-2);
  Object.assign(added()[0], { measure_row_id: String(other.id), holder_type: 'unit', holder: 'unit:51', contribution_percent: 70 });
  Object.assign(added()[1], { measure_row_id: String(other.id), holder_type: 'unit', contribution_percent: 40 });
  await nextTick();
  expect(added()[0].target_value).toBe(700);
  expect(form.holderOptionsFor(added()[1]).map((o: any) => o.value)).not.toContain('unit:51');
  const problems = () =>
    form.collectProblems(true).filter((p: any) => p.id.startsWith('share-')).map((p: any) => p.id.split('-').pop());
  expect(problems()).toEqual(['fields']);
  added()[1].holder = 'unit:52';
  expect(problems()).toEqual(['share', 'share']);
  added()[1].contribution_percent = 30;
  other.target_value = 2000;
  await nextTick();
  expect(problems()).toEqual([]);
  expect(added().map((s: any) => s.target_value)).toEqual([1400, 600]);

  form.persistScorecard(true);
  expect(sharesOf(first.id)).toEqual(before);
  expect(sharesOf(other.id).map((a) => [a.organization_unit_id, a.target_value, a.assignment_state])).toEqual([
    [51, 1400, 'proposed'],
    [52, 600, 'proposed']
  ]);
  wrapper.unmount();
});

it('opens Shared With on the edit page while the scorecard can still be edited', async () => {
  const draft = scorecardsStore.value.find((x) => x.scorecard_state === 'draft' && getScorecardMeasures(x.id).length)!;
  const running = scorecardsStore.value.find((x) => x.scorecard_state === 'in_progress')!;
  expect(sharePath(running)).toBe(`/pms/scorecards/${running.id}?action=share`);
  expect(sharePath(draft)).toBe(`/pms/scorecards/${draft.id}/edit?add=share`);

  const open = async (path: string) => {
    await router.push(path);
    const wrapper = mount(ScorecardCreate, { global: { plugins: [router], stubs: { teleport: true } } });
    await new Promise((done) => setTimeout(done, 20));
    return { wrapper, form: (wrapper.vm.$ as any).setupState };
  };
  const saved = getScorecardMeasures(draft.id).flatMap((m) => sharesOf(m.id)).length;
  const fresh = await open(sharePath(draft));
  expect(fresh.form.activeTab).toBe('measures');
  expect(fresh.form.sharesOpen).toBe(true);
  expect(fresh.form.shareRows).toHaveLength(saved + 1);
  fresh.wrapper.unmount();

  // Editing an existing share goes to it instead of adding a row
  const shared = getScorecardMeasures(7).find((m) => sharesOf(m.id).length)!;
  const count = getScorecardMeasures(7).flatMap((m) => sharesOf(m.id)).length;
  const existing = await open(`/pms/scorecards/7/edit?add=share&measureId=${shared.id}`);
  expect(existing.form.sharesOpen).toBe(true);
  expect(existing.form.shareRows).toHaveLength(count);
  existing.wrapper.unmount();
});
