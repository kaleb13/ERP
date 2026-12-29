import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ActivityLogSection, { type ActivityLogEntry } from '../ui/ActivityLogSection.vue';

const entries: ActivityLogEntry[] = [
  { id: 1, actor: 'Marta Tadesse Bekele', action: 'changed sharing status', category: 'status', changed_at: '2026-10-05' },
  { id: 2, actor: 'Selamawit Girma', action: 'updated 5 scale points', category: 'line', changed_at: '2026-09-12' }
];

describe('ActivityLogSection', () => {
  it('shows every entry at once, with only the latest dot marked', () => {
    const wrapper = mount(ActivityLogSection, { props: { entries } });
    expect(wrapper.find('.activity-title').text()).toBe('Activity Log');
    expect(wrapper.findAll('.activity-row')).toHaveLength(2);
    expect(wrapper.findAll('.activity-dot--current')).toHaveLength(1);
    expect(wrapper.find('[aria-expanded]').exists()).toBe(false);
  });

  it('stays visible when nothing has changed yet', () => {
    const wrapper = mount(ActivityLogSection, { props: { entries: [] } });
    expect(wrapper.find('.activity-title').exists()).toBe(true);
    expect(wrapper.find('.activity-empty').text()).toBe('No activity yet.');
  });
});
