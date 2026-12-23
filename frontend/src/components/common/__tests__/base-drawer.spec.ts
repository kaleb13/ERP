import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';

vi.mock('vue-router', () => ({
  useRoute: () => ({ fullPath: '/test', path: '/test', query: {}, params: {} }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));

import BaseDrawer from '../overlays/BaseDrawer.vue';

describe('BaseDrawer detail preview Print & Download header icons', () => {
  it('renders Print, Download, and Close icon buttons by default on right detail preview drawers', async () => {
    const onPrint = vi.fn();
    const onDownload = vi.fn();
    const w = mount(BaseDrawer, {
      props: {
        show: true,
        position: 'right',
        title: 'Five-Point Agreement',
        subtitle: 'AGREE_5',
        onPrint,
        onDownload
      },
      global: {
        stubs: { teleport: true }
      }
    });

    const printBtn = w.find('button[aria-label="Print"]');
    const downloadBtn = w.find('button[aria-label="Download"]');
    const closeBtn = w.find('button[aria-label="Close"]');

    expect(printBtn.exists()).toBe(true);
    expect(downloadBtn.exists()).toBe(true);
    expect(closeBtn.exists()).toBe(true);

    await printBtn.trigger('click');
    expect(onPrint).toHaveBeenCalledTimes(1);

    await downloadBtn.trigger('click');
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('omits Print and Download icon buttons by default on bottom contextual Create drawers', () => {
    const w = mount(BaseDrawer, {
      props: {
        show: true,
        position: 'bottom',
        title: 'Create Agreement',
        showFullForm: true
      },
      global: {
        stubs: { teleport: true }
      }
    });

    expect(w.find('button[aria-label="Print"]').exists()).toBe(false);
    expect(w.find('button[aria-label="Download"]').exists()).toBe(false);
    expect(w.find('button[aria-label="Close"]').exists()).toBe(true);
  });
});

