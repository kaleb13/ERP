import { beforeAll, describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import DynamicSubTable from '../../../components/common/tables/DynamicSubTable.vue';
import EvaluationCriteriaSetCreate from '../EvaluationCriteriaSetCreate.vue';
import EvaluationSchemeCreate from '../EvaluationSchemeCreate.vue';
import PerformanceSurveyResponseLines from '../PerformanceSurveyResponseLines.vue';
import { evaluationCriteriaStore } from '../evaluationCriteriaSetData';
import { evaluationSchemeComponentsStore } from '../evaluationSchemeData';
import { createResponseDraft, getLeafCriteria, performanceSurveysStore } from '../performanceSurveyData';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

async function open(component: any, path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/set/:id?', component },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  const wrapper = mount(component, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return wrapper;
}

const numbers = (wrapper: any) => wrapper.findAll('.lead-td-num').map((cell: any) => cell.text());

async function openLastTab(wrapper: any, name: string) {
  const tab = wrapper.findAll('[role="tab"], button').find((el: any) => new RegExp(`^${name}[^A-Za-z]*(\\(.*)?$`).test(el.text()));
  await tab.trigger('click');
  await flushPromises();
}

describe('parent and child rows', () => {
  it('nests given sub-rows without an add button and carries numbering on', () => {
    const wrapper = mount(DynamicSubTable, {
      props: {
        modelValue: [{ id: 1, name: 'A' }, { id: 2, name: 'B', child: true }, { id: 3, name: 'C' }],
        columns: [{ key: 'name', label: 'Name' }],
        isChildRow: (row: any) => Boolean(row.child),
        rowNumberStart: 10
      }
    });
    expect(numbers(wrapper)).toEqual(['11', '11.1', '12']);
    expect(wrapper.find('[aria-label="Add sub-row"]').exists()).toBe(false);
  });

  it('shows stored criteria as a tree and moves a weight to the first sub-row', async () => {
    const child = evaluationCriteriaStore.value.find((c) => c.parent_id !== null)!;
    const edit = await open(EvaluationCriteriaSetCreate, `/set/${child.evaluation_criteria_set_id}`);
    await openLastTab(edit, 'Criteria');
    expect(numbers(edit).some((no: string) => no.includes('.'))).toBe(true);
    edit.unmount();

    const create = await open(EvaluationCriteriaSetCreate, '/set');
    await openLastTab(create, 'Criteria');
    const table = create.findComponent(DynamicSubTable);
    expect(table.props('modelValue')).toHaveLength(0);
    table.vm.$emit('update:modelValue', [
      { ...(table.props('newRowFactory') as () => any)(), name: 'Service', weight_percent: 100 }
    ]);
    await flushPromises();
    await create.find('[aria-label="Add sub-criterion"]').trigger('click');
    await flushPromises();
    const rows = table.props('modelValue') as any[];
    expect(rows).toHaveLength(2);
    expect(rows[1].weight_percent).toBe(100);
    expect(numbers(create)).toEqual(['1', '1.1']);
    create.unmount();
  });

  it('gives a block its rater settings back when its last sub-row is deleted', async () => {
    const child = evaluationSchemeComponentsStore.value.find((c) => c.parent_id !== null)!;
    const edit = await open(EvaluationSchemeCreate, `/set/${child.evaluation_scheme_id}`);
    await openLastTab(edit, 'Components');
    expect(numbers(edit).some((no: string) => no.includes('.'))).toBe(true);
    edit.unmount();

    const create = await open(EvaluationSchemeCreate, '/set');
    await openLastTab(create, 'Components');
    const table = create.findComponent(DynamicSubTable);
    table.vm.$emit('update:modelValue', [
      {
        ...(table.props('newRowFactory') as () => any)(),
        component_type_lookup_value_id: 'criteria_rating',
        evaluator_source_lookup_value_id: 'peer',
        weight_percent: 100
      }
    ]);
    await flushPromises();
    await create.find('[aria-label="Add sub-row"]').trigger('click');
    await flushPromises();
    const [block, sub] = table.props('modelValue') as any[];
    expect(block.evaluator_source_lookup_value_id).toBe('system');
    expect(sub.evaluator_source_lookup_value_id).toBe('peer');
    table.vm.$emit('update:modelValue', [block]);
    table.vm.$emit('batchDelete', [1], [sub]);
    await flushPromises();
    expect((table.props('modelValue') as any[])[0].evaluator_source_lookup_value_id).toBe('peer');
    create.unmount();
  });

  it('lists one answer per criterion under a survey response', async () => {
    const survey = performanceSurveysStore.value.find((s) => getLeafCriteria(s.evaluation_criteria_set_id).length > 0)!;
    const setId = survey.evaluation_criteria_set_id;
    const draft = createResponseDraft(setId, null);
    const wrapper = mount(PerformanceSurveyResponseLines, {
      props: {
        modelValue: [{ ...draft, submitted_day: draft.submitted_at }],
        setId,
        entityId: survey.entity_id,
        groupId: null,
        window: { opens_at: '', closes_at: '' } as any,
        attempted: false,
        filledCount: 0,
        subtitle: ''
      }
    });
    await flushPromises();
    const count = getLeafCriteria(setId).length;
    expect(numbers(wrapper)).toEqual(['1', ...Array.from({ length: count }, (_, i) => `1.${i + 1}`)]);
  });
});
