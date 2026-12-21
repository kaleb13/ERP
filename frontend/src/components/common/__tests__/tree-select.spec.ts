import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';

vi.mock('vue-router', () => ({
  useRoute: () => ({ fullPath: '/test', path: '/test', query: {}, params: {} }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));

import FormTreeSelect from '../forms/FormTreeSelect.vue';
import FormEntitySelect from '../forms/FormEntitySelect.vue';
import type { TreeNode } from '../forms/treeSelectModel';
import { Building2, GitBranch, Layers, Monitor, Store } from 'lucide-vue-next';

const sampleTree: TreeNode[] = [
  {
    value: 'grp-1',
    label: 'Group HQ',
    type: 'group',
    children: [
      { value: 'ent-1', label: 'Alpha Entity', type: 'entity' },
      { value: 'ent-2', label: 'Beta Entity', type: 'entity' }
    ]
  }
];

describe('FormTreeSelect (Figma 5431:10 / 5431:27 / 5433:395 / 5434:2123 / 5438:2480)', () => {
  it('defaults to md size and opens inline panel with tree items', () => {
    const w = mount(FormTreeSelect, {
      props: {
        label: 'Organization unit',
        data: sampleTree,
        presentation: 'panel',
        defaultExpanded: 'all'
      }
    });
    expect(w.find('[role="tree"]').exists()).toBe(true);
    expect(w.findAll('[role="treeitem"]').length).toBe(3);
  });

  it('selects a single node and emits update:modelValue', async () => {
    const w = mount(FormTreeSelect, {
      props: {
        data: sampleTree,
        presentation: 'panel',
        selectionMode: 'single',
        defaultExpanded: 'all'
      }
    });
    await w.findAll('[role="treeitem"]')[1].trigger('click');
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toBe('ent-1');
  });

  it('renders loading, empty, and error states cleanly', () => {
    const loading = mount(FormTreeSelect, {
      props: { data: [], presentation: 'panel', loading: true }
    });
    expect(loading.text()).toContain('Loading');

    const empty = mount(FormTreeSelect, {
      props: { data: [], presentation: 'panel' }
    });
    expect(empty.text()).toContain('Nothing to select');

    const err = mount(FormTreeSelect, {
      props: { data: sampleTree, presentation: 'panel', loadError: 'Network error' }
    });
    expect(err.text()).toContain('Network error');
  });

  it('filters nodes on search while preserving ancestor context', async () => {
    const w = mount(FormTreeSelect, {
      props: { data: sampleTree, presentation: 'panel', defaultExpanded: 'all' }
    });
    await w.find('.qmt-tree-select__search-input').setValue('Beta');
    const labels = w.findAll('[role="treeitem"]').map((r) => r.text());
    expect(labels.some((t) => t.includes('Group HQ'))).toBe(true);
    expect(labels.some((t) => t.includes('Beta Entity'))).toBe(true);
    expect(labels.some((t) => t.includes('Alpha Entity'))).toBe(false);
  });

  it('renders multiple-mode footer and blocks disabled subtrees', async () => {
    const restricted: TreeNode[] = [
      {
        value: 'ent-a',
        label: 'Allowed',
        type: 'entity',
        children: [
          { value: 'br-1', label: 'Open Branch', type: 'branch' },
          { value: 'br-2', label: 'Locked Branch', type: 'branch', disabled: true }
        ]
      }
    ];
    const panel = mount(FormTreeSelect, {
      props: {
        data: restricted,
        presentation: 'panel',
        selectionMode: 'multiple',
        confirm: true,
        defaultExpanded: 'all'
      }
    });
    expect(panel.text()).toContain('Clear');
    await panel.findAll('[role="treeitem"]')[2].trigger('click');
    expect(panel.emitted('update:modelValue')).toBeUndefined();

    const dd = mount(FormTreeSelect, {
      props: {
        data: restricted,
        presentation: 'dropdown',
        selectionMode: 'multiple',
        confirm: true,
        teleport: false,
        defaultExpanded: 'all'
      }
    });
    await dd.find('.qmt-tree-select__trigger').trigger('click');
    expect(dd.text()).toContain('Apply');
    expect(dd.text()).toContain('Cancel');
  });
});

describe('FormEntitySelect', () => {
  it('auto-locks and disables when permissionMode is locked', async () => {
    const w = mount(FormEntitySelect, {
      props: {
        data: sampleTree,
        permissionMode: 'locked',
        teleport: false
      }
    });
    const trigger = w.find('.qmt-tree-select__trigger');
    expect(trigger.classes()).toContain('is-disabled');
    expect(w.emitted('update:modelValue')?.[0]?.[0]).toBe('grp-1');
  });

  it('scopes selectable nodes when allowedEntities is provided', async () => {
    const w = mount(FormEntitySelect, {
      props: {
        data: sampleTree,
        presentation: 'panel',
        allowedEntities: ['ent-2'],
        defaultExpanded: 'all'
      }
    });
    const items = w.findAll('[role="treeitem"]');
    expect(items[1].attributes('aria-disabled')).toBe('true');
    expect(items[2].attributes('aria-disabled')).toBeUndefined();
  });

  it('uses authoritative Common entity type labels and icons (no generic Entity/Group/Shop badges)', () => {
    const fullTree: TreeNode[] = [
      {
        value: 'bg-1',
        label: 'QMT Business Group',
        type: 'group',
        children: [
          {
            value: 'org-1',
            label: 'QMT Trading',
            type: 'entity',
            children: [
              {
                value: 'br-1',
                label: 'Bole Branch',
                type: 'branch',
                children: [
                  {
                    value: 'shp-1',
                    label: 'Bole Branch Shop',
                    type: 'branch_shop',
                    children: [{ value: 'out-1', label: 'POS Counter 1', type: 'outlet' }]
                  }
                ]
              }
            ]
          }
        ]
      }
    ];

    const w = mount(FormEntitySelect, {
      props: {
        data: fullTree,
        presentation: 'panel',
        defaultExpanded: 'all',
        modelValue: 'org-1'
      }
    });

    const badges = w.findAll('.qmt-tree-select__type-badge').map((b) => b.text().trim());
    expect(badges).toEqual(['Business Group', 'Organization', 'Branch', 'Branch Shop', 'Outlet']);

    const iconComponents = w.findAll('.qmt-tree-select__node-icon');
    expect(iconComponents).toHaveLength(5);
    expect(w.findComponent(Building2).exists()).toBe(true);
    expect(w.findComponent(Layers).exists()).toBe(true);
    expect(w.findComponent(GitBranch).exists()).toBe(true);
    expect(w.findComponent(Store).exists()).toBe(true);
    expect(w.findComponent(Monitor).exists()).toBe(true);
  });
});
