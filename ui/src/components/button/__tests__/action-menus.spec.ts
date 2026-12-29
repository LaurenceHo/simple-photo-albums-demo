import App from '@/App.vue';
import EditAlbum from '@/components/button/EditAlbum.vue';
import EditPhoto from '@/components/button/EditPhoto.vue';
import { setupQueryMocks } from '@/mocks/setup-query-mock';
import type { Album } from '@/schema';
import { useAlbumStore, useDialogStore, usePhotoStore, useUserConfigStore } from '@/stores';
import { DARK_MODE_ENABLED } from '@/utils/local-storage-key';
import { createTestingPinia } from '@pinia/testing';
import {
  flushPromises,
  mount,
  RouterLinkStub,
  type ComponentMountingOptions,
  type VueWrapper,
} from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('vue-router', () => ({
  useRoute: vi.fn(() => ({ name: 'albumsByYear', params: { year: '2024' } })),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}));

vi.mock('@tanstack/vue-query', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
}));

// Served from `public/`, which Vitest cannot import as a module.
vi.mock('/logo.png', () => ({ default: '/logo.png' }));

const album: Album = {
  id: 'album-1',
  albumName: 'Album 1',
  year: '2024',
  albumCover: '',
  description: '',
  tags: [],
  isUnlisted: false,
};

const PHOTO_KEY = 'album-1/photo.jpg';

/** Clicks the menu row the way a user does, on its text rather than on the `<li>`. */
const chooseMenuItem = async (label: string) => {
  const text = [...document.querySelectorAll<HTMLElement>('[role="menuitem"] span')].find(
    (span) => span.textContent === label,
  );
  if (!text) throw new Error(`No menu item "${label}"`);
  text.click();
  await flushPromises();
};

/** The menus render their own rows, so these prove a click there still runs the command. */
describe('action menus', () => {
  let wrapper: VueWrapper | undefined;
  let global: NonNullable<ComponentMountingOptions<typeof EditAlbum>['global']>;

  beforeEach(() => {
    localStorage.setItem(DARK_MODE_ENABLED, 'false');
    setupQueryMocks();
    global = {
      plugins: [
        createTestingPinia({ createSpy: vi.fn, stubActions: false }),
        PrimeVue,
        ToastService,
      ],
      stubs: { RouterLink: RouterLinkStub, RouterView: true, Toast: true },
    };
  });

  afterEach(() => {
    wrapper?.unmount();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('opens the edit dialog for the album', async () => {
    wrapper = mount(EditAlbum, { props: { albumItem: album }, global });

    await wrapper.find('button').trigger('click');
    await chooseMenuItem('Edit Album');

    expect(useDialogStore().dialogStates.updateAlbum).toBe(true);
    expect(useAlbumStore().albumToBeUpdate).toMatchObject({ id: album.id });
  });

  it('selects the photo and opens the delete dialog', async () => {
    wrapper = mount(EditPhoto, { props: { photoKey: PHOTO_KEY }, global });

    await wrapper.find('button').trigger('click');
    await chooseMenuItem('Delete Photo');

    expect(usePhotoStore().selectedPhotos).toEqual([PHOTO_KEY]);
    expect(useDialogStore().dialogStates.deletePhoto).toBe(true);
  });

  it.each([
    ['confirms a copied link', () => Promise.resolve(), 'success'],
    ['reports a refused copy', () => Promise.reject(new Error('denied')), 'error'],
  ])('%s', async (_name, result, severity) => {
    const writeText = vi.fn(result);
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'test', clipboard: { writeText } });
    wrapper = mount(EditPhoto, { props: { photoKey: PHOTO_KEY }, global });
    const addToast = vi.spyOn(wrapper.vm.$toast, 'add');

    await wrapper.find('button').trigger('click');
    await chooseMenuItem('Copy Link');

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(PHOTO_KEY));
    expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity }));
  });

  it('opens the new album dialog from the account menu', async () => {
    wrapper = mount(App, { global });
    useUserConfigStore().setUserPermission({
      uid: '1',
      email: 'user@example.com',
      role: 'admin',
      displayName: 'Test User',
    });
    await flushPromises();

    await wrapper.find('[aria-controls="overlay_menu"]').trigger('click');
    await chooseMenuItem('New Album');

    expect(useDialogStore().dialogStates.updateAlbum).toBe(true);
  });
});
