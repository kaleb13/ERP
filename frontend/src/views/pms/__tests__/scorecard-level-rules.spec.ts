import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import { getScorecardObjectives, scorecardObjectivesStore, scorecardsStore } from '../scorecardData';
import { levelLimits, levelProblems, maximumText, requiredObjectives, shareMandatoryObjectives } from '../scorecardLevelRules';
import { frameworksStore, scorecardLevelsStore } from '../d1/pmsFrameworkData';
import ScorecardCreate from '../ScorecardCreate.vue';

const shared = 'Zero Unresolved Complaints';

describe('scorecard level rules', () => {
  it('starts a new scorecard with the mandatory objectives of its level', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/pms/scorecards/create', component: ScorecardCreate },
        { path: '/:rest(.*)*', component: { template: '<div />' } }
      ]
    });
    await router.push('/pms/scorecards/create');
    const wrapper = shallowMount(ScorecardCreate, { global: { plugins: [router] } });
    const form = (wrapper.vm.$ as any).setupState;
    await nextTick();
    expect(form.objectiveRows).toEqual([]);
    form.form.entity_id = '20';
    form.form.performance_period_id = '2';
    form.form.scorecard_level_id = '3';
    await nextTick();
    expect(form.objectiveRows.map((o: any) => [o.name, o.weight_percent])).toEqual([[shared, '']]);
    expect(form.isObjectiveRowLocked(form.objectiveRows[0])).toBe(true);
    expect(form.tabs.find((t: any) => t.id === 'objectives').count).toMatch(/^1 of \d+$/);
    form.form.scorecard_level_id = '';
    await nextTick();
    expect(form.objectiveRows).toEqual([]);
    wrapper.unmount();
  });

  it('gives mandatory objectives to drafts and lists the plans it cannot change', () => {
    const source = scorecardsStore.value.find((s) => s.id === 3)!;
    const other = scorecardsStore.value.find((s) => s.id === 4)!;
    const before = other.scorecard_state;
    expect(shareMandatoryObjectives(source).behind.map((s) => s.id)).toEqual([4]);
    other.scorecard_state = 'draft';
    expect(shareMandatoryObjectives(source).added.map((s) => s.id)).toEqual([4]);
    expect(shareMandatoryObjectives(source).added).toEqual([]);
    expect(levelProblems(other)).toContain(`Set a weight for ${shared}.`);
    const codes = getScorecardObjectives(4).map((o) => o.code);
    expect(new Set(codes).size).toBe(codes.length);
    scorecardObjectivesStore.value = scorecardObjectivesStore.value.filter(
      (o) => !(o.scorecard_id === 4 && o.name === shared)
    );
    expect(levelProblems(other)).toContain(`Add ${shared}. Every scorecard at this level has it.`);
    other.scorecard_state = before;
  });

  it('ignores a draft that marks an objective mandatory', () => {
    expect(requiredObjectives(1, 2)).toEqual([]);
  });

  it('uses the level limit first, then the framework limit', () => {
    const level = scorecardLevelsStore.find((l) => l.id === 2)!;
    const saved = level.min_objectives;
    expect(levelLimits(1, 2).objectives.min).toBe(saved);
    level.min_objectives = null;
    expect(levelLimits(1, 2).objectives.min).toBe(frameworksStore.find((f) => f.id === 1)!.min_objectives);
    level.min_objectives = saved;
    expect(maximumText(9, { min: 1, max: 8 }, 'objective')).toContain('8 objectives at most');
    expect(maximumText(8, { min: 1, max: 8 }, 'objective')).toBe('');
  });
});
