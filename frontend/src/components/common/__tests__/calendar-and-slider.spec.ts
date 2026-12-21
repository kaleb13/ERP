import { describe, expect, it, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ fullPath: '/test', path: '/test', query: {}, params: {} }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));

import SliderBar from '../forms/SliderBar.vue';
import FormSlider from '../forms/FormSlider.vue';
import CalendarPopover from '../forms/CalendarPopover.vue';
import FormInput from '../forms/FormInput.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('SliderBar & FormSlider (Figma 5561:179 / 5562:1306)', () => {
  it('supports single-thumb keyboard navigation and emits update + change', async () => {
    const w = mount(SliderBar, {
      props: { modelValue: 50, min: 0, max: 100, step: 5, size: 'md' }
    });
    const thumb = w.find('[role="slider"]');
    expect(thumb.attributes('aria-valuenow')).toBe('50');

    await thumb.trigger('keydown', { key: 'ArrowRight' });
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([55]);
    expect(w.emitted('change')?.at(-1)).toEqual([55]);

    await thumb.trigger('keydown', { key: 'End' });
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([100]);

    await thumb.trigger('keydown', { key: 'Home' });
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([0]);
  });

  it('supports range-mode dual thumbs that do not cross', async () => {
    const w = mount(SliderBar, {
      props: { type: 'range', modelValue: [33, 67], min: 0, max: 100, step: 1 }
    });
    const thumbs = w.findAll('[role="slider"]');
    expect(thumbs).toHaveLength(2);
    expect(thumbs[0].attributes('aria-valuenow')).toBe('33');
    expect(thumbs[1].attributes('aria-valuenow')).toBe('67');

    // Attempt to move low thumb past high thumb (Home -> End)
    await thumbs[0].trigger('keydown', { key: 'End' });
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([[67, 67]]);
  });

  it('renders header, tooltip, and bottom value layouts with marks and supporting text', () => {
    const header = mount(FormSlider, {
      props: {
        label: 'Weight',
        type: 'range',
        modelValue: [33, 67],
        valuePosition: 'header',
        showMarks: true,
        showSupportingText: true,
        supportingText: 'Pick acceptable band.'
      }
    });
    expect(header.find('.qmt-slider__header-value').text()).toBe('33% – 67%');
    expect(header.find('.qmt-slider__marks').exists()).toBe(true);
    expect(header.find('.qmt-slider__supporting').text()).toBe('Pick acceptable band.');

    const tip = mount(FormSlider, {
      props: {
        label: 'Score',
        modelValue: 50,
        valuePosition: 'tooltip'
      }
    });
    expect(tip.findAll('.qmt-slider__bubble-box')).toHaveLength(1);
    expect(tip.find('.qmt-slider__bubble-box').text()).toBe('50%');

    const bottom = mount(FormSlider, {
      props: {
        label: 'Range',
        type: 'range',
        modelValue: [25, 75],
        valuePosition: 'bottom'
      }
    });
    const bottomVals = bottom.findAll('.qmt-slider__bottom-value');
    expect(bottomVals).toHaveLength(2);
    expect(bottomVals[0].text()).toBe('25%');
    expect(bottomVals[1].text()).toBe('75%');
  });
});

describe('CalendarPopover (Figma 3559:10554) & FormInput date integration', () => {
  it('selects a date in basic mode and emits ISO string on Save', async () => {
    const w = mount(CalendarPopover, {
      props: {
        variant: 'basic',
        modelValue: '2025-09-10'
      }
    });
    await w.find('button[aria-label="2025-09-15"]').trigger('click');
    const saveBtn = w.findAll('button').find((b) => b.text().trim() === 'Save');
    expect(saveBtn).toBeDefined();
    await saveBtn?.trigger('click');
    expect(w.emitted('save')?.at(-1)).toEqual(['2025-09-15']);
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['2025-09-15']);
  });

  it('supports two-month-range selection and clear', async () => {
    const w = mount(CalendarPopover, {
      props: {
        variant: 'two-month-range',
        rangeValue: ['2024-11-10', '2024-11-18']
      }
    });
    expect(w.findAll('.qmt-cal__month')).toHaveLength(2);
    const saveBtn = w.findAll('button').find((b) => b.text().trim() === 'Save');
    await saveBtn?.trigger('click');
    expect(w.emitted('save')?.at(-1)).toEqual([['2024-11-10', '2024-11-18']]);

    const clearBtn = w.findAll('button').find((b) => b.text().trim() === 'Clear');
    await clearBtn?.trigger('click');
    expect(w.emitted('clear')).toHaveLength(1);
    expect(w.emitted('update:rangeValue')?.at(-1)).toEqual([null]);
  });

  it('renders month-time slots, month-time-stepper AM/PM, and quick-action presets', async () => {
    const slots = mount(CalendarPopover, {
      props: { variant: 'month-time', modelValue: '2025-09-10T09:30:00' }
    });
    expect(slots.find('.qmt-cal__time-slots').exists()).toBe(true);
    const slotBtn = slots.findAll('.qmt-cal__slot-btn').find((b) => b.text().trim() === '11:30 AM');
    await slotBtn?.trigger('click');
    await slots.findAll('button').find((b) => b.text().trim() === 'Save')?.trigger('click');
    expect(slots.emitted('save')?.at(-1)).toEqual(['2025-09-10T11:30:00']);

    const stepper = mount(CalendarPopover, {
      props: { variant: 'month-time-stepper', modelValue: '2025-09-10T01:30:30' }
    });
    expect(stepper.find('.qmt-cal__time-readout').text()).toBe('1:30:30AM');
    await stepper.findAll('.qmt-cal__ampm-btn')[1].trigger('click');
    expect(stepper.find('.qmt-cal__time-readout').text()).toBe('1:30:30PM');

    const quick = mount(CalendarPopover, {
      props: { variant: 'month-quick-action' }
    });
    expect(quick.findAll('.qmt-cal__preset-btn')).toHaveLength(7);
    await quick.findAll('.qmt-cal__preset-btn')[3].trigger('click'); // Last 7 days
    expect(quick.find('.qmt-cal__preset-btn.is-active').text()).toBe('Last 7 days');
  });

  it('supports Ethiopian Calendar (EC) and opens inside FormInput type="date"', async () => {
    const w = mount(FormInput, {
      props: {
        type: 'date',
        label: 'Start Date',
        modelValue: '2025-09-10'
      }
    });
    await w.find('.leading-date-trigger').trigger('click');
    await nextTick();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('September');

    const targetDay = document.body.querySelector('button[aria-label="2025-09-12"]') as HTMLButtonElement | null;
    expect(targetDay).not.toBeNull();
    targetDay?.click();
    await nextTick();

    const saveBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Save'
    ) as HTMLButtonElement | undefined;
    saveBtn?.click();
    await nextTick();

    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['2025-09-12']);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    w.unmount();
  });
});
