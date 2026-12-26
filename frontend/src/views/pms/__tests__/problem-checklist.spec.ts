import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import { useProblemChecklist } from '../../../composables/useProblemChecklist';

describe('problem checklist', () => {
  it('marks a listed problem done once the form no longer reports it', () => {
    const name = ref('');
    const weight = ref(40);
    const collect = () => [
      ...(name.value ? [] : [{ id: 'name', text: 'Name is required.', go: () => {} }]),
      ...(weight.value === 100 ? [] : [{ id: 'total', text: `Weights total ${weight.value}%, not 100%.`, go: () => {} }])
    ];
    const list = useProblemChecklist(collect);
    expect(list.isOpen.value).toBe(false);

    expect(list.check()).toBe(false);
    expect(list.items.value.map((i) => i.done)).toEqual([false, false]);

    name.value = 'Planning';
    weight.value = 70;
    expect(list.items.value).toEqual([
      { id: 'name', text: 'Name is required.', done: true },
      { id: 'total', text: 'Weights total 70%, not 100%.', done: false }
    ]);

    weight.value = 100;
    expect(list.items.value.every((i) => i.done)).toBe(true);

    list.clear();
    expect(list.isOpen.value).toBe(false);
  });
});
