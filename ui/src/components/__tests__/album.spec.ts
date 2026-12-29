import Album from '@/components/Album.vue';
import { setupQueryMocks } from '@/mocks/setup-query-mock';
import { useUserConfigStore } from '@/stores';
import { createTestingPinia } from '@pinia/testing';
import { mount, RouterLinkStub } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import { expect, it, vi } from 'vitest';

vi.mock('vue-router', () => ({
  useRoute: vi.fn(() => ({ params: {} })),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}));

vi.mock('@tanstack/vue-query', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
}));

it('links to the album, keeping the edit button outside the link', async () => {
  setupQueryMocks();
  const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
  useUserConfigStore(pinia).setUserPermission({
    uid: '1',
    email: 'user@example.com',
    role: 'admin',
    displayName: 'Test User',
  });
  const wrapper = mount(Album, {
    props: {
      albumItem: {
        id: 'album-1',
        albumName: 'Album 1',
        year: '2024',
        albumCover: '',
        description: '',
        tags: [],
        isUnlisted: false,
      },
    },
    global: {
      plugins: [pinia, PrimeVue, ToastService],
      stubs: { RouterLink: RouterLinkStub },
      directives: { tooltip: {} },
    },
  });

  const link = wrapper.findComponent(RouterLinkStub);
  expect(link.props('to')).toBe('/album/2024/album-1');
  expect(link.text()).toContain('Album 1');
  expect(wrapper.find('button').exists()).toBe(true);
  expect(link.find('button').exists()).toBe(false);
});
