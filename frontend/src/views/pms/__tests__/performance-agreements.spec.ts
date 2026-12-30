import { beforeEach, describe, expect, it } from 'vitest';
import { mount, shallowMount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import PerformanceAgreementCreate from '../PerformanceAgreementCreate.vue';
import PerformanceAgreementDetail from '../PerformanceAgreementDetail.vue';
import PerformanceAgreementsView from '../PerformanceAgreementsView.vue';
import { pmsFormTemplatesCatalog, scorecardsStore } from '../scorecardData';
import { scorecardLevelsStore } from '../d1/pmsFrameworkData';
import {
  agreementBlocker,
  agreementCounterparty,
  agreementSubjectId,
  agreementSupervisorId,
  canVoid,
  declineAgreement,
  isAgreementLate,
  isMyTurn,
  performanceAgreementsStore,
  replaceBlocker,
  replacementOf,
  saveAgreement,
  signAgreement,
  voidAgreement
} from '../performanceAgreementData';

const seeds = [performanceAgreementsStore, scorecardsStore].map((store) => [store, JSON.stringify(store.value)] as const);
const agreement = (id: number) => performanceAgreementsStore.value.find((a) => a.id === id)!;
const card = (id: number) => scorecardsStore.value.find((s) => s.id === id)!;
const offer = (over = {}) => ({
  scorecard_id: 10,
  performance_period_id: card(10).performance_period_id,
  subject_employee_id: 47,
  supervisor_employee_id: 44,
  committee_id: null,
  due_date: '2099-01-10',
  performance_form_template_id: null,
  implementation_approach: '<p>Daily checks</p>',
  support_commitments: '',
  ...over
});

async function open(component: any, path: string, pattern: string, full = false) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: pattern, component: { template: '<div />' } },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  const wrapper = (full ? mount : shallowMount)(component, { global: { plugins: [router] } });
  await nextTick();
  await nextTick();
  return { wrapper, vm: wrapper.vm as any, router };
}

describe('performance agreements', () => {
  beforeEach(() => {
    seeds.forEach(([store, json]) => ((store as any).value = JSON.parse(json)));
  });

  it('never has the same person on both sides', () => {
    performanceAgreementsStore.value.forEach((a) => expect(a.subject_employee_id).not.toBe(a.supervisor_employee_id));
    scorecardsStore.value.forEach((s) => {
      if (agreementSubjectId(s)) expect(agreementSupervisorId(s)).not.toBe(agreementSubjectId(s));
    });
  });

  it('is made to whom the level names, else to the supervisor of the scorecard', () => {
    const level = scorecardLevelsStore.find((l) => l.id === 8)!;
    const plan = card(10);
    const made = (rule: any, tier: number | null = null) => {
      Object.assign(level, { agreement_counterparty_rule_lookup_value_id: rule, agreement_counterparty_scorecard_level_id: tier });
      return agreementCounterparty(plan).id;
    };
    expect(plan.scorecard_level_id).toBe(8);
    expect(made(null)).toBe(plan.supervisor_employee_id);
    expect([made('entity_head'), made('subject_unit_head'), made('parent_unit_head')]).toEqual([45, 44, 45]);
    plan.parent_id = 8;
    expect(made('ancestor_level_head', card(8).scorecard_level_id)).toBe(agreementSubjectId(card(8)));
    made(null);
    // A mandate names the committee that holds it
    const units = scorecardLevelsStore.find((l) => l.id === 2)!;
    const rule = units.agreement_counterparty_rule_lookup_value_id;
    Object.assign(units, { agreement_counterparty_rule_lookup_value_id: null, agreement_counterparty_mandate_lookup_value_id: 'plan_approval' });
    expect(agreementCounterparty(card(2))).toMatchObject({ id: null, committeeId: 21 });
    Object.assign(units, { agreement_counterparty_rule_lookup_value_id: rule, agreement_counterparty_mandate_lookup_value_id: null });
    // The seeded unit agreement follows its level's rule too
    expect(agreementSupervisorId(card(2))).toBe(agreement(1).supervisor_employee_id);
  });

  it('keeps a supervisor and a due date on every agreement, drafts included', async () => {
    const { vm } = await open(PerformanceAgreementCreate, '/new', '/new');
    vm.form.scorecard_id = '10';
    await nextTick();
    vm.form.supervisor_employee_id = '';
    vm.form.due_date = '';
    vm.persistAgreement(true);
    expect(Object.keys(vm.errors).sort()).toEqual(['due_date', 'supervisor_employee_id']);
    expect(vm.dueHint).toContain('has passed');
  });

  it('allows one agreement per approved scorecard and period', () => {
    const at = (id: number) => agreementBlocker(card(id), card(id).performance_period_id);
    expect(at(4)).toBe('Approve the scorecard first.');
    expect(at(1)).toBe('Scorecards of this level need no agreement.');
    expect(at(8)).toContain('is still open');
    expect(at(5)).toContain('already signed');
    expect(at(10)).toBe('');
    saveAgreement(offer(), { asDraft: true });
    expect(at(10)).toContain('is still open');
  });

  it('lets only the person whose turn it is sign, in order', () => {
    const made = saveAgreement(offer());
    expect(made.agreement_state).toBe('awaiting_subject');
    expect(isMyTurn(made)).toBe(false);
    expect(signAgreement(made)).toBe(false);
    expect(declineAgreement(made, 'No')).toBe(false);
    expect(made.subject_signed_at).toBeNull();

    // Marta is the employee here: she signs, then it waits for her supervisor
    expect(signAgreement(agreement(5))).toBe(true);
    expect(agreement(5).agreement_state).toBe('awaiting_supervisor');
    expect(agreement(5).subject_signed_at).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d$/);
    expect(signAgreement(agreement(5))).toBe(false);
  });

  it('completes the agreement and the scorecard with the supervisor', () => {
    expect(card(9).scorecard_state).toBe('approved');
    expect(signAgreement(agreement(7))).toBe(true);
    expect(agreement(7).agreement_state).toBe('signed');
    expect(card(9).scorecard_state).toBe('agreed');
    // A declined offer stays declined; it was never in force
    expect(agreement(6).agreement_state).toBe('declined');
  });

  it('keeps the signed agreement in force until the new one is signed', () => {
    const old = agreement(3);
    const next = saveAgreement(
      offer({ scorecard_id: 5, subject_employee_id: 22, performance_period_id: old.performance_period_id }),
      { replaces: old }
    );
    expect([next.version, next.amended_from_id, old.agreement_state]).toEqual([old.version + 1, 3, 'signed']);
    expect(replaceBlocker(old)).toContain('already replaces it');
    next.agreement_state = 'awaiting_supervisor';
    signAgreement(next);
    expect(old.agreement_state).toBe('amended');
  });

  it('needs a reason to decline or void, and a void offer frees the plan', () => {
    expect(declineAgreement(agreement(5), ' ')).toBe(false);
    expect(declineAgreement(agreement(5), 'Too many targets')).toBe(true);
    expect(agreement(5).decline_reason).toBe('Too many targets');

    expect(canVoid(agreement(7))).toBe(true);
    expect(voidAgreement(agreement(7), '')).toBe(false);
    expect(voidAgreement(agreement(7), 'Wrong period')).toBe(true);
    expect(replacementOf(agreement(6))).toBeNull();
    expect(replaceBlocker(agreement(6))).toBe('');
  });

  it('marks unsigned agreements past their due date as late', () => {
    expect(isAgreementLate(agreement(7))).toBe(true);
    expect(isAgreementLate(agreement(5))).toBe(false);
    expect(isAgreementLate(agreement(6))).toBe(false);
  });

  it('fills the form from the scorecard and sends it', async () => {
    const { vm } = await open(PerformanceAgreementCreate, '/new', '/new');
    expect(vm.scorecardOptions.map((o: any) => o.value)).toEqual(['10']);
    vm.form.scorecard_id = '10';
    await nextTick();
    expect([vm.form.entity_id, vm.form.subject_employee_id, vm.form.supervisor_employee_id]).toEqual(['3', '47', '44']);
    expect(vm.form.performance_period_id).toBe(String(card(10).performance_period_id));
    vm.form.supervisor_employee_id = '47';
    vm.form.due_date = '2020-01-01';
    vm.persistAgreement(false);
    expect(Object.keys(vm.errors).sort()).toEqual(['due_date', 'supervisor_employee_id']);
    vm.form.supervisor_employee_id = '44';
    vm.form.due_date = '2099-01-10';
    vm.persistAgreement(false);
    expect(performanceAgreementsStore.value[0]).toMatchObject({ scorecard_id: 10, agreement_state: 'awaiting_subject', version: 1 });
  });

  it('locks only what comes from the scorecard', async () => {
    pmsFormTemplatesCatalog.push({ id: 99, performance_framework_id: null, code: 'AGR', name: 'Agreement Sheet' });
    const { wrapper, vm } = await open(PerformanceAgreementCreate, '/new', '/new', true);
    ['Period', 'Employee', 'Supervisor', 'Due Date', 'Committee', 'Template', 'Implementation Approach', 'Support Commitments'].forEach((label) =>
      expect(wrapper.text()).toContain(label)
    );
    expect([vm.approachOpen, vm.supportOpen]).toEqual([false, false]);
    expect(vm.locked).toMatchObject({ plan: '', period: 'Select the scorecard first.', filled: 'Select the scorecard first.', committee: 'Select the entity first.' });
    // Written or chosen first, these stay when the scorecard fills the rest
    vm.form.performance_form_template_id = '99';
    vm.form.implementation_approach = '<p>Daily checks</p>';
    vm.form.scorecard_id = '10';
    await nextTick();
    expect([vm.locked.filled, vm.locked.committee]).toEqual(['', '']);
    expect([vm.form.performance_form_template_id, vm.form.implementation_approach]).toEqual(['99', '<p>Daily checks</p>']);
    pmsFormTemplatesCatalog.pop();
    // What the scorecard decides stays locked and says why
    expect(vm.locked.employee).toBe('This scorecard belongs to this employee.');
  });

  it('replaces a chosen template that does not fit the scorecard', async () => {
    const { vm } = await open(PerformanceAgreementCreate, '/new', '/new');
    vm.form.performance_form_template_id = '1';
    vm.form.scorecard_id = '10';
    await nextTick();
    expect(vm.form.performance_form_template_id).toBe('4');
  });

  it('shows the decline reason on the new offer and keeps its plan', async () => {
    voidAgreement(agreement(7), 'Wrong period');
    const { wrapper, vm } = await open(PerformanceAgreementCreate, '/new?amendId=6', '/new', true);
    expect(wrapper.text()).toContain(agreement(6).decline_reason!);
    expect([vm.form.scorecard_id, vm.form.due_date]).toEqual(['9', '']);
    // The texts of the last offer are carried over, so their sections open
    expect([vm.approachOpen, vm.supportOpen]).toEqual([true, true]);
    vm.clearForm();
    expect(vm.form.scorecard_id).toBe('9');
  });

  it('opens the form for drafts only', async () => {
    const { router } = await open(PerformanceAgreementCreate, '/a/3/edit', '/a/:id/edit');
    await new Promise((done) => setTimeout(done));
    expect(router.currentRoute.value.path).toBe('/pms/agreements/3');
  });

  it('offers a decision only to the person it waits for', async () => {
    const mine = await open(PerformanceAgreementDetail, '/a/5', '/a/:id');
    expect(mine.vm.canDecide).toBe(true);
    mine.vm.resolution = 'decline';
    mine.vm.submitSignatureDecision();
    expect(mine.vm.decisionErrors.remark).toBeTruthy();
    expect(agreement(5).agreement_state).toBe('awaiting_subject');
    mine.vm.resolution = 'sign';
    mine.vm.submitSignatureDecision();
    await nextTick();
    expect(mine.vm.canDecide).toBe(false);
    expect(mine.vm.railStatusSummary.sealHeading).toBe('Waiting for Getachew Worku');
  });

  it('compares only what changed between two versions', async () => {
    const { wrapper, vm } = await open(PerformanceAgreementDetail, '/a/7', '/a/:id', true);
    expect(vm.changedTerms.map((t: any) => t.label)).toEqual(['Due Date', 'Support Commitments']);
    expect(wrapper.text()).toContain('Signature Late');
    expect(wrapper.text()).not.toContain('Verified Copy');
  });

  it('filters the list by its cards and never sets a status by hand', async () => {
    const { wrapper, vm } = await open(PerformanceAgreementsView, '/a', '/a', true);
    expect(vm.viewCards.map((c: any) => [c.id, c.value])).toEqual([
      ['mine', 2],
      ['signed', 3],
      ['late', 1],
      ['declined', 1]
    ]);
    vm.view = 'late';
    await nextTick();
    expect(vm.filteredAgreements.map((a: any) => a.id)).toEqual([7]);
    expect(wrapper.html()).not.toContain('Click to change agreement status');
  });
});
