import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';

vi.mock('vue-router', () => ({
  useRoute: () => ({ fullPath: '/test', path: '/test', query: {}, params: {} }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));
import FormInput from '../forms/FormInput.vue';
import FormSelect from '../forms/FormSelect.vue';
import FormCombobox from '../forms/FormCombobox.vue';
import FormTextarea from '../forms/FormTextarea.vue';
import BaseBadge from '../ui/BaseBadge.vue';

describe('FormInput (Figma 5274:6434)', () => {
  it('defaults to md size and switches to sm/lg', () => {
    const md = mount(FormInput, { props: { label: 'Name', modelValue: '' } });
    expect(md.classes()).toContain('is-size-md');

    const sm = mount(FormInput, { props: { size: 'sm', modelValue: '' } });
    expect(sm.classes()).toContain('is-size-sm');

    const lg = mount(FormInput, { props: { size: 'lg', modelValue: '' } });
    expect(lg.classes()).toContain('is-size-lg');
  });

  it('renders required asterisk (aria-hidden) and optional label indicator', () => {
    const req = mount(FormInput, { props: { label: 'Email', required: true } });
    const star = req.find('.required-asterisk');
    expect(star.exists()).toBe(true);
    expect(star.attributes('aria-hidden')).toBe('true');

    const opt = mount(FormInput, { props: { label: 'Phone', optional: true } });
    expect(opt.find('.optional-indicator').text()).toBe('(Optional)');
  });

  it('applies readonly and loading aria attributes', () => {
    const ro = mount(FormInput, { props: { readonly: true, modelValue: 'Locked' } });
    expect(ro.classes()).toContain('is-readonly');
    expect(ro.find('input').attributes('readonly')).toBeDefined();

    const loading = mount(FormInput, { props: { loading: true } });
    expect(loading.find('input').attributes('aria-busy')).toBe('true');
  });

  it('toggles password visibility with aria-pressed', async () => {
    const w = mount(FormInput, { props: { type: 'password', modelValue: 'secret' } });
    const input = w.find('input');
    const toggle = w.find('.password-toggle-btn');
    expect(input.attributes('type')).toBe('password');
    expect(toggle.attributes('aria-pressed')).toBe('false');

    await toggle.trigger('click');
    expect(input.attributes('type')).toBe('text');
    expect(toggle.attributes('aria-pressed')).toBe('true');
  });

  it('supports split number stepper and spinbutton keyboard navigation', async () => {
    const w = mount(FormInput, {
      props: { type: 'number', stepper: 'split', modelValue: 5, min: 0, max: 20, step: 1 }
    });
    const input = w.find('input');
    expect(input.attributes('role')).toBe('spinbutton');
    expect(input.attributes('aria-valuenow')).toBe('5');

    await w.find('.split-stepper-inc').trigger('click');
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([6]);

    await input.trigger('keydown', { key: 'ArrowUp', shiftKey: true });
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([15]);

    await input.trigger('keydown', { key: 'Home' });
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([0]);

    await input.trigger('keydown', { key: 'End' });
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([20]);
  });
});

describe('FormSelect (Figma 5280:10336)', () => {
  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
    { value: 'g', label: 'Gamma' }
  ];

  it('defaults to md, exposes combobox role, and selects an option', async () => {
    const w = mount(FormSelect, {
      props: { label: 'Choice', options, modelValue: '', teleport: false }
    });
    expect(w.classes()).toContain('is-size-md');
    const trigger = w.find('[role="combobox"]');
    expect(trigger.exists()).toBe(true);

    await trigger.trigger('click');
    expect(trigger.attributes('aria-expanded')).toBe('true');

    await w.findAll('[role="option"]')[1].trigger('click');
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['b']);
  });

  it('blocks opening when readonly and sets aria-busy when loading', async () => {
    const ro = mount(FormSelect, {
      props: { options, readonly: true, teleport: false }
    });
    await ro.find('[role="combobox"]').trigger('click');
    expect(ro.find('[role="listbox"]').exists()).toBe(false);

    const ld = mount(FormSelect, { props: { options, loading: true, teleport: false } });
    expect(ld.find('[role="combobox"]').attributes('aria-busy')).toBe('true');
  });

  it('supports Home and End keyboard navigation', async () => {
    const w = mount(FormSelect, {
      props: { id: 'sel-test', options, modelValue: 'b', teleport: false }
    });
    const trigger = w.find('[role="combobox"]');
    await trigger.trigger('click');
    await trigger.trigger('keydown', { key: 'End' });
    expect(trigger.attributes('aria-activedescendant')).toBe('sel-test-listbox-opt-2');
    await trigger.trigger('keydown', { key: 'Home' });
    expect(trigger.attributes('aria-activedescendant')).toBe('sel-test-listbox-opt-0');
  });
});

describe('FormCombobox (Figma 5275:7252)', () => {
  const options = [
    { id: 1, title: 'Teff' },
    { id: 2, title: 'Coffee' }
  ];

  it('defaults to md, filters client-side, and skips filtering when filter=false', async () => {
    const w = mount(FormCombobox, {
      props: { label: 'Crop', options, filter: false }
    });
    expect(w.classes()).toContain('is-size-md');
    const trigger = w.find('[role="combobox"]');
    expect(trigger.attributes('aria-autocomplete')).toBe('list');

    await trigger.trigger('click');
    const input = w.find('.combobox-search-input');
    await input.setValue('zzz');
    expect(w.emitted('search')?.at(-1)).toEqual(['zzz']);
    expect(w.findAll('[role="option"]').length).toBe(2);
  });

  it('blocks opening when readonly and sets aria-busy when loading', async () => {
    const w = mount(FormCombobox, {
      props: { options, readonly: true, loading: true }
    });
    const trigger = w.find('[role="combobox"]');
    expect(trigger.attributes('aria-busy')).toBe('true');
    await trigger.trigger('click');
    expect(w.find('[role="listbox"]').exists()).toBe(false);
  });
});

describe('FormTextarea (Figma 5280:10472)', () => {
  it('defaults to md and rows=4, shows counter and announces near limit', async () => {
    const w = mount(FormTextarea, {
      props: { label: 'Notes', modelValue: 'hi', maxLength: 10, optional: true }
    });
    expect(w.classes()).toContain('is-size-md');
    expect(w.find('textarea').attributes('rows')).toBe('4');
    expect(w.find('.optional-indicator').text()).toBe('(Optional)');
    expect(w.find('.char-counter').text()).toBe('2/10');
    expect(w.find('.char-counter').attributes('aria-live')).toBe('off');

    await w.setProps({ modelValue: '123456789' });
    expect(w.find('.char-counter').attributes('aria-live')).toBe('polite');
  });
});

describe('BaseBadge', () => {
  it('renders semantic color classes via :color prop', () => {
    const w = mount(BaseBadge, {
      props: { color: 'success' },
      slots: { default: 'Active' }
    });
    expect(w.text()).toBe('Active');
    expect(w.find('.qmt-badge').classes()).toContain('qmt-badge--color-success');
  });
});
