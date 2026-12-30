import { useNotifications } from '../../../composables/useNotifications';
import { formatDisplayDate, formatDisplayDateRange } from '../../../utils/dateFormat';
import { describe, expect, it } from 'vitest';
import { mount, shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import {
  todayIso, addDays, endOfWeek, nextDue, activitiesWithoutWeight, activityPeriod, addActivity, addTotalTarget, myRoleOn,
  scorecardActivityAssignmentsStore,
  activityBucketsFor, activityEvidenceStore, carryOverActivity, changeActivityState, computeActivityCumulativeActual,
  addMonths, computeActivityProgressPercent, getActivityAssignments, getActivityTargets, getPassedDownActivities, laterScorecards, passActivityDown,
  rollUpActuals, scorecardActivitiesStore, scorecardActivityTargetsStore, scorecardsBelow,
  dueTarget, isLateActivity, possibleActivityStates, planGroups, planLines, planSummary, plannableScorecards, reportableTarget
} from '../actionPlanData';
import { SIGNED_IN_EMPLOYEE_ID, getEmployeeRefById, scorecardMeasuresStore, scorecardsStore } from '../scorecardData';
import { performancePeriodsStore } from '../performancePeriodData';
import ActionPlanCreate from '../ActionPlanCreate.vue';
import ActionPlansView from '../ActionPlansView.vue';
import ActivityQuickCreate from '../ActivityQuickCreate.vue';
import ActivityPopups from '../ActivityPopups.vue';
import ScorecardActionPlan from '../ScorecardActionPlan.vue';
import ActivityReportModal from '../ActivityReportModal.vue';
import { useActivityStatus } from '../useActivityStatus';
import { placeAt, resist, swingStep, type Swing } from '../../../composables/useDragCard';
import { targetMetText } from '../useActivityActions';
import ActivityWeightsModal from '../ActivityWeightsModal.vue';
import SplitTargetModal from '../SplitTargetModal.vue';
import { splitTotal } from '../targetWindows';
import { useToast } from '../../../composables/useToast';
import StatusTransitionModal from '../../../components/common/overlays/StatusTransitionModal.vue';
import { statusTransitionModalState } from '../../../composables/useStatusTransitionModal';

const find = (id: number) => scorecardActivitiesStore.value.find((a) => a.id === id)!;

async function open(path: string, component: any) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pms/action-plans/:id/edit', component },
      { path: '/pms/action-plans/:id', component },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  const wrapper = shallowMount(component, { global: { plugins: [router] } });
  await nextTick();
  await nextTick();
  return { wrapper, vm: (wrapper.vm.$ as any).setupState };
}

describe('plan of one scorecard', () => {
  it('lists every objective with its activities, and the ones nobody planned', () => {
    const groups = planGroups(2);
    expect(groups.map((g) => [g.name, g.activities.map((a) => a.id)])).toEqual([
      ['Raise Desk Satisfaction', []],
      ['Timely Fee Reconciliation', []],
      ['Faster Licence Issuance', [3, 7, 8]],
      ['Online Renewal Shift', [9]]
    ]);
    expect(planLines(groups[2].activities, new Set()).map((l) => [l.activity.id, l.depth])).toEqual([[3, 0], [7, 0], [8, 1]]);
    expect(planLines(groups[2].activities, new Set([7])).map((l) => l.activity.id)).toEqual([3, 7]);
    // A step listed under another objective still says what it belongs to
    const step = planGroups(3).find((g) => g.activities.some((a) => a.id === 2))!;
    expect(planLines(step.activities, new Set())[0].stepOf).toBe(find(1).name);
    // A split objective is planned through its parts
    expect(planGroups(7).map((g) => g.name)).not.toContain('Improve Planning Service');
  });

  it('knows what is late and which result is due', () => {
    expect([isLateActivity(find(8)), isLateActivity(find(3)), isLateActivity(find(5))]).toEqual([true, false, true]);
    expect(dueTarget(find(8))?.bucket_start).toBe('2026-11-10');
    expect(reportableTarget(find(9))).toBeUndefined();
    expect(planSummary(2)).toMatchObject({ done: 1, total: 4, unplanned: 2 });
  });

  it('shows the plan of a scorecard, and every activity in the list', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/:rest(.*)*', component: { template: '<div />' } }
      ]
    });
    const page = mount(ScorecardActionPlan, {
      props: { scorecard: scorecardsStore.value.find((s) => s.id === 2)! },
      global: { plugins: [router] }
    });
    expect(page.text()).toContain('Nothing planned yet');
    expect(page.text()).toContain('Scan Paper Files');
    const buttons = page.findAll('button').filter((b) => b.text() === 'Report');
    expect(buttons.length).toBeGreaterThan(0);
    page.unmount();
    const list = mount(ActionPlansView, { global: { plugins: [router] } });
    expect(list.text()).not.toContain('Licensing Scorecard');
    const state = (list.vm.$ as any).setupState;
    state.dueView = 'all';
    await nextTick();
    const ids = () => state.filteredRows.map((r: any) => r.activity.id).sort((a: number, b: number) => a - b);
    // The logged-in employee's own work, and what they answer for
    const active = scorecardActivitiesStore.value.filter(
      (a) => a.state === 'active' && myRoleOn(a, SIGNED_IN_EMPLOYEE_ID) !== null
    );
    expect(active.map((a) => a.id)).toEqual([4, 10, 11, 12, 13, 14]);
    const helped = list.findAll('.board-card').find((x) => x.text().includes('File Pension Returns'))!;
    // Its results are locked, so it is the only card with a lock
    expect(helped.find('.board-lock [role="img"]').attributes('aria-label')).toMatch(/^Results locked by .+ on Oct 12, 2026$/);
    expect(list.findAll('.board-lock')).toHaveLength(1);
    expect(helped.find('.board-my-role').text()).toBe('Support');
    expect(helped.find('.board-owner').text()).toMatch(/Rahel Desta\s*Owner/);
    expect(helped.find('.board-owner img').exists()).toBe(true);
    const checked = list.findAll('.board-card').filter((x) => x.text().includes('Accountable'));
    expect(checked).toHaveLength(1);
    expect(checked[0].text()).toMatch(/Rahel Desta\s*Owner/);
    expect(list.findAll('.board-my-role').map((x) => x.text()).sort()).toEqual(['Accountable', 'Support']);
    // Opening it says what is asked of them, and leaves the result to the owner
    await checked[0].trigger('click');
    const dossier = document.querySelector('.qmt-base-modal-card')!;
    expect(dossier.textContent).toContain('You Are Accountable');
    expect(dossier.textContent).toContain('Your part: Checks the reconciliation');
    // The missing document is asked of the owner, not of the person who checks it
    expect(dossier.textContent).toContain('Waiting for Evidence');
    expect(dossier.textContent).toContain('Rahel Desta needs to attach a document');
    expect(dossier.textContent).not.toContain('Attach Document');
    const enter = Array.from(dossier.querySelectorAll('button')).filter((b) => /(Enter|Edit) Result/.test(b.textContent ?? ''));
    expect(enter.every((b) => b.disabled)).toBe(true);
    list.findComponent({ name: 'ActivityModal' }).vm.$emit('update:activityId', null);
    await nextTick();
    state.filterRole = 'accountable';
    expect(ids()).toEqual([4]);
    state.filterRole = 'support';
    expect(ids()).toEqual([14]);
    state.filterRole = 'doing';
    expect(ids()).toEqual([10, 11, 12, 13]);
    state.filterRole = '';
    await nextTick();
    expect(ids()).toEqual(active.map((a) => a.id).sort((a, b) => a - b));
    // The scorecard is in the popup, not on the card
    expect(list.find('.board-card a').exists()).toBe(false);
    // The board holds the same activities, by status
    const onBoard = () => state.boardColumns.flatMap((c: any) => c.rows.map((r: any) => r.activity.id)).sort((a: number, b: number) => a - b);
    expect(onBoard()).toEqual(ids());
    expect(list.findAll('.board-card')).toHaveLength(active.length);
    // Roles show only on cards someone else has a role on, and open in a menu
    const strips = list.findAll('.board-card').filter((x) => x.text().includes('Review Monthly Close')).map((x) => x.find('.board-roles'));
    expect(list.findAll('.board-roles')).toHaveLength(4);
    // Photos and a fixed text; names are in the menu
    expect(strips[0].text()).toContain('Linked Roles');
    expect(strips[0].text()).not.toContain('Rahel Desta');
    expect(strips[0].findAll('.qmt-avatar-group__item:not(.qmt-avatar-group__overflow)').length).toBeLessThanOrEqual(3);
    await strips[0].trigger('click');
    const menu = document.querySelector('.qmt-avatar-roster-menu')!;
    ['Rahel Desta', 'Support', 'Prepares the reconciliation pack.', 'You'].forEach((t) => expect(menu.textContent).toContain(t));
    await strips[0].trigger('click');
    // Cards waiting for a result stand out
    const due = active.filter((a) => dueTarget(a)).map((a) => a.id);
    expect(due.length).toBeGreaterThan(0);
    expect(list.findAll('.board-card .board-due')).toHaveLength(due.length);
    // They come first in their column, whichever way the list is sorted
    for (const order of ['asc', 'desc']) {
      state.sortOrder = order;
      for (const col of state.boardColumns) {
        const flags = col.rows.map((x: any) => Number(x.reportDue));
        expect(flags).toEqual([...flags].sort((a: number, b: number) => b - a));
      }
    }
    state.sortOrder = 'asc';
    // The board stays on the screen, and cards scroll inside their column
    expect((list.find('.board').element as HTMLElement).style.height).toMatch(/^\d+px$/);
    expect(list.findAll('.board-list .board-card')).toHaveLength(active.length);
    // A held finger lifts a card and drops it on another column; a swipe only scrolls
    const finger = (x: number) => ({ touches: [{ clientX: x, clientY: 10 }] });
    const touched = active.find((a) => a.activity_state === 'planned')!;
    const held = list.findAll('.board-column[aria-label="Planned"] .board-card').find((x) => x.text().includes(touched.name))!;
    const under = () => list.find('[data-state="in_progress"]').element;
    const original = document.elementFromPoint;
    document.elementFromPoint = under as any;
    await held.trigger('touchstart', finger(10));
    await held.trigger('touchmove', finger(60));
    await new Promise((done) => setTimeout(done, 330));
    expect(state.dragged).toBeNull();
    await held.trigger('touchstart', finger(10));
    await new Promise((done) => setTimeout(done, 330));
    expect(state.dragged?.id).toBe(touched.id);
    await held.trigger('touchmove', finger(300));
    await held.trigger('touchend', { touches: [] });
    expect([touched.activity_state, state.dragged]).toEqual(['in_progress', null]);
    touched.activity_state = 'planned';
    document.elementFromPoint = original;
    await nextTick();
    // The badges explain themselves on hover, and a due report has the flag a folded column shows
    expect(list.findAll('.board-due').length).toBeGreaterThan(0);
    list.findAll('.board-due').forEach((b) => expect(b.find('svg').exists()).toBe(true));
    expect(state.dueTip({ notMine: true, owner: 'Rahel' })).toBe('Waiting for Rahel to enter the result');
    expect(state.roleTip({ myRole: 'support', owner: 'Rahel' })).toBe("Rahel's task. You help with it.");
    // A column folds to a strip and opens again
    const cardsIn = (label: string) => list.find(`.board-column[aria-label="${label}"]`).findAll('.board-card').length;
    const planned0 = cardsIn('Planned');
    await list.find('[aria-label="Collapse Planned"]').trigger('click');
    expect([cardsIn('Planned'), state.folded]).toEqual([0, ['planned']]);
    // It keeps the height its cards had, and follows their number
    state.foldSizes = { planned: { frame: 60, card: 100 } };
    expect(state.foldedHeight('planned', 3).minHeight).toContain('360px');
    expect(state.foldedHeight('planned', 1).minHeight).toContain('160px');
    expect(state.foldedHeight('done', 3)).toEqual({});
    // An empty one keeps only the smallest height
    expect(state.foldedHeight('planned', 0)).toEqual({});
    await list.find('[aria-label="Expand Planned"]').trigger('click');
    expect(cardsIn('Planned')).toBe(planned0);
    // Both views share one top row: switching moves nothing in it and keeps what was typed and picked
    const bar = () => ['.table-section-card', '.search-box-input', '.filter-toggle-btn', '[role="tablist"]'].map((q) => list.find(q).element);
    const before = bar();
    expect(list.find('.table-section-card .board').exists()).toBe(false);
    state.filterScorecard = '5';
    state.activityView = 'reports';
    state.viewMode = 'table';
    await nextTick();
    expect(bar()).toEqual(before);
    expect(list.findAll('.table-section-card')).toHaveLength(1);
    expect([list.find('.board').exists(), list.findAll('.erp-row').length]).toEqual([false, due.length]);
    expect(ids()).toEqual(due);
    state.filterStatus = 'done';
    state.viewMode = 'cards';
    await nextTick();
    expect([ids(), state.filterScorecard, state.filterStatus]).toEqual([due, '5', '']);
    state.resetFilters();
    await nextTick();
    expect(ids()).toHaveLength(active.length);
    // The lifted card is a solid copy that goes away again
    const source = list.findAll('.board-card')[0];
    await source.trigger('dragstart');
    expect(list.findAll('.board > .board-card')).toHaveLength(1);
    state.endDrag();
    expect(list.findAll('.board > .board-card')).toHaveLength(0);
    await new Promise((done) => setTimeout(done));
    state.endDrag();
    // Dragging a planned card to In Progress changes its status
    const planned = active.find((a) => a.activity_state === 'planned')!;
    const column = (label: string) => list.find(`.board-column[aria-label="${label}"]`);
    state.dragged = planned;
    await nextTick();
    expect(column('Dropped').exists()).toBe(true);
    // The column opens up while the card is over it, and closes when it leaves
    state.liftedHeight = 150;
    await column('In Progress').trigger('dragover');
    // The space opens where the card is held: at the top, between two cards or at the end
    const heights = () => column('In Progress').findAll('.board-drop-room').map((x) => (x.element as HTMLElement).style.height);
    const room = () => heights().find(Boolean) ?? '';
    for (const at of [0, 1, heights().length - 1]) {
      state.dropAt = at;
      await nextTick();
      expect(heights().map(Boolean).indexOf(true)).toBe(at);
    }
    expect([column('In Progress').classes('is-drop-target'), room()]).toEqual([true, '150px']);
    await column('In Progress').trigger('dragleave');
    expect([list.findAll('.is-drop-target').length, room()]).toEqual([0, '']);
    // An empty column shows the card's place instead of its empty text
    const empty = list.findAll('.board-column').find((x) => x.text().includes('Nothing here') && state.canDropOn(x.attributes('data-state')));
    if (empty) {
      await empty.trigger('dragover');
      expect(empty.text()).not.toContain('Nothing here');
      await empty.trigger('dragleave');
      expect(empty.text()).toContain('Nothing here');
    }
    await column('In Progress').trigger('drop');
    expect([planned.activity_state, state.dragged]).toEqual(['in_progress', null]);
    // And back again, also from Done
    for (const [label, value] of [['Done', 'done'], ['Planned', 'planned']]) {
      state.dragged = planned;
      await nextTick();
      await column(label).trigger('drop');
      expect(planned.activity_state).toBe(value);
    }
    // A card stays where it was put, also within its own column, until a sort is chosen
    const inProgress = () => state.boardColumns.find((x: any) => x.value === 'in_progress').rows.map((r: any) => r.activity.id);
    const start = inProgress();
    expect(start.length).toBeGreaterThan(2);
    const last = start[start.length - 1];
    state.dragged = find(last);
    state.dropAt = 1;
    state.moveTo('in_progress');
    expect(inProgress()).toEqual([start[0], last, ...start.slice(1, -1)]);
    state.sortOrder = 'desc';
    await nextTick();
    state.sortOrder = 'asc';
    await nextTick();
    expect(inProgress()).toEqual(start);
    await nextTick();
    state.activityView = 'late';
    expect(ids()).toEqual(active.filter(isLateActivity).map((a) => a.id).sort((a, b) => a - b));
    state.activityView = '';
    state.searchQuery = 'tax returns';
    await nextTick();
    expect(ids()).toEqual(active.filter((a) => a.name.toLowerCase().includes('tax returns')).map((a) => a.id));
    (list.findComponent(ActivityPopups).vm as any).rowMenu(find(3), { scorecardLink: true }).find((i: any) => i.key === 'scorecard').onClick();
    await new Promise((done) => setTimeout(done));
    expect(router.currentRoute.value.fullPath).toBe('/pms/scorecards/2?tab=plan');
    list.unmount();
  });
});

describe('percent of target met', () => {
  it('says what the percent is about, and stays quiet with nothing to compare', () => {
    expect(targetMetText(37.5, 'higher_is_better')).toBe('37.5% of target met');
    expect(targetMetText(120, 'higher_is_better')).toBe('120% of target met');
    expect(targetMetText(400, 'lower_is_better')).toBe('Target met');
    expect(targetMetText(null, null)).toBe('');
  });
});

describe('action plan', () => {
  it('opens a card in a popup that holds the menu, the status and the whole record', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    await router.push('/pms/action-plans');
    const list = mount(ActionPlansView, { global: { plugins: [router] }, attachTo: document.body });
    expect(list.findAll('.board-card [aria-label="More actions"]')).toHaveLength(0);
    const card = list.findAll('.board-card').find((x) => x.text().includes('Review Monthly Close'))!;
    expect(card.find('.qmt-progress').exists()).toBe(false);
    expect(card.text()).toMatch(/Result: (None yet, target )?\d/);
    await card.trigger('click');
    const popup = document.querySelector('.qmt-base-modal-card')!;
    expect(router.currentRoute.value.path).toBe('/pms/action-plans');
    ['Target', 'Result', 'Targets', 'Evidence', 'Details', 'Roles', 'Scoring'].forEach((t) =>
      expect(popup.textContent).toContain(t)
    );
    // Targets come first; side information starts folded
    expect(popup.querySelector('.block-title')?.textContent).toBe('Targets');
    const details = Array.from(popup.querySelectorAll<HTMLElement>('.qmt-collapsible__header')).find((h) => h.textContent?.includes('Details'))!;
    expect(popup.textContent).not.toContain('Period');
    details.click();
    await list.vm.$nextTick();
    expect(popup.textContent).toContain('Period');
    expect(popup.querySelector('.activity-title [title="Click to change status"]')).not.toBeNull();
    const popups = (list.findComponent(ActivityPopups).vm.$ as any).setupState;
    // A link in the popup leaves the page and closes it
    await list.vm.$nextTick();
    const link = document.querySelector<HTMLAnchorElement>('.qmt-base-modal-card a.text-link')!;
    expect(link.getAttribute('href')).toMatch(/^\/pms\/scorecards\/\d+\?tab=plan$/);
    await router.push(link.getAttribute('href')!);
    expect(popups.openId).toBeNull();
    list.unmount();
  });

  it('edits on a page from Action Plans, and in a drawer over another page', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    await router.push('/pms/action-plans');
    const holder = mount(ActivityPopups, { global: { plugins: [router] }, attachTo: document.body });
    const popups = (holder.vm.$ as any).setupState;
    const edit = () => popups.modalMenu(find(10)).find((m: any) => m.key === 'edit').onClick();
    popups.open(find(10));
    edit();
    await new Promise((done) => setTimeout(done, 0));
    expect([router.currentRoute.value.path, popups.openId, popups.editing]).toEqual(['/pms/action-plans/10/edit', null, null]);
    await router.push('/pms/scorecards/5');
    edit();
    await new Promise((done) => setTimeout(done, 0));
    expect([router.currentRoute.value.path, popups.editing.id]).toEqual(['/pms/scorecards/5', 10]);
    expect(document.querySelector('.qmt-drawer-panel')?.textContent).toContain('Edit Activity');
    popups.leaveEdit();
    expect([popups.openId, popups.editing, popups.askDiscard]).toEqual([10, null, false]);
    holder.unmount();
  });

  it('opens the popup from a link that names the activity', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    await router.push('/pms/action-plans?activity=10');
    const list = mount(ActionPlansView, { global: { plugins: [router] }, attachTo: document.body });
    await list.vm.$nextTick();
    expect(document.querySelector('.qmt-base-modal-card')?.textContent).toContain(find(10).name);
    list.unmount();
  });

  it('keeps reported results and the owner when an activity is edited', async () => {
    const before = JSON.stringify(getActivityTargets(1));
    const { wrapper, vm } = await open('/pms/action-plans/1/edit', ActionPlanCreate);
    vm.form.name = 'Examine Files';
    // Even a removed row cannot take its result with it
    vm.targetRows = vm.targetRows.slice(0, 1);
    vm.saveActivity();
    expect(find(1).name).toBe('Examine Files');
    expect(JSON.stringify(getActivityTargets(1))).toBe(before);
    expect([find(1).responsible_employee_id, find(1).job_position_id]).toEqual([204, 83]);
    wrapper.unmount();
  });

  it('opens from a scorecard with only that scorecard chosen, and is not saved yet', async () => {
    const card = plannableScorecards()[0];
    const { wrapper, vm } = await open(`/pms/action-plans/create?scorecardId=${card.id}`, ActionPlanCreate);
    expect([vm.form.scorecard_id, vm.form.entity_id]).toEqual([String(card.id), String(card.entity_id)]);
    expect([vm.form.name, vm.form.due_date]).toEqual(['', '']);
    // Starts today, or on the first day of a period that is not running
    const { start, end } = vm.periodWindow;
    const today = new Date().toISOString().slice(0, 10);
    expect(vm.form.start_date).toBe(today >= start && today <= end ? today : start);
    expect([vm.assignmentRows.length, vm.targetRows.length, vm.isSaved]).toEqual([0, 0, false]);
    wrapper.unmount();
  });

  it('adds targets once a scorecard is chosen, and names the assigned input after its type', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    await router.push(`/pms/action-plans/create?scorecardId=${plannableScorecards()[0].id}`);
    const wrapper = mount(ActionPlanCreate, { global: { plugins: [router], stubs: { teleport: true } } });
    const vm = (wrapper.vm.$ as any).setupState;
    vm.activeTab = 'targets';
    await nextTick();
    const add = () => wrapper.findAll('button').find((b) => b.text().includes('Add Row'))!;
    expect(add().attributes('disabled')).toBeUndefined();
    await add().trigger('click');
    expect(vm.targetRows).toHaveLength(1);
    vm.form.scorecard_id = '';
    await nextTick();
    expect(add().attributes('disabled')).toBeDefined();
    expect(['employee', 'organization_unit', ''].map(vm.holderLabel)).toEqual(['Employee', 'Unit', 'Party']);
    expect(vm.getHolderOptionsForType('employee')[0]).toMatchObject({ description: expect.stringContaining('@'), avatar: expect.any(String) });
    wrapper.unmount();
  });

  it('counts work as mine when I own it, or do or support it by name or position', () => {
    expect([myRoleOn(find(1), 204), myRoleOn(find(1), 202), myRoleOn(find(3), 201)]).toEqual(['doing', 'accountable', 'accountable']);
    const row = { id: 990, entity_id: 20, scorecard_activity_id: 7, role: 'support' as const, employee_id: null, job_position_id: 83, organization_unit_id: null, committee_id: null, note: null, order: 9, state: 'active' as const };
    scorecardActivityAssignmentsStore.value.push(row);
    expect([myRoleOn(find(7), 203), myRoleOn(find(7), 44)]).toEqual(['support', null]);
    scorecardActivityAssignmentsStore.value = scorecardActivityAssignmentsStore.value.filter((a) => a.id !== 990);
  });

  it('keeps both the objective and the initiative of an activity', async () => {
    const { wrapper, vm } = await open('/pms/action-plans/6/edit', ActionPlanCreate);
    const objective = vm.objectiveOptions[0].value;
    const initiative = vm.initiativeOptions[0].value;
    Object.assign(vm.form, {
      activity_group: 'initiative',
      scorecard_objective_id: objective,
      strategic_initiative_id: initiative
    });
    vm.saveActivity();
    expect([find(6).scorecard_objective_id, find(6).strategic_initiative_id]).toEqual([Number(objective), Number(initiative)]);
    wrapper.unmount();
  });

  it('offers calculated dates that do not overlap and follows the tracking depth', async () => {
    const { wrapper, vm } = await open('/pms/action-plans/6/edit', ActionPlanCreate);
    vm.targetRows = [{ id: 1, bucket: 'quarter', window: '2026-07-08|2026-10-10', target_value: 1, is_reported: false }];
    const row = { id: 2, bucket: 'month', window: '', target_value: 1, is_reported: false };
    expect(vm.windowOptionsFor(row).every((o: any) => o.value > '2026-10-10')).toBe(true);
    expect(vm.getWindowError({ ...row, window: '2026-08-07|2026-09-05' })).toBe('Overlaps another target');
    expect(activityBucketsFor(3).map((b) => b.value)).not.toContain('year');
    expect(activityBucketsFor(5).map((b) => b.value)).not.toContain('week');
    wrapper.unmount();
  });

  it('counts work once when a quarter and its days are both listed', () => {
    const total = computeActivityCumulativeActual(1);
    const quarter = getActivityTargets(1)[0];
    scorecardActivityTargetsStore.value.push({ ...quarter, id: 900, bucket: 'day', bucket_start: '2026-08-10', bucket_end: '2026-08-10', actual_value: 2 });
    expect(computeActivityCumulativeActual(1)).toBe(total);
    scorecardActivityTargetsStore.value = scorecardActivityTargetsStore.value.filter((t) => t.id !== 900);
  });

  it('reads a lower-is-better target the right way round', () => {
    const act = find(4);
    act.polarity = 'lower_is_better';
    act.target_value = 2;
    expect(computeActivityProgressPercent(act)).toBe(150);
    getActivityTargets(4)[0].actual_value = 4;
    expect(computeActivityProgressPercent(act)).toBe(50);
  });

  it('moves both ways between statuses, except work already carried over', () => {
    expect(possibleActivityStates(find(7))).toEqual(['planned', 'done', 'delayed', 'dropped', 'carried_over']);
    expect(possibleActivityStates(find(9))).toContain('done');
    expect(possibleActivityStates(find(13))).toEqual(['planned', 'in_progress', 'delayed', 'dropped']);
    expect(possibleActivityStates(find(3))).toEqual([]); // Done with locked results
    const continued = { ...find(3), activity_state: 'carried_over' as const };
    expect(possibleActivityStates(continued)).toContain('in_progress');
    find(9).carried_from_activity_id = 3;
    expect(possibleActivityStates(continued)).toEqual([]);
    find(9).carried_from_activity_id = null;
    let carried = 0;
    useActivityStatus().openActivityStatus(find(6), () => (carried += 1));
    const options = statusTransitionModalState.options;
    expect(options.map((o) => o.value)).toEqual(['in_progress', 'done', 'delayed', 'dropped', 'carried_over']);
    expect(options.filter((o) => o.requiresReason).map((o) => o.value)).toEqual(['delayed', 'dropped']);
    options[4].openPage?.();
    expect(carried).toBe(1);
    statusTransitionModalState.show = false;
  });

  it('keeps a card with locked results in Done, and says so over any other column', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    const wrapper = mount(ActionPlansView, { global: { plugins: [router], stubs: { teleport: true } } });
    await nextTick();
    const vm = wrapper.vm as any;
    const act = find(14);
    vm.dueView = 'all';
    await nextTick();
    const column = (label: string) => wrapper.find(`.board-column[aria-label="${label}"]`);
    // It can be picked up, so the pull back shows
    expect(wrapper.findAll('.board-card').find((x) => x.text().includes(act.name))!.attributes('draggable')).toBe('true');
    vm.dragged = act;
    await nextTick();
    await column('Planned').trigger('dragover');
    expect(column('Planned').classes()).toContain('is-blocked');
    await nextTick();
    expect(column('Planned').text()).toContain('Its results are locked, so it stays in Done.');
    await column('Done').trigger('dragover');
    expect(wrapper.findAll('.is-blocked')).toHaveLength(0);
    await column('Planned').trigger('drop');
    vm.endDrag();
    expect(act.activity_state).toBe('done');
    expect(changeActivityState(act, 'planned')).toContain('locked');
    wrapper.unmount();
    // The card gives way less and less, and never far
    expect(resist(40, 0).x).toBeLessThan(40);
    // The upper half of a card means before it, the lower half after it
    expect([-20, 40, 60, 170, 200, 900].map((y) => placeAt([100, 100], y, 12))).toEqual([0, 0, 1, 2, 2, 2]);
    expect(Math.hypot(resist(900, 900).x, resist(900, 900).y)).toBeLessThanOrEqual(36);
  });

  it('shows what is due today and this week, late work included', async () => {
    expect([endOfWeek('2026-12-29'), endOfWeek('2027-01-03'), addDays('2026-12-31', 1)]).toEqual(['2027-01-03', '2027-01-03', '2027-01-01']);
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    const wrapper = mount(ActionPlansView, { global: { plugins: [router], stubs: { teleport: true } } });
    await nextTick();
    const vm = wrapper.vm as any;
    const ids = () => vm.filteredRows.map((r: any) => r.activity.id).sort((a: number, b: number) => a - b);
    expect(vm.dueView).toBe('week');
    expect(wrapper.findAll('.dates-row [role="tab"]').map((t) => t.text())).toEqual(['All', 'Day', 'Week', 'Month']);
    const pick = async (view: string) => { vm.dueView = view; await nextTick(); };
    await pick('day');
    // 11 is due today, 10 still waits for an earlier result
    expect(ids()).toEqual(expect.arrayContaining([10, 11]));
    expect(ids().every((id: number) => nextDue(find(id)) <= todayIso())).toBe(true);
    expect(wrapper.findAll('.board-column').length).toBeGreaterThan(2);
    await pick('week');
    // The samples follow the real date, so Planned, In Progress and Done always have cards when the page opens
    expect(ids()).toEqual([4, 10, 11, 12, 13, 14]);
    expect(['Planned', 'In Progress', 'Done'].map((x) => wrapper.findAll(`.board-column[aria-label="${x}"] .board-card`).length)).toEqual([1, 3, 2]);
    // Finished work says how much of its target was met; work still going does not
    const met = (x: string) => wrapper.findAll(`.board-column[aria-label="${x}"] .board-met`).map((m) => m.text());
    expect([met('In Progress'), met('Done')]).toEqual([[], ['100% of target met', '100% of target met']]);
    // The bell in the top bar is the only one
    // Three parts: title with the view switch, dates with their tabs, then the usual tools with Create
    const parts = () => [...wrapper.find('.table-section-card').element.children].map((x) => x.className).slice(0, 3);
    expect(parts()).toEqual(['table-header-title-block', 'table-below-title', 'toolbar-wrapper']);
    expect(wrapper.find('.table-header-title-block').findAll('[role="tab"]')).toHaveLength(2);
    expect(wrapper.find('.toolbar-right').text()).toContain('Create Activity');
    // Finishing work keeps its card in sight, under Done
    const today = find(11);
    today.activity_state = 'done';
    const [last] = today.logs;
    today.logs.unshift({ ...last, id: 1, changed_at: todayIso() });
    await nextTick();
    expect(wrapper.find('.board-column[aria-label="Done"]').text()).toContain(today.name);
    today.logs.shift();
    today.activity_state = 'in_progress';
    // New work due later opens All, so it can be seen
    const made = addActivity({ name: 'Later Work', scorecard_id: 5, entity_id: 3, responsible_employee_id: SIGNED_IN_EMPLOYEE_ID, due_date: addDays(todayIso(), 60) }, 'x');
    await nextTick();
    await nextTick();
    expect([vm.dueView, ids().includes(made.id)]).toEqual(['all', true]);
    scorecardActivitiesStore.value = scorecardActivitiesStore.value.filter((a) => a.id !== made.id);
    await nextTick();
    await pick('week');
    // The arrows show one other week by itself, and Today comes back to now
    const step = async (label: string) => { await wrapper.find(`[aria-label="${label}"]`).trigger('click'); await nextTick(); };
    const nextWeek = addActivity({ name: 'Next Week Work', scorecard_id: 5, entity_id: 3, responsible_employee_id: SIGNED_IN_EMPLOYEE_ID, due_date: addDays(endOfWeek(todayIso()), 3) }, 'x');
    await nextTick();
    await nextTick();
    vm.dueView = 'week';
    await nextTick();
    expect(ids()).not.toContain(nextWeek.id);
    await step('Next Week');
    expect(ids()).toContain(nextWeek.id);
    expect(ids()).not.toContain(10);
    expect(wrapper.find('.due-range').text()).toBe(formatDisplayDateRange(addDays(endOfWeek(todayIso()), 1), addDays(endOfWeek(todayIso()), 7)));
    // Another view keeps the date
    await pick('day');
    expect(wrapper.find('.due-range').text()).toBe(formatDisplayDate(addDays(todayIso(), 7)));
    await pick('week');
    const today0 = () => wrapper.findAll('.due-stepper button').find((b) => b.text() === 'Today');
    await today0()!.trigger('click');
    expect([vm.dueDate, ids().includes(10), ids().includes(nextWeek.id), today0()]).toEqual([todayIso(), true, false, undefined]);
    expect([addMonths('2026-12-29', 1), addMonths('2027-01-31', 1), addMonths('2027-01-31', -1)]).toEqual(['2027-01-29', '2027-02-28', '2026-12-31']);
    scorecardActivitiesStore.value = scorecardActivitiesStore.value.filter((a) => a.id !== nextWeek.id);
    await nextTick();
    // The filter icon shows how many filters are on, and nothing else is added
    vm.filterRole = 'accountable';
    await nextTick();
    expect([wrapper.find('.filter-count-badge').text(), wrapper.find('.active-filter-row').exists()]).toEqual(['1', false]);
    vm.filterRole = '';
    // A phone lists them by day, with the status on each card and nothing to drag
    vm.isPhone = true;
    await nextTick();
    expect(vm.dueView).toBe('week');
    // On a very small phone Create Activity is a plus icon that still has its name
    expect(wrapper.find('button[aria-label="Create Activity"]').exists()).toBe(false);
    vm.isTiny = true;
    await nextTick();
    expect(wrapper.find('button[aria-label="Create Activity"]').text()).toBe('');
    expect(wrapper.findAll('button').filter((b) => b.text() === 'Create Activity')).toHaveLength(0);
    expect(wrapper.findAll('.board-title').slice(0, 2).map((x) => x.text())).toEqual(['Late', 'Today']);
    expect(wrapper.findAll('.board-card')).toHaveLength(6);
    expect(wrapper.findAll('.board-card')[0].text()).toContain('In Progress');
    expect(wrapper.findAll('.board-card').every((x) => x.attributes('draggable') === 'false')).toBe(true);
    expect(wrapper.findAll('.is-blocked, .is-drop-target')).toHaveLength(0);
    await wrapper.findAll('.dates-row [role="tab"]')[0].trigger('click');
    expect(wrapper.find('.board-column[aria-label="Planned"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it('sends performance messages only to people with a part in the work, each opening its record', async () => {
    const mine = useNotifications().allNotifications.value.filter((n) => n.module === 'pms');
    expect(mine.map((n) => n.title)).toEqual(['Role Given', 'Scorecard Locked', 'Activity Done', 'Activity Started']);
    const roleOn = (id: number) => getActivityAssignments(id).filter((a) => a.employee_id === SIGNED_IN_EMPLOYEE_ID).map((a) => a.role);
    expect([roleOn(4), roleOn(15), roleOn(16)]).toEqual([['accountable'], ['informed'], ['consulted']]);
    expect([find(15).activity_state, find(16).activity_state]).toEqual(['done', 'in_progress']);
    expect(scorecardsStore.value.find((s) => s.id === 8)!.scorecard_state).toBe('locked');
    mine.filter((n) => n.route!.includes('activity=')).forEach((n) => expect(n.description).toContain(find(Number(n.route!.split('=')[1])).name));
  });

  it('names the person who moved the card in the log', () => {
    const act = find(6);
    changeActivityState(act, 'in_progress');
    expect(act.logs[0].actor).toBe(getEmployeeRefById(SIGNED_IN_EMPLOYEE_ID)!.name);
    changeActivityState(act, 'planned');
  });

  it('warns about activities without a weight, and adds the weights in one popup', async () => {
    const act = find(12);
    const before = act.weight_percent;
    act.weight_percent = null;
    const count = activitiesWithoutWeight(act.scorecard_id).length;
    const { wrapper, vm } = await open('/', ActivityWeightsModal);
    vm.open(act.scorecard_id);
    expect(vm.rows).toHaveLength(count);
    vm.save();
    expect(vm.rows[0].error).toBeTruthy();
    const row = vm.rows.find((r: any) => r.activity.id === act.id);
    vm.rows.forEach((r: any) => (r.error = ''));
    row.weight = '15';
    vm.save();
    expect([act.weight_percent, activitiesWithoutWeight(act.scorecard_id).length]).toEqual([15, count - 1]);
    act.weight_percent = before;
    wrapper.unmount();
  });

  it('splits a total so the parts always add up, and keeps a rate the same each time', async () => {
    expect(splitTotal(12, 12)).toEqual(Array(12).fill(1));
    expect(splitTotal(10, 4)).toHaveLength(4);
    expect(splitTotal(10, 4).reduce((a, b) => a + b, 0)).toBe(10);
    expect(splitTotal(1.5, 4).reduce((a, b) => a + b, 0)).toBeCloseTo(1.5);
    const { wrapper, vm } = await open('/pms/action-plans/12/edit', ActionPlanCreate);
    const popup = mount(SplitTargetModal, {
      props: {
        total: 100, unit: 'number', buckets: [{ value: 'month', label: 'Month' }, { value: 'day', label: 'Day' }],
        period: { start: '2026-07-08', end: '2027-07-07' }, dates: { start: '', end: '' }, replaced: 0,
        reported: [{ start: '2026-07-08', end: '2026-08-06', target: 10 }]
      },
      global: { stubs: { QuickCreateModal: true } }
    });
    const split = popup.vm as any;
    split.open();
    split.save();
    expect(split.error).toBeTruthy();
    expect(split.options.map((o: any) => o.value)).toEqual(['month']);
    split.bucket = 'month';
    // The month with a result keeps its 10, the others share what is left
    expect(split.parts.reduce((sum: number, p: any) => sum + p.target, 0)).toBe(90);
    expect(split.parts.every((p: any) => p.start > '2026-08-06')).toBe(true);
    split.save();
    vm.applySplit(popup.emitted('split')![0][0]);
    expect(vm.targetRows.filter((t: any) => !t.is_reported)).toHaveLength(split.parts.length);
    await popup.setProps({ unit: 'percent' });
    expect(split.parts.every((p: any) => p.target === 100)).toBe(true);
    // Only the months the activity runs in get a target
    await popup.setProps({ dates: { start: '2027-01-11', end: '2027-02-28' } });
    expect(split.parts.length).toBeLessThanOrEqual(3);
    popup.unmount();
    wrapper.unmount();
  });

  it('swings a dragged card against the movement, and past the middle when it stops', () => {
    const run = (from: Swing, velocity: number, frames: number) => {
      const angles: number[] = [];
      let swing = from;
      for (let i = 0; i < frames; i += 1) {
        swing = swingStep(swing, velocity, 1 / 60);
        angles.push(swing.angle);
      }
      return { swing, angles };
    };
    const rest = { angle: 0, speed: 0 };
    const right = run(rest, 800, 60);
    expect(right.swing.angle).toBeGreaterThan(5);
    expect(run(right.swing, -800, 60).swing.angle).toBeLessThan(-5);
    const stopped = run(right.swing, 0, 180);
    expect(Math.min(...stopped.angles)).toBeLessThan(-1);
    expect(Math.abs(stopped.swing.angle)).toBeLessThan(0.1);
    expect(Math.max(...run(rest, 100000, 300).angles)).toBeLessThan(25);
  });

  it('moves a card dropped on a status, and asks for a reason only where one is needed', () => {
    let attaching = 0;
    const { openActivityStatus } = useActivityStatus(undefined, (a) => (attaching = a.id));
    const act = find(6);
    let carried = 0;
    const drop = (to: any) => openActivityStatus(act, () => (carried += 1), to);
    statusTransitionModalState.show = false;
    drop('done'); // Its evidence is still missing, and the message leads to it
    const message = useToast().toasts.value.slice(-1)[0];
    expect([message.title, message.actionLabel]).toEqual(['Attach Evidence First', 'Attach Document']);
    message.onAction?.();
    expect(attaching).toBe(6);
    openActivityStatus(find(4), () => {}, 'done');
    const waiting = useToast().toasts.value.slice(-1)[0];
    expect([waiting.title, waiting.actionLabel]).toEqual(['Waiting for Evidence', undefined]);
    expect(act.activity_state).toBe('planned');
    drop('in_progress');
    drop('planned'); // And back
    expect(act.activity_state).toBe('planned');
    drop('in_progress');
    expect([act.activity_state, statusTransitionModalState.show]).toEqual(['in_progress', false]);
    drop('carried_over');
    expect([act.activity_state, carried]).toEqual(['in_progress', 1]);
    drop('delayed');
    expect([act.activity_state, statusTransitionModalState.show, statusTransitionModalState.selectedValue]).toEqual(['in_progress', true, 'delayed']);
    // The status was picked by the drop, so the popup asks only for the reason
    const popup = mount(StatusTransitionModal, { global: { stubs: { teleport: true } } });
    expect(popup.text()).toContain('Move to Delayed');
    expect([popup.findAll('.status-menu-item').length, popup.findAll('textarea').length]).toEqual([0, 1]);
    popup.unmount();
    // Opened from the badge or menu it still offers every status
    openActivityStatus(act, () => {});
    expect([statusTransitionModalState.reasonOnly, statusTransitionModalState.selectedValue]).toEqual([false, '']);
    statusTransitionModalState.show = false;
    act.activity_state = 'planned';
  });

  it('refuses Done until evidence is attached', () => {
    expect(changeActivityState(find(6), 'done')).toContain('Attach evidence first');
    expect(find(6).activity_state).toBe('planned');
    activityEvidenceStore.value[6] = [{ id: 1, file_name: 'a.pdf', file_size: 1, mime_type: '', uploaded_by: '', uploaded_at: '' }];
    expect(changeActivityState(find(6), 'done')).toBe('');
  });

  it('passes an activity down and adds the results up', () => {
    const act = find(3);
    act.activity_state = 'in_progress';
    scorecardActivityTargetsStore.value.push({ ...getActivityTargets(3)[0], id: 901, bucket: 'quarter', bucket_start: '2026-10-11', bucket_end: '2027-01-07', target_value: 10, actual_value: null, locked_at: null });
    expect(scorecardsBelow(act).map((s) => s.id)).toEqual([3, 4]);
    const copies = [3, 4].map((id) => passActivityDown(act, { scorecard_id: id, scorecard_objective_id: 11, target_value: 22.5 }));
    expect(getPassedDownActivities(3)).toHaveLength(2);
    copies.forEach((c, i) => {
      const [row] = getActivityTargets(c.id);
      expect(row.target_value).toBe(5);
      row.actual_value = i + 3;
      rollUpActuals(c.id);
    });
    expect(scorecardActivityTargetsStore.value.find((t) => t.id === 901)!.actual_value).toBe(7);
  });

  it('carries an unfinished activity to a later scorecard', () => {
    const card = scorecardsStore.value.find((s) => s.id === 3)!;
    expect(laterScorecards(find(2))).toEqual([]);
    scorecardsStore.value.push({ ...card, id: 99, code: 'SC-NEXT', performance_period_id: 3, scorecard_state: 'draft' });
    expect(laterScorecards(find(2)).map((s) => s.id)).toEqual([99]);
    const next = carryOverActivity(find(2), { scorecard_id: 99, scorecard_objective_id: 9, target_value: 300 }, 'Short of staff');
    expect([next.carried_from_activity_id, next.carry_reason, next.activity_state]).toEqual([2, 'Short of staff', 'planned']);
    expect([find(2).activity_state, find(1).activity_state]).toEqual(['carried_over', 'in_progress']);
    scorecardsStore.value = scorecardsStore.value.filter((s) => s.id !== 99);
  });

  it('creates an activity from the short form and fills in the rest', async () => {
    const { wrapper, vm } = await open('/', ActivityQuickCreate);
    const card = plannableScorecards().find((s) => s.employee_id)!;
    vm.open({ scorecardId: card.id });
    const count = scorecardActivitiesStore.value.length;
    vm.save();
    expect(vm.errors.name).toBeTruthy();
    expect(scorecardActivitiesStore.value).toHaveLength(count);
    vm.form.objective_id = vm.objectives[0].value;
    vm.form.name = 'Call Late Suppliers';
    vm.form.target_value = '12';
    vm.form.is_continuous = true;
    expect(vm.fullForm.query).toMatchObject({ continuous: '1', scorecardId: String(card.id), name: 'Call Late Suppliers', target: '12' });
    vm.save();
    const made = scorecardActivitiesStore.value[0];
    expect(made).toMatchObject({
      name: 'Call Late Suppliers', entity_id: card.entity_id, responsible_employee_id: card.employee_id, target_value: 12,
      is_continuous: true, start_date: null, due_date: null,
      activity_state: 'planned', unit: 'number', polarity: 'higher_is_better', scoring_method: 'capped_linear'
    });
    // The total gets its own dates, so a result can be reported on it
    const period = activityPeriod(card.id)!;
    expect(getActivityTargets(made.id)).toMatchObject([{ target_value: 12, bucket_end: period.end, actual_value: null }]);
    const short = addActivity({ name: 'One Week', entity_id: card.entity_id, scorecard_id: card.id, target_value: 3, start_date: period.start, due_date: period.start }, '');
    addTotalTarget(short);
    expect(getActivityTargets(short.id)).toMatchObject([{ bucket: activityBucketsFor(card.id).pop()!.value, bucket_start: period.start }]);
    const ids = [made.id, short.id];
    scorecardActivitiesStore.value = scorecardActivitiesStore.value.filter((a) => !ids.includes(a.id));
    scorecardActivityTargetsStore.value = scorecardActivityTargetsStore.value.filter((t) => !ids.includes(t.scorecard_activity_id));
    wrapper.unmount();
  });

  it('continues in the full form, takes scoring from the measure and lets a unit scorecard name its owner', async () => {
    const unitCard = plannableScorecards().find((s) => !s.employee_id)!;
    const { wrapper, vm } = await open(
      `/pms/action-plans/create?scorecardId=${unitCard.id}&name=Audit%20Shops&target=5&ownerId=204`, ActionPlanCreate);
    expect([vm.form.name, vm.form.target_value, vm.canPickOwner, vm.owner.employee_id]).toEqual(['Audit Shops', '5', true, 204]);
    expect(vm.assignmentRows).toMatchObject([{ role: 'responsible', holder_type: 'employee', holder_id: '204' }]);
    vm.ownerId = '';
    expect(vm.assignmentRows).toHaveLength(0);
    const measure = scorecardMeasuresStore.value.find((m) => m.polarity === 'lower_is_better')!;
    vm.form.scorecard_measure_id = String(measure.id);
    vm.onMeasureChanged();
    expect([vm.form.unit, vm.form.polarity, vm.form.scoring_method]).toEqual([measure.unit, measure.polarity, measure.scoring_method]);
    wrapper.unmount();
  });

  it('colours cards by status only when Colorful is on', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    const wrapper = mount(ActionPlansView, { global: { plugins: [router], stubs: { teleport: true } } });
    const vm = (wrapper.vm.$ as any).setupState;
    vm.isColorful = false;
    await nextTick();
    expect(wrapper.find('.board').classes()).not.toContain('is-colorful');
    // One icon button in the tools row, right before Create
    expect(wrapper.findAll('.toolbar-right button').map((b) => b.attributes('aria-label') ?? b.text())).toEqual(['Switch to colorful cards', 'Create Activity']);
    await wrapper.find('.board-color-btn').trigger('click');
    expect(wrapper.find('.board-color-btn').attributes('aria-label')).toBe('Switch to plain cards');
    expect(wrapper.findAll('.palette-dots circle')).toHaveLength(4);
    expect(wrapper.find('.board').classes()).toContain('is-colorful');
    const tints = ['planned', 'in_progress', 'done', 'delayed', 'dropped', 'carried_over'].map((x) => vm.cardTint(x)['--card-tint']);
    expect(new Set(tints).size).toBe(6);
    vm.isColorful = false;
    await nextTick();
    wrapper.unmount();
  });

  it('offers Create Activity in the top section, and a dashed card only at the end of Planned', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }] });
    const wrapper = mount(ActionPlansView, { global: { plugins: [router], stubs: { teleport: true } } });
    await nextTick();
    expect(wrapper.findAll('button').filter((b) => b.text() === 'Create Activity')).toHaveLength(1);
    expect(wrapper.find('.board').text()).not.toContain('Create Activity');
    const plan = wrapper.findAll('.board-plan');
    expect(plan.map((b) => b.text())).toEqual(['Plan a New Activity']);
    expect(plan[0].element.closest('.board-column')!.textContent).toContain('Planned');
    expect(plan[0].element.nextElementSibling).toBeNull();
    (wrapper.vm as any).dueView = 'all'; // The planned sample is due later than this week
    await nextTick();
    expect(plan[0].element.closest('.board-column')!.querySelectorAll('.board-card')).toHaveLength(1);
    wrapper.unmount();
  });

  it('asks for the result when work with a target is marked Done, and can be skipped', async () => {
    const card = scorecardsStore.value.find((s) => plannableScorecards().includes(s) && activityPeriod(s.id)!.start <= new Date().toISOString().slice(0, 10))!;
    const make = () => {
      const act = addActivity({ name: 'Train Staff', entity_id: card.entity_id, scorecard_id: card.id, target_value: 8, start_date: activityPeriod(card.id)!.start }, '');
      addTotalTarget(act);
      return act;
    };
    const { wrapper, vm } = await open('/', ActivityReportModal);
    const { openActivityStatus } = useActivityStatus((a, t, then) => vm.open(a, t, then));
    const done = (a: any) => openActivityStatus(a, () => {}, 'done');
    const [first, second] = [make(), make()];

    done(first);
    expect([vm.form.open, first.activity_state]).toEqual([true, 'planned']);
    // Closing changes nothing
    vm.form.open = false;
    expect(first.activity_state).toBe('planned');
    done(first);
    vm.form.actual_value = '6';
    vm.save();
    expect([first.activity_state, getActivityTargets(first.id)[0].actual_value, vm.form.open]).toEqual(['done', 6, false]);

    done(second);
    vm.complete();
    expect([second.activity_state, getActivityTargets(second.id)[0].actual_value]).toEqual(['done', null]);
    const ids = [first.id, second.id];
    scorecardActivitiesStore.value = scorecardActivitiesStore.value.filter((a) => !ids.includes(a.id));
    scorecardActivityTargetsStore.value = scorecardActivityTargetsStore.value.filter((t) => !ids.includes(t.scorecard_activity_id));
    wrapper.unmount();
  });

  it('asks who approved a correction made after closing', async () => {
    const { wrapper, vm } = await open('/', ActivityReportModal);
    const period = performancePeriodsStore.value.find((p) => p.id === 2)!;
    const before = period.period_state;
    period.period_state = 'closed';
    const [locked] = getActivityTargets(1);
    vm.open(find(1), locked);
    vm.form.actual_value = '150';
    vm.form.correction_reason = 'Counted twice';
    vm.save();
    expect(vm.form.errors.approved_by).toBeTruthy();
    vm.form.approved_by = '202';
    vm.save();
    expect([locked.actual_value, locked.correction_approved_by_employee_id]).toEqual([150, 202]);
    period.period_state = before;
    wrapper.unmount();
  });
});
