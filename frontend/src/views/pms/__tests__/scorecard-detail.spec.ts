import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import { getScorecardMeasures, getScorecardObjectives, scorecardsStore } from '../scorecardData';
import { buildObjectiveRows, orderMeasures } from '../scorecardObjectiveTree';
import { scorecardMeasureActualsStore } from '../measureActualData';
import ReadingModal from '../ReadingModal.vue';
import { scorecardActivitiesStore } from '../actionPlanData';
import ScorecardDetail from '../ScorecardDetail.vue';
import ScorecardProgress from '../ScorecardProgress.vue';

async function openCard(id: number) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pms/scorecards/:id', component: ScorecardDetail },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(`/pms/scorecards/${id}`);
  const wrapper = mount(ScorecardDetail, { global: { plugins: [router] } });
  const page = (wrapper.vm.$ as any).setupState;
  const firstTab = page.pageTab;
  page.pageTab = 'details';
  await nextTick();
  return { wrapper, page, firstTab };
}

describe('scorecard detail page', () => {
  it('opens on the Action Plan, or Progress without one, once approved, and shows only the plan before that', async () => {
    for (const card of scorecardsStore.value) {
      const { wrapper, page, firstTab } = await openCard(card.id);
      const approved = ['approved', 'agreed', 'locked', 'in_progress', 'evaluated', 'closed'].includes(card.scorecard_state);
      page.pageTab = 'progress';
      await nextTick();
      expect(wrapper.find('.progress-stack').exists()).toBe(approved);
      // Details comes last, and the plan has a tab only when there is one
      const planned = scorecardActivitiesStore.value.some((a) => a.scorecard_id === card.id);
      expect(firstTab).toBe(approved ? (planned ? 'plan' : 'progress') : 'details');
      expect(page.pageTabs.map((t: any) => t.id)).toEqual([
        ...(planned ? ['plan'] : []),
        ...(approved ? ['progress'] : []),
        'details'
      ]);
      if (planned) {
        page.pageTab = 'plan';
        await nextTick();
        expect(wrapper.find('.plan-stack').exists()).toBe(true);
      }
      wrapper.unmount();
    }
  }, 30000);

  it('opens the Action Plan tab when the first activity is created', async () => {
    const id = scorecardsStore.value.find((s) => !scorecardActivitiesStore.value.some((a) => a.scorecard_id === s.id))!.id;
    const { page } = await openCard(id);
    scorecardActivitiesStore.value.push({ ...scorecardActivitiesStore.value[0], id: 9999, scorecard_id: id });
    await nextTick();
    expect(page.pageTab).toBe('plan');
    scorecardActivitiesStore.value.pop();
    await nextTick();
    expect(page.pageTab).not.toBe('plan');
  });

  it('enters a reading from Progress and sends it for sign-off', async () => {
    const wrapper = mount(ScorecardProgress, {
      props: { scorecard: scorecardsStore.value.find((s) => s.id === 3)! },
      global: {
        plugins: [createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] })],
        stubs: { teleport: true }
      }
    });
    const before = scorecardMeasureActualsStore.value.length;
    const page = (wrapper.vm.$ as any).setupState;
    const line = page.groups.flatMap((g: any) => g.lines).find((l: any) => l.openDates > 0);
    const { late } = page.summary;
    page.enter(line);
    await nextTick();
    const popup = (wrapper.findComponent(ReadingModal).vm.$ as any).setupState;
    popup.save();
    expect(popup.errors.actual).toBeTruthy();
    expect(scorecardMeasureActualsStore.value).toHaveLength(before);
    popup.form.actual = '40';
    popup.evidence = [{ id: 1, file_name: 'Proof.pdf', file_size: 1, mime_type: 'application/pdf', uploaded_by: 'A', uploaded_at: '2026-12-28' }];
    popup.save();
    await nextTick();
    expect(scorecardMeasureActualsStore.value).toHaveLength(before + 1);
    expect(scorecardMeasureActualsStore.value[0]).toMatchObject({ scorecard_id: 3, scorecard_measure_id: line.measure.id, actual_value: 40 });
    expect(page.summary.late).toBe(late - 1);
    expect(wrapper.findAll('.reading-row').length).toBeGreaterThan(0);
    wrapper.unmount();
  });

  it('lists every objective and measure exactly once', () => {
    for (const { id } of scorecardsStore.value) {
      const rows = buildObjectiveRows(getScorecardObjectives(id), new Set());
      const ids = (list: Array<{ id: number }>) => list.map((x) => x.id).sort((a, b) => a - b);
      expect(ids(rows.map((r) => r.objective))).toEqual(ids(getScorecardObjectives(id)));
      expect(ids(orderMeasures(rows, getScorecardMeasures(id)))).toEqual(ids(getScorecardMeasures(id)));
    }
  });

  it('closes and reopens a parent objective', async () => {
    const { wrapper, page } = await openCard(7);
    page.detailTab = 'objectives';
    await nextTick();
    const rows = () => wrapper.findAll('.objectives-table tbody tr').length;
    const before = rows();
    await wrapper.find('.tree-toggle').trigger('click');
    expect(rows()).toBe(before - 2);
    expect(page.showObjectiveDrawer).toBe(false);
    await wrapper.find('.tree-toggle').trigger('click');
    expect(rows()).toBe(before);
    wrapper.unmount();
  });

  it('shows the create form tabs in order, and opens each one on every sample', async () => {
    const order = ['Details', 'Perspectives', 'Objectives', 'Measures', 'Standards'];
    for (const card of scorecardsStore.value) {
      const { wrapper, page } = await openCard(card.id);
      const labels = page.detailTabs.map((t: { label: string }) => t.label);
      expect(labels).toEqual(order.filter((l) => labels.includes(l)));
      expect(labels).toEqual(expect.arrayContaining(['Details', 'Objectives', 'Measures']));
      for (const tab of page.detailTabs) {
        page.detailTab = tab.id;
        await nextTick();
        const words = wrapper.findAll('.section-title, .erp-table th, .kv-label').map((e) => e.text());
        expect(words.join('|')).not.toMatch(/Cascad|Dictionary|Rollup Sources|Bucket|Placed/);
      }
      const objective = getScorecardObjectives(card.id)[0];
      const measure = getScorecardMeasures(card.id)[0];
      if (objective) page.openObjectiveDrawer(objective);
      await nextTick();
      if (measure) page.openMeasureDrawer(measure);
      await nextTick();
      wrapper.unmount();
    }
  }, 30000);
});
