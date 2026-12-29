import { beforeEach, describe, expect, it } from 'vitest';
import { mount, shallowMount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import '../monitoringSetupData';
import { scorecardActivityTargetsStore } from '../actionPlanData';
import { scorecardMeasureActualsStore } from '../measureActualData';
import { getUsableFormTemplates, pmsFormTemplatesCatalog } from '../scorecardData';
import ProgressReportCreate from '../ProgressReportCreate.vue';
import ProgressReportDetail from '../ProgressReportDetail.vue';
import ProgressReportsView from '../ProgressReportsView.vue';
import {
  canChangeReport,
  getCompiledActualsForReport,
  getReportApprovals,
  getReportSubmitBlocker,
  listReportWindows,
  releaseReportResults,
  progressReportApprovalsStore,
  progressReportSourcesStore,
  progressReportsStore,
  startReportReview,
  submitReport
} from '../progressReportData';

const seeds = [progressReportsStore, progressReportSourcesStore, progressReportApprovalsStore].map(
  (store) => [store, JSON.stringify(store.value)] as const
);
const report = (id: number) => progressReportsStore.value.find((r) => r.id === id)!;

async function open(component: any, path: string, pattern: string, full = false) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: pattern, component: { template: '<div />' } },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  return (full ? mount : shallowMount)(component, { global: { plugins: [router] } });
}

describe('progress reports', () => {
  beforeEach(() => {
    seeds.forEach(([store, json]) => ((store as any).value = JSON.parse(json)));
  });

  it('only stores an edited draft', async () => {
    const vm = (await open(ProgressReportCreate, '/r/519/edit', '/r/:id/edit')).vm as any;
    vm.form.report_text = 'New text';
    vm.handleSave(false);
    expect(report(519).report_text).toBe('New text');
    expect(report(519).report_state).toBe('draft');
    expect(report(519).submitted_at).toBeNull();
    expect(getReportApprovals(519)).toHaveLength(0);
  });

  it('goes to the closest manager, then the general manager', () => {
    submitReport(report(513));
    expect(getReportApprovals(513).map((a) => [a.step_name, a.approver_employee_id, a.approval_state])).toEqual([
      ['Closest Manager', 202, 'pending'],
      ['General Manager', 201, 'pending']
    ]);
  });

  it('asks one person to sign once', () => {
    submitReport(report(516));
    expect(getReportApprovals(516).map((a) => a.approver_employee_id)).toEqual([44]);
  });

  it('offers the report forms set up for the framework', async () => {
    const vm = (await open(ProgressReportCreate, '/r/create?scorecardId=3', '/r/create')).vm as any;
    expect(vm.templateOptions.map((o: any) => o.label)).toEqual(['Weekly Report', 'Monthly Report']);
  });

  it('offers dates that began and have no report yet', async () => {
    const vm = (await open(ProgressReportCreate, '/r/create?scorecardId=2', '/r/create')).vm as any;
    vm.form.bucket = 'month';
    await nextTick();
    const all = listReportWindows(2, 'month').map((w) => `${w.start}|${w.end}`);
    const offered = vm.windowOptions.map((o: any) => o.value);
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.length).toBeLessThan(all.length);
    expect(all).toEqual(expect.arrayContaining(offered));
    vm.reportWindow = offered[0];
    vm.handleSave(false);
    const created = progressReportsStore.value[0];
    expect(created.report_state).toBe('submitted');
    expect(`${created.period_from}|${created.period_to}`).toBe(offered[0]);
    expect(getReportApprovals(created.id).length).toBeGreaterThan(0);
  });

  it('picks a day on the calendar and says why one cannot be used', async () => {
    const vm = (await open(ProgressReportCreate, '/r/create?scorecardId=2', '/r/create')).vm as any;
    vm.form.bucket = 'day';
    vm.reportDay = '2026-08-12';
    expect(vm.form.period_to).toBe('2026-08-12');
    expect(vm.dayProblem).toBe('');
    vm.reportDay = '2025-01-01';
    expect(vm.dayProblem).toContain('outside');
    vm.reportDay = '2099-01-01';
    expect(vm.collectErrors().window).toContain('not come yet');
    vm.reportDay = '2026-08-12';
    vm.handleSave(false);
    const again = (await open(ProgressReportCreate, '/r/create?scorecardId=2', '/r/create')).vm as any;
    again.form.bucket = 'day';
    again.reportDay = '2026-08-12';
    expect(again.dayProblem).toContain('already reports');
  });

  it('takes only lower reports of the same dates', async () => {
    const r = report(519);
    progressReportSourcesStore.value = progressReportSourcesStore.value.filter((s) => s.progress_report_id !== 519);
    expect(getReportSubmitBlocker(r)).toContain('at least one');
    const add = (id: number) =>
      progressReportSourcesStore.value.push({ id: 900 + id, entity_id: 20, progress_report_id: 519, source_progress_report_id: id, note: null, state: 'active' });
    add(512);
    expect(getReportSubmitBlocker(r)).toBe('');
    add(518);
    expect(getReportSubmitBlocker(r)).toContain('dates are outside');
  });

  it('always shows Details, and adds Integrated Reports when the box is ticked', async () => {
    const vm = (await open(ProgressReportCreate, '/r/create', '/r/create')).vm as any;
    const tabs = () => vm.formTabs.map((t: any) => t.label);
    expect(tabs()).toEqual(['Details']);
    vm.form.is_integrated = true;
    expect(tabs()).toEqual(['Details', 'Integrated Reports']);
    expect(vm.activeTab).toBe('details');
    vm.activeTab = 'sources';
    await nextTick();
    vm.form.is_integrated = false;
    await nextTick();
    expect(vm.activeTab).toBe('details');
  });

  it('can only integrate when there are reports below for the dates', async () => {
    const vm = (await open(ProgressReportCreate, '/r/create?scorecardId=2', '/r/create')).vm as any;
    expect(vm.cannotIntegrate).toBe(true);
    expect(vm.addSourceBlocked).toContain('dates first');
    vm.form.bucket = 'own_dates';
    vm.form.period_from = '2026-08-10';
    vm.form.period_to = '2026-08-14';
    expect(vm.cannotIntegrate).toBe(false);
    // 513 has the same dates but was rejected
    expect(vm.sourceReportOptions.map((o: any) => o.value)).toEqual(['512']);
    vm.form.is_integrated = true;
    vm.form.period_from = vm.form.period_to = '2026-12-01';
    expect(vm.addSourceBlocked).toContain('no accepted reports');
    expect(vm.cannotIntegrate).toBe(false);
    vm.form.is_integrated = false;
    expect(vm.cannotIntegrate).toBe(true);
    vm.form.scorecard_id = '3';
    expect(vm.addSourceBlocked).toContain('no scorecards below');
  });

  it('checks each source report and keeps its note', async () => {
    const page = await open(ProgressReportCreate, '/r/519/edit', '/r/:id/edit', true);
    const vm = page.vm as any;
    vm.activeTab = 'sources';
    await nextTick();
    expect(page.text()).toContain('Accepted reports of the scorecards below');
    vm.sourceRows = [
      { id: 1, source_progress_report_id: '512', note: 'Taken whole' },
      { id: 2, source_progress_report_id: '513', note: '' }
    ];
    expect(vm.collectProblems(false).map((p: any) => p.text)).toEqual(['PRR-2018EC-0513: it is not accepted yet.']);
    vm.sourceRows = vm.sourceRows.slice(0, 1);
    vm.handleSave(false);
    const saved = progressReportSourcesStore.value.filter((s) => s.progress_report_id === 519);
    expect(saved.map((s) => [s.source_progress_report_id, s.note])).toEqual([[512, 'Taken whole']]);
  });

  it('leaves accepting to the report page', async () => {
    const vm = (await open(ProgressReportsView, '/r', '/r')).vm as any;
    expect(vm.canMoveStatus(report(512))).toBe(false);
    const next = (id: number) => vm.nextStatuses(report(id)).map((o: any) => o.value);
    expect(next(513)).toEqual(['submitted']);
    expect(next(516)).toEqual(['in_review', 'accepted', 'rejected']);
    expect(next(514)).toEqual(['accepted', 'rejected']);
    vm.submitReportFromRow(report(513));
    expect(report(513).report_state).toBe('submitted');
    startReportReview(report(513));
    expect(report(513).report_state).toBe('in_review');
    expect(getReportApprovals(513)[0].seen_at).toBeTruthy();
  });

  it('uses the same words as the other pages', async () => {
    for (const [component, path, pattern] of [
      [ProgressReportDetail, '/r/512', '/r/:id'],
      [ProgressReportsView, '/r', '/r'],
      [ProgressReportCreate, '/r/519/edit', '/r/:id/edit']
    ] as const) {
      const text = (await open(component, path, pattern, true)).text();
      expect(text).not.toMatch(/\b(Actuals?|Buckets?|Window|Descendant)\b/);
    }
  });

  it('shows a result in one report only', () => {
    const base = { scorecard_id: 1, scorecard_measure_id: null };
    for (const id of [512, 514, 520]) {
      const carried = scorecardMeasureActualsStore.value.filter((r) => r.progress_report_id === id);
      expect(carried.length).toBeGreaterThan(0);
      for (const r of carried) {
        const other = { ...base, id: 9999, scorecard_id: r.scorecard_id, period_from: r.bucket_start, period_to: r.bucket_end };
        expect(getCompiledActualsForReport(other).map((x) => x.id)).not.toContain(r.id);
      }
    }
  });

  it('closes a sent or accepted report to changes', () => {
    expect([512, 513, 514, 516, 519].map((id) => canChangeReport(report(id)))).toEqual([false, true, false, false, true]);
  });

  it('ties results to the report when it is sent, and frees them when it is deleted', () => {
    const free = scorecardMeasureActualsStore.value.find((r) => !r.progress_report_id && r.state === 'active')!;
    const rec = {
      ...report(519),
      id: 9001,
      scorecard_id: free.scorecard_id,
      period_from: free.bucket_start,
      period_to: free.bucket_end,
      logs: []
    };
    progressReportsStore.value.push(rec);
    submitReport(report(9001));
    expect(free.progress_report_id).toBe(9001);
    releaseReportResults(9001);
    expect(free.progress_report_id).toBeNull();
  });

  it('offers only forms made for the level of the scorecard', () => {
    const form = pmsFormTemplatesCatalog.find((t) => t.id === 8)!;
    form.scorecard_level_id = 1;
    expect(getUsableFormTemplates(['report'], 1, null, 1).map((t) => t.id)).toContain(8);
    expect(getUsableFormTemplates(['report'], 1, null, 2).map((t) => t.id)).not.toContain(8);
    form.scorecard_level_id = null;
  });

  it('keeps the styling of the summary and nothing that can run', async () => {
    const vm = (await open(ProgressReportCreate, '/r/519/edit', '/r/:id/edit')).vm as any;
    vm.form.report_text = '<p onclick="x()">Done <b>well</b></p><script>x()</script><a href="javascript:x()">link</a>';
    vm.handleSave(false);
    expect(report(519).report_text).toBe('<p>Done <b>well</b></p><a>link</a>');
  });

  it('can be put In Review from the report page, without a remark', async () => {
    const page = await open(ProgressReportDetail, '/r/516', '/r/:id', true);
    const vm = page.vm as any;
    const button = () => page.find('.btn-submit-decision').text();
    expect(vm.resolutionOptions.map((o: any) => o.value)).toEqual(['in_review', 'accepted', 'rejected']);
    expect(button()).toBe('Submit');
    expect(page.find('.decision-form textarea').exists()).toBe(true);
    vm.resolution = 'in_review';
    await nextTick();
    expect(button()).toBe('Save');
    expect(page.find('.decision-form textarea').exists()).toBe(false);
    vm.submitDecision();
    await nextTick();
    expect(report(516).report_state).toBe('in_review');
    expect(getReportApprovals(516)[0].approval_state).toBe('pending');
    expect(vm.resolutionOptions.map((o: any) => o.value)).toEqual(['accepted', 'rejected']);
  });

  it('locks the activity results once everyone has accepted, and not before', async () => {
    const targets = () => scorecardActivityTargetsStore.value.filter((t) => t.progress_report_id === 516 && t.actual_value !== null);
    const before = JSON.stringify(scorecardActivityTargetsStore.value);
    expect(targets().length).toBeGreaterThan(0);
    const vm = (await open(ProgressReportDetail, '/r/516', '/r/:id', true)).vm as any;
    const steps = getReportApprovals(516).length;
    for (let i = 0; i < steps; i++) {
      expect(targets().every((t) => t.locked_at === null)).toBe(true);
      vm.resolution = 'accepted';
      vm.remark = 'Checked.';
      vm.submitDecision();
      await nextTick();
    }
    expect(report(516).report_state).toBe('accepted');
    expect(targets().every((t) => t.locked_at !== null && t.locked_by_employee_id !== null)).toBe(true);
    scorecardActivityTargetsStore.value = JSON.parse(before);
  });
});
