import Carousel from '@/components/Carousel.vue';
import type { Album } from '@/schema';
import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

/** jsdom has neither observer, and PrimeVue constructs both as soon as it mounts. */
class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const SLIDE_WIDTH = 240;

const album = (id: string): Album => ({
  id,
  albumName: `Album ${id}`,
  year: '2024',
  albumCover: `${id}/cover photo.jpg`,
  description: '',
  tags: [],
  isUnlisted: false,
});

enableAutoUnmount(afterEach);

/**
 * jsdom does no layout, so the sizes PrimeVue works its pages out from are supplied here:
 * a viewport `visible` slides wide holding `count` of them.
 */
const mountCarousel = async (count: number, visible: number) => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(visible * SLIDE_WIDTH);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(
    Math.max(count, visible) * SLIDE_WIDTH,
  );
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return [...(this.parentElement?.children ?? [])].indexOf(this) * SLIDE_WIDTH;
  });

  const wrapper = mount(Carousel, {
    props: { featuredAlbums: Array.from({ length: count }, (_, i) => album(String(i + 1))) },
    global: { plugins: [PrimeVue], stubs: { RouterLink: RouterLinkStub } },
  });
  await nextTick();
  await nextTick();
  return wrapper;
};

describe('Carousel.vue', () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ObserverStub);
    vi.stubGlobal('IntersectionObserver', ObserverStub);
    scrollTo.mockClear();
    Element.prototype.scrollTo = scrollTo;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('links each slide to its album and encodes the cover path', async () => {
    const wrapper = await mountCarousel(2, 4);

    expect(wrapper.findAll('[data-test-id="carousel-slide"]')).toHaveLength(2);
    expect(wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toEqual([
      '/album/2024/1',
      '/album/2024/2',
    ]);
    expect(wrapper.find('img').attributes('src')).toContain('/1/cover%20photo.jpg?tr=w-240,h-240');
  });

  it('shows no controls when every album already fits', async () => {
    const wrapper = await mountCarousel(2, 4);

    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it('names the arrows and offers one dot per page when albums overflow', async () => {
    const wrapper = await mountCarousel(5, 3);

    expect(wrapper.find('[aria-label="Previous featured albums"]').exists()).toBe(true);
    expect(wrapper.find('[aria-label="Next featured albums"]').exists()).toBe(true);
    // Five slides, three visible: three distinct scroll positions.
    expect(wrapper.findAll('[data-pc-name="carouselindicator"]')).toHaveLength(3);
  });

  it('wraps from the first page back to the last', async () => {
    const wrapper = await mountCarousel(5, 3);
    scrollTo.mockClear();

    await wrapper.find('[aria-label="Previous featured albums"]').trigger('click');

    expect(scrollTo).toHaveBeenCalledWith({ left: 2 * SLIDE_WIDTH, behavior: 'smooth' });
  });

  it('moves a screenful at a time, stopping at the end before going round', async () => {
    const wrapper = await mountCarousel(8, 3);
    const next = wrapper.find('[aria-label="Next featured albums"]');
    const positions: number[] = [];

    for (let press = 0; press < 3; press++) {
      scrollTo.mockClear();
      await next.trigger('click');
      positions.push(scrollTo.mock.lastCall?.[0].left / SLIDE_WIDTH);
    }

    // Eight slides, three visible: 5 is the last position there is.
    expect(positions).toEqual([3, 5, 0]);
  });

  it('follows a scroll without scrolling back, which would fight a drag in progress', async () => {
    const wrapper = await mountCarousel(8, 3);
    const strip = wrapper.find('[data-test-id="carousel-slide"]').element.parentElement!;
    scrollTo.mockClear();

    strip.scrollLeft = 2 * SLIDE_WIDTH;
    strip.dispatchEvent(new Event('scroll'));
    // PrimeVue settles on a page once scrolling has paused for 80ms.
    await new Promise((resolve) => setTimeout(resolve, 120));

    expect(scrollTo).not.toHaveBeenCalled();
    // The page was still picked up: from slide 2, a screenful on is slide 5.
    await wrapper.find('[aria-label="Next featured albums"]').trigger('click');
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 5 * SLIDE_WIDTH, behavior: 'smooth' });
  });

  it('keeps slides PrimeVue considers out of view exposed to screen readers', async () => {
    let report: IntersectionObserverCallback = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class extends ObserverStub {
        constructor(callback: IntersectionObserverCallback) {
          super();
          report = callback;
        }
      },
    );
    const wrapper = await mountCarousel(5, 3);
    const target = wrapper.findAll('[data-test-id="carousel-slide"]')[4]!.element;

    report(
      [{ target, isIntersecting: false } as unknown as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
    // Proves the report reached PrimeVue; otherwise the check below would pass on its own.
    expect(target.getAttribute('aria-hidden')).toBe('true');
    await flushPromises();

    expect(target.hasAttribute('aria-hidden')).toBe(false);
  });

  it('cancels native dragging, which would otherwise leave the strip stuck to the mouse', async () => {
    const wrapper = await mountCarousel(5, 3);
    const event = new Event('dragstart', { bubbles: true, cancelable: true });

    wrapper.find('img').element.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });
});
