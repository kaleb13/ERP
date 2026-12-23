import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';

vi.mock('vue-router', () => ({
  useRoute: () => ({ fullPath: '/test', path: '/test', query: {}, params: {} }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));

import FormSelect from '../forms/FormSelect.vue';
import UserEmailLookup from '../forms/UserEmailLookup.vue';
import BaseTooltip from '../ui/BaseTooltip.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../tables/DynamicSubTable.vue';

describe('FormSelect rich options & UserEmailLookup unification', () => {
  it('renders avatar, top label, description, hover tooltip, and popover-footer slot', async () => {
    const w = mount(FormSelect, {
      props: {
        modelValue: '',
        searchable: true,
        teleport: false,
        options: [
          {
            value: 1201,
            label: 'enterprise@ethiotelecom.et',
            description: 'Abebe Girma Kebede · +251 911 20 44 10',
            avatarName: 'Abebe Girma Kebede',
            tooltip: 'User ID: USR-1201'
          }
        ]
      },
      slots: {
        'popover-footer': '<button type="button" class="footer-action">Create new</button>'
      }
    });

    await w.find('[role="combobox"]').trigger('click');
    const opt = w.find('[role="option"]');
    expect(opt.attributes('title')).toBeUndefined();
    const tooltip = w.findComponent(BaseTooltip);
    expect(tooltip.exists()).toBe(true);
    expect(tooltip.props('text')).toBe('User ID: USR-1201');
    expect(tooltip.props('disabled')).toBe(false);
    expect(opt.find('.qmt-select-option__avatar').exists()).toBe(true);
    expect(opt.find('.qmt-select-option__label').text()).toBe('enterprise@ethiotelecom.et');
    expect(opt.find('.qmt-select-option__desc').text()).toContain('Abebe Girma Kebede');
    expect(opt.text()).not.toContain('USR-1201');
    expect(w.find('.footer-action').exists()).toBe(true);
  });

  it('UserEmailLookup delegates to FormSelect with hover-only User ID via BaseTooltip', async () => {
    const w = mount(UserEmailLookup, {
      props: {
        modelValue: '',
        variant: 'cell'
      },
      global: {
        stubs: { teleport: true }
      }
    });

    expect(w.findComponent(FormSelect).exists()).toBe(true);
    await w.find('[role="combobox"]').trigger('click');
    const opt = w.find('[role="option"]');
    expect(opt.attributes('title')).toBeUndefined();
    expect(w.findComponent(BaseTooltip).props('text')).toMatch(/^User ID: USR-\d+$/);
    expect(opt.text()).not.toMatch(/USR-\d+/);
    const img = opt.find('img');
    expect(img.exists()).toBe(true);
    expect(img.attributes('src')).toMatch(/^https:\/\//);
  });
});

describe('DynamicSubTable number inputs & unit placement', () => {
  it('renders QMT chevron steppers matching FormInput, hoists static % unit to header, and shows dynamic unit per row', async () => {
    const columns: DynamicTableColumn[] = [
      { key: 'weight_percent', label: 'Weight (%)', type: 'number', min: 0, max: 100, step: 5, unit: '%' },
      {
        key: 'target_value',
        label: 'Target Value',
        type: 'number',
        step: 0.5,
        unit: (row) => (row.kind === 'points' ? 'pts' : '%')
      }
    ];
    const rows = [
      { id: 1, weight_percent: 40, target_value: 95, kind: 'percent' },
      { id: 2, weight_percent: 60, target_value: 80, kind: 'points' }
    ];

    const w = mount(DynamicSubTable, {
      props: {
        modelValue: rows,
        columns
      }
    });

    // QMT chevron stepper buttons present on every number cell (matching FormInput type="number")
    expect(w.findAll('.cell-number-spinner').length).toBe(4);
    await w.find('.cell-spinner-up').trigger('click');
    expect(rows[0].weight_percent).toBe(45);
    await w.find('.cell-spinner-down').trigger('click');
    expect(rows[0].weight_percent).toBe(40);

    // Header hoists static unit (%) and avoids duplicate "(%)" text
    const headers = w.findAll('th.th-cell');
    const weightHeader = headers.find((h) => h.text().includes('Weight'));
    expect(weightHeader?.text()).not.toContain('(%)');
    expect(weightHeader?.find('.th-unit-indicator').exists()).toBe(true);

    // Static column cells have NO repeated unit indicator; dynamic column cells show row-specific unit
    const weightCells = w.findAll('td.td-col-number').filter((_, i) => i % 2 === 0);
    const targetCells = w.findAll('td.td-col-number').filter((_, i) => i % 2 === 1);
    expect(weightCells.every((c) => !c.find('.cell-number-unit').exists())).toBe(true);
    expect(targetCells[0].find('.cell-number-unit').exists()).toBe(true);
    expect(targetCells[1].find('.cell-number-unit').text()).toBe('PTS');
  });
});
