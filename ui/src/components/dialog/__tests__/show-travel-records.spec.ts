import ShowTravelRecords from '@/components/dialog/ShowTravelRecords.vue';
import { setupQueryMocks } from '@/mocks/setup-query-mock';
import { mockTravelRecords } from '@/mocks/travel-records-handler';
import { useDialogStore, useTravelRecordsStore } from '@/stores';
import { createTestingPinia } from '@pinia/testing';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { Popover } from 'primevue';
import PrimeVue from 'primevue/config';
import ConfirmationService from 'primevue/confirmationservice';
import ToastService from 'primevue/toastservice';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

vi.mock('@tanstack/vue-query', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
}));

/** Longer than the 200ms the details wait before opening on hover. */
const HOVER_MS = 250;

/** Long enough for a popover or dialog to finish its closing animation. */
const CLOSE_MS = 1000;

const DETAIL = '#travel-record-details';

describe('ShowTravelRecords.vue', () => {
  let wrapper: VueWrapper;

  const detailButtons = () =>
    [
      ...document.querySelectorAll<HTMLElement>('[data-test-id="travel-record-details-button"]'),
    ] as [HTMLElement, HTMLElement];

  const settle = async (ms = 0) => {
    await vi.advanceTimersByTimeAsync(ms);
    await flushPromises();
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    setupQueryMocks();
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });

    // Attached to the document: the dialog, the popover and Escape all work through it.
    wrapper = mount(ShowTravelRecords, {
      attachTo: document.body,
      global: {
        plugins: [pinia, PrimeVue, ConfirmationService, ToastService],
        stubs: { transition: false },
      },
    });
    const store = useTravelRecordsStore();
    Object.assign(store, { travelRecords: ref(mockTravelRecords.slice(0, 2)) });
    useDialogStore().setDialogState('showTravelRecords', true);
    await settle();
  });

  afterEach(async () => {
    wrapper.unmount();
    await settle(HOVER_MS);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('gives each details button a name of its own', () => {
    const names = detailButtons().map((button) => button.getAttribute('aria-label'));

    expect(names).toContain(
      'Details for Tokyo Haneda Airport to Los Angeles International Airport',
    );
    expect(new Set(names).size).toBe(2);
  });

  it('opens the details on click and describes the button with them', async () => {
    const [first] = detailButtons();

    first.click();
    await settle();

    expect(document.querySelector(DETAIL)?.getAttribute('role')).toBe('tooltip');
    expect(document.querySelector(DETAIL)?.hasAttribute('aria-modal')).toBe(false);
    expect(first.getAttribute('aria-describedby')).toBe('travel-record-details');
  });

  it('moves the open details to another row when that row is hovered', async () => {
    const [first, second] = detailButtons();
    const popover = wrapper.findComponent(Popover);
    first.dispatchEvent(new FocusEvent('focus'));
    await settle(HOVER_MS);
    const before = document.querySelector(DETAIL)?.textContent;
    const align = vi.spyOn(popover.vm as unknown as { alignOverlay: () => void }, 'alignOverlay');

    second.dispatchEvent(new MouseEvent('mouseenter'));
    await settle(HOVER_MS);

    expect(document.querySelector(DETAIL)?.textContent).not.toBe(before);
    expect(align).toHaveBeenCalled();
    expect(first.hasAttribute('aria-describedby')).toBe(false);
    expect(second.getAttribute('aria-describedby')).toBe('travel-record-details');
  });

  it('does not open the details if the pointer leaves straight away', async () => {
    const [first] = detailButtons();

    first.dispatchEvent(new MouseEvent('mouseenter'));
    await settle(50);
    first.dispatchEvent(new MouseEvent('mouseleave'));
    await settle(HOVER_MS);

    expect(document.querySelector(DETAIL)).toBeNull();
  });

  it('closes only the details on the first Escape, and the dialog on the second', async () => {
    const dialogStore = useDialogStore();
    const pressEscape = async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      await settle(CLOSE_MS);
    };
    detailButtons()[0].click();
    await settle();

    await pressEscape();
    expect(document.querySelector(DETAIL)).toBeNull();
    expect(dialogStore.dialogStates.showTravelRecords).toBe(true);

    await pressEscape();
    expect(dialogStore.dialogStates.showTravelRecords).toBe(false);
  });
});
