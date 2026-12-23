import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import BaseTooltip from '../ui/BaseTooltip.vue';

describe('BaseTooltip (Figma 3345:33314 / 3345:33475)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('renders dark simple tooltip with 16x6 SVG arrow on hover', async () => {
    const w = mount(BaseTooltip, {
      props: {
        text: 'This is a tooltip',
        delay: 0
      },
      slots: {
        default: '<button type="button" class="trigger">Hover</button>'
      }
    });

    await w.find('.qmt-tooltip-target-wrapper').trigger('mouseenter');
    vi.advanceTimersByTime(10);
    await nextTick();

    const bubble = document.body.querySelector('[role="tooltip"]');
    expect(bubble).not.toBeNull();
    expect(bubble?.classList.contains('qmt-tooltip-bubble--dark')).toBe(true);
    expect(bubble?.classList.contains('qmt-tooltip-bubble--top')).toBe(true);
    expect(bubble?.textContent).toContain('This is a tooltip');
    const arrow = bubble?.querySelector('svg.qmt-tooltip-arrow');
    expect(arrow).not.toBeNull();
    expect(arrow?.getAttribute('width')).toBe('16');
    expect(arrow?.getAttribute('height')).toBe('6');

    w.unmount();
  });

  it('renders light supporting-text tooltip with no arrow when arrow=false', async () => {
    const w = mount(BaseTooltip, {
      props: {
        theme: 'light',
        text: 'Tooltip heading',
        supportingText: 'Helpful supporting explanation.',
        arrow: false,
        delay: 0
      },
      slots: {
        default: '<button type="button">Info</button>'
      }
    });

    await w.find('.qmt-tooltip-target-wrapper').trigger('focusin');
    vi.advanceTimersByTime(10);
    await nextTick();

    const bubble = document.body.querySelector('[role="tooltip"]');
    expect(bubble).not.toBeNull();
    expect(bubble?.classList.contains('qmt-tooltip-bubble--light')).toBe(true);
    expect(bubble?.classList.contains('qmt-tooltip-bubble--supporting')).toBe(true);
    expect(bubble?.querySelector('.qmt-tooltip-title')?.textContent?.trim()).toBe('Tooltip heading');
    expect(bubble?.querySelector('.qmt-tooltip-supporting')?.textContent?.trim()).toBe('Helpful supporting explanation.');
    expect(bubble?.querySelector('svg.qmt-tooltip-arrow')).toBeNull();

    w.unmount();
  });

  it('renders optional Learn More button, keeps interactive mode, and emits action', async () => {
    const w = mount(BaseTooltip, {
      props: {
        theme: 'dark',
        text: 'Need details?',
        supportingText: 'Read the full guide.',
        showButton: true,
        buttonLabel: 'Learn More',
        placement: 'right',
        arrowAlign: 'start',
        delay: 0
      },
      slots: {
        default: '<button type="button">Help</button>'
      }
    });

    await w.find('.qmt-tooltip-target-wrapper').trigger('mouseenter');
    vi.advanceTimersByTime(10);
    await nextTick();

    const bubble = document.body.querySelector('[role="tooltip"]') as HTMLElement | null;
    expect(bubble).not.toBeNull();
    expect(bubble?.classList.contains('is-interactive')).toBe(true);
    const sideArrow = bubble?.querySelector('svg.qmt-tooltip-arrow');
    expect(sideArrow?.getAttribute('width')).toBe('6');
    expect(sideArrow?.getAttribute('height')).toBe('16');

    const btn = bubble?.querySelector('button.qmt-tooltip-action') as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toContain('Learn More');
    btn?.click();
    await nextTick();

    expect(w.emitted('action')).toHaveLength(1);
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();

    w.unmount();
  });

  it('does not open when disabled and hides on Escape', async () => {
    const disabledWrapper = mount(BaseTooltip, {
      props: { text: 'Hidden', disabled: true, delay: 0 },
      slots: { default: '<span>Target</span>' }
    });
    await disabledWrapper.find('.qmt-tooltip-target-wrapper').trigger('mouseenter');
    vi.advanceTimersByTime(10);
    await nextTick();
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
    disabledWrapper.unmount();

    const w = mount(BaseTooltip, {
      props: { text: 'Dismiss me', delay: 0 },
      slots: { default: '<span>Target</span>' }
    });
    await w.find('.qmt-tooltip-target-wrapper').trigger('mouseenter');
    vi.advanceTimersByTime(10);
    await nextTick();
    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
    w.unmount();
  });

  it('opens and pins on click when clickToOpen=true and closes on second click', async () => {
    const w = mount(BaseTooltip, {
      props: {
        text: 'Locked by Owning Framework Version',
        supportingText: 'Issue a new framework version to modify rules.',
        clickToOpen: true,
        delay: 100
      },
      slots: { default: '<span class="badge-trigger">Locked Scheme</span>' }
    });

    await w.find('.badge-trigger').trigger('click');
    await nextTick();
    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull();

    // Mouseleave keeps it open while pinned by click
    await w.find('.qmt-tooltip-target-wrapper').trigger('mouseleave');
    await nextTick();
    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull();

    // Second click closes it
    await w.find('.badge-trigger').trigger('click');
    await nextTick();
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();

    w.unmount();
  });
});
