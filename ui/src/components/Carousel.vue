<template>
  <PrimeCarousel
    ref="carousel"
    aria-label="Featured albums"
    auto-size
    class="relative"
    @update:page="page = $event"
  >
    <!-- `dragstart` is cancelled because slides are links wrapping images, both natively
         draggable: a native drag fires `pointercancel`, which PrimeVue does not listen for,
         leaving the strip stuck to the mouse after release.

         Snapping is off while the strip is held: PrimeVue does this too, but its next
         re-render, as the page changes mid-drag, puts it back and the strip jumps. -->
    <CarouselContent
      ref="content"
      class="data-swiping:snap-none! [&::-webkit-scrollbar]:hidden"
      @dragstart.prevent
    >
      <CarouselItem
        v-for="albumItem in featuredAlbums"
        :key="albumItem.id"
        class="w-45 sm:w-56"
        data-test-id="carousel-slide"
      >
        <router-link :to="`/album/${albumItem.year}/${albumItem.id}`">
          <div class="relative cursor-pointer">
            <SquareImage
              v-if="albumItem.albumCover"
              :alt="`photo album ${albumItem.albumName}`"
              :src="`${cdnURL}/${encodeURI(albumItem.albumCover)}?tr=w-240,h-240`"
            />
            <NoImagePlaceholder v-else />
            <div
              class="absolute top-0 right-0 left-0 flex h-8 flex-wrap items-center overflow-hidden rounded-t-md bg-black/60 px-2 transition-all duration-500"
            >
              <div class="truncate text-white">{{ albumItem.albumName }}</div>
            </div>
          </div>
        </router-link>
      </CarouselItem>
    </CarouselContent>

    <!-- Only for `pageCount`, which hides the controls when every album already fits. Its `a11yAttrs` are deliberately not
         bound - their key handler relies on a ref that exists only in the non-composed
         Carousel, and throws here. -->
    <CarouselIndicators v-slot="{ pageCount }" as-child>
      <template v-if="pageCount > 1">
        <Button
          aria-label="Previous featured albums"
          class="absolute top-[35%] left-0"
          icon-only
          rounded
          @click="showPrevious(pageCount)"
        >
          <IconChevronLeft :size="24" />
        </Button>
        <Button
          aria-label="Next featured albums"
          class="absolute top-[35%] right-0"
          icon-only
          rounded
          @click="showNext(pageCount)"
        >
          <IconChevronRight :size="24" />
        </Button>
        <div class="mt-3 hidden flex-wrap justify-center gap-2 sm:flex">
          <CarouselIndicator v-for="page in pageCount" :key="page" :page="page - 1" />
        </div>
      </template>
    </CarouselIndicators>
  </PrimeCarousel>
</template>

<script lang="ts" setup>
import NoImagePlaceholder from '@/components/NoImagePlaceholder.vue';
import SquareImage from '@/components/SquareImage.vue';
import type { Album } from '@/schema';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-vue';
import {
  Button,
  CarouselContent,
  CarouselIndicator,
  CarouselIndicators,
  CarouselItem,
  // Aliased: this file is itself `Carousel`.
  Carousel as PrimeCarousel,
} from 'primevue';
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';

defineProps<{
  featuredAlbums: Album[];
}>();

const cdnURL = import.meta.env.VITE_IMAGEKIT_CDN_URL as string;

/** PrimeVue counts one page per scroll position, so page `n` starts at slide `n`. */
const page = ref(0);
/**
 * Followed, not bound: PrimeVue also reports a page when a drag merely pauses, and handing
 * that back as a prop makes it scroll there while the user is still holding the strip.
 */
const carousel = useTemplateRef<{ scrollToPage: (page: number) => void }>('carousel');
const content = useTemplateRef<{ $el: HTMLElement }>('content');

/** How many whole slides fit in the strip, i.e. how far one arrow press should move. */
const visibleSlides = (): number => {
  const strip = content.value?.$el;
  const [first, second] =
    strip?.querySelectorAll<HTMLElement>('[data-test-id="carousel-slide"]') ?? [];
  if (!strip || !first || !second) return 1;

  // Start to start, so the gap between slides is included.
  const stride = second.offsetLeft - first.offsetLeft;
  return stride > 0 ? Math.max(1, Math.floor(strip.clientWidth / stride)) : 1;
};

/**
 * Our own arrows, because PrimeVue's move a single slide at a time. These move a screenful,
 * stopping at the end first and only then going round to the other side.
 */
const showNext = (pageCount: number) => {
  const last = pageCount - 1;
  carousel.value?.scrollToPage(
    page.value >= last ? 0 : Math.min(page.value + visibleSlides(), last),
  );
};

const showPrevious = (pageCount: number) => {
  carousel.value?.scrollToPage(
    page.value <= 0 ? pageCount - 1 : Math.max(page.value - visibleSlides(), 0),
  );
};

/**
 * PrimeVue marks slides that are mostly scrolled out of view `aria-hidden`, yet their links
 * can still be tabbed to: a screen reader would land on a link it cannot announce. PrimeVue
 * has no option for this and sets the attribute directly, so it is taken off again here.
 */
const ariaHiddenObserver = new MutationObserver((mutations) => {
  for (const { target } of mutations) (target as Element).removeAttribute('aria-hidden');
});

onMounted(() => {
  if (!content.value) return;
  // `subtree` is needed to reach the slides. Icons inside them set `aria-hidden` only
  // as they render, never as a later change, so they are unaffected.
  ariaHiddenObserver.observe(content.value.$el, {
    attributeFilter: ['aria-hidden'],
    subtree: true,
  });
});

onBeforeUnmount(() => ariaHiddenObserver.disconnect());
</script>
