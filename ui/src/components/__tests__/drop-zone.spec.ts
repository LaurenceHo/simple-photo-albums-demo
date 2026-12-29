import DropZone from '@/components/file-uploader/DropZone.vue';
import { setupQueryMocks } from '@/mocks/setup-query-mock';
import { useUploadStore } from '@/stores/upload';
import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import { expect, it, vi } from 'vitest';

vi.mock('@tanstack/vue-query', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
}));

it('ticks "Overwrite existing photos" when its label is clicked', async () => {
  setupQueryMocks();
  const wrapper = mount(DropZone, {
    attachTo: document.body,
    global: {
      plugins: [
        createTestingPinia({ createSpy: vi.fn, stubActions: false }),
        PrimeVue,
        ToastService,
      ],
    },
  });
  const store = useUploadStore();
  expect(store.overwrite).toBe(false);

  wrapper.find<HTMLLabelElement>('label').element.click();
  await wrapper.vm.$nextTick();

  expect(store.overwrite).toBe(true);
  wrapper.unmount();
});
