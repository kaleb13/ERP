import { beforeEach, describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import MonitoringSetupView from '../MonitoringSetupView.vue';
import { evaluationSchemeScopesStore, positionCategoryOptions } from '../monitoringSetupData';

const seed = JSON.stringify(evaluationSchemeScopesStore.value);

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }]
  });
  await router.push('/pms/monitoring-setup?tab=scopes');
  const wrapper = shallowMount(MonitoringSetupView, { global: { plugins: [router] } });
  const vm = (wrapper.vm.$ as any).setupState;
  vm.openScopeModal(null);
  return vm;
}

describe('scheme scopes', () => {
  beforeEach(() => {
    evaluationSchemeScopesStore.value = JSON.parse(seed);
  });

  it('offers only the categories HR has', () => {
    expect(positionCategoryOptions.map((o) => o.value)).toEqual(['executive', 'management', 'non_management']);
  });

  it('offers the schemes, units and positions of the chosen entity', async () => {
    const vm = await open();
    vm.scopeModal.entity_id = '20';
    expect(vm.modalSchemeOptions.map((o: any) => o.value)).toEqual(['1', '2', '3']);
    expect(vm.modalPositionOptions.map((o: any) => o.value)).not.toContain('84');
    // Retail has no period of its own, so it runs its parent's framework
    vm.scopeModal.entity_id = '7';
    expect(vm.modalSchemeOptions.map((o: any) => o.value)).toContain('7');
    expect(vm.modalSchemeOptions.map((o: any) => o.value)).not.toContain('1');
  });

  it('shows every missing value beside its input', async () => {
    const vm = await open();
    expect(vm.scopeModal.effective_from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    vm.submitScopeModal();
    expect(Object.keys(vm.scopeModal.errors).sort()).toEqual(['entity', 'people', 'scheme']);
  });

  it('refuses the same scheme twice for the same people, and saves a different one', async () => {
    const vm = await open();
    const before = evaluationSchemeScopesStore.value.length;
    Object.assign(vm.scopeModal, {
      entity_id: '3', evaluation_scheme_id: '4', position_category: 'management', effective_from: '2027-01-01'
    });
    vm.submitScopeModal();
    expect(vm.scopeModal.errors.scheme).toBeTruthy();
    vm.scopeModal.position_category = 'non_management';
    vm.submitScopeModal();
    expect(vm.scopeModal.errors).toEqual({});
    expect(evaluationSchemeScopesStore.value.length).toBe(before + 1);
    expect(evaluationSchemeScopesStore.value[0].priority).toBe(10);
  });

  it('asks for a priority only when another scheme covers the same people', async () => {
    const vm = await open();
    Object.assign(vm.scopeModal, {
      entity_id: '3', evaluation_scheme_id: '6', position_category: 'management', effective_from: '2027-01-01'
    });
    expect(vm.priorityHint).toContain('Corporate 360 (priority 10)');
    vm.submitScopeModal();
    expect(vm.scopeModal.errors.priority).toBe('Priority is required.');
    vm.scopeModal.priority = '10';
    vm.submitScopeModal();
    expect(vm.scopeModal.errors.priority).toContain('already has priority 10');
    // A nearer scope never clashes
    vm.scopeModal.job_position_id = '84';
    expect(vm.scopeRivals).toEqual([]);
    vm.scopeModal.job_position_id = '';
    vm.scopeModal.priority = '5';
    vm.submitScopeModal();
    expect(evaluationSchemeScopesStore.value[0].priority).toBe(5);
  });

  it('does not switch on a scope that ties with an active one', async () => {
    const vm = await open();
    const twin = { ...evaluationSchemeScopesStore.value[0], id: 99, evaluation_scheme_id: 6, state: 'inactive' as const };
    evaluationSchemeScopesStore.value.push(twin);
    const row = evaluationSchemeScopesStore.value.find((s) => s.id === 99)!;
    vm.setScopeState(row, 'active');
    expect(row.state).toBe('inactive');
    row.priority = 20;
    vm.setScopeState(row, 'active');
    expect(row.state).toBe('active');
  });
});
