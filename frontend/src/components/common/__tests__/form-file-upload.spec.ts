import { h } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import FormFileUpload from '../forms/FormFileUpload.vue';

describe('FormFileUpload trigger-only mode', () => {
  it('uses the supplied trigger to open the validated file picker without rendering a dropzone', async () => {
    const inputClick = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    const wrapper = mount(FormFileUpload, {
      props: {
        triggerOnly: true,
        fileRef: '',
        single: true,
        accept: '.jpg,.jpeg,.png'
      },
      slots: {
        trigger: ({ open }: { open: () => void }) =>
          h('button', { type: 'button', onClick: open }, 'Upload photo')
      }
    });

    expect(wrapper.find('.qmt-dropzone').exists()).toBe(false);
    expect(wrapper.find('.qmt-file-list').exists()).toBe(false);
    await wrapper.get('button').trigger('click');
    expect(inputClick).toHaveBeenCalledOnce();

    inputClick.mockRestore();
    wrapper.unmount();
  });
});
