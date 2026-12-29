<template>
  <div v-if="isFetchingFeaturedAlbums" class="py-4">
    <Skeleton class="mb-4" height="2rem" width="10rem" />
    <div class="flex">
      <Skeleton :size="isXSmallDevice ? '10rem' : '13rem'" class="mr-4"></Skeleton>
      <Skeleton :size="isXSmallDevice ? '10rem' : '13rem'"></Skeleton>
    </div>
  </div>
  <CollapsiblePanel
    v-else-if="featuredAlbums && featuredAlbums.length > 0"
    v-model:collapsed="isFeaturedCollapsed"
    class="my-4"
    data-test-id="featured-albums-panel"
  >
    <template #header>
      <span class="text-xl font-bold">Featured</span>
    </template>
    <Carousel :featured-albums="featuredAlbums" />
  </CollapsiblePanel>
  <div v-if="isFetchingAlbums" class="grid grid-cols-1 gap-2 pt-4 md:grid-cols-2 xl:grid-cols-3">
    <div
      v-for="n in 3"
      :key="n"
      class="border-surface-100 dark:border-surface-800 flex h-28 items-center rounded-md border p-3 sm:h-36"
    >
      <Skeleton :size="isXSmallDevice ? '6rem' : '7rem'" />
      <div class="ml-3 grow">
        <Skeleton class="mb-2" width="10rem" />
        <Skeleton />
      </div>
    </div>
  </div>
  <template v-else>
    <div class="flex flex-wrap justify-between pt-2">
      <div class="flex grow sm:flex-none">
        <Button outlined severity="secondary" @click="toggleSortOrder">
          <template #icon>
            <template v-if="sortOrder === 'asc'">
              <IconSortAscendingLetters :size="24" />
            </template>
            <template v-else>
              <IconSortDescendingLetters :size="24" />
            </template>
          </template>
        </Button>
        <SelectYear
          :selected-year="paramsYear || filteredAlbumsByYear?.year || 'na'"
          extra-class="ml-2 grow sm:w-auto sm:flex-none"
          @select-year="setSelectedYear"
        />
        <SelectTags extra-class="ml-2 grow sm:w-auto sm:flex-none" @select-tags="setSelectedTags" />
      </div>
      <div class="album-list-paginator grow pt-2 sm:flex-none sm:pt-0">
        <Paginator
          v-model:first="firstIndex"
          v-model:rows="itemsPerPage"
          :rows-per-page-options="[10, 20, 30]"
          :total-records="totalItems"
        />
      </div>
    </div>
    <div v-if="isAdmin" class="flex items-center py-4">
      <label for="filter-unlisted-only">Only show unlisted albums</label>
      <ToggleSwitch
        v-model="unlistedOnly"
        class="ml-2"
        data-test-id="album-unlisted-toggle"
        input-id="filter-unlisted-only"
      />
    </div>

    <template v-if="chunkAlbumList.length > 0">
      ({{ totalItems }} album{{ totalItems > 1 ? 's' : '' }})
      <div class="grid grid-cols-1 gap-2 pt-2 md:grid-cols-2 xl:grid-cols-3">
        <Album v-for="album in chunkAlbumList" :key="album.id" :album-item="album" />
      </div>
    </template>
    <template v-else>
      <Message aria-live="polite" role="status" severity="secondary">No results.</Message>
    </template>
  </template>
  <ScrollTop />

  <CreateAlbum v-if="dialogStates.updateAlbum" />
  <CreateAlbumTag v-if="dialogStates.createAlbumTag" />
  <ShowAlbumTags v-if="dialogStates.showAlbumTags" />
</template>

<script lang="ts" setup>
import Album from '@/components/Album.vue';
import Carousel from '@/components/Carousel.vue';
import CollapsiblePanel from '@/components/CollapsiblePanel.vue';
import { CreateAlbum, CreateAlbumTag, ShowAlbumTags } from '@/components/dialog';
import SelectTags from '@/components/select/SelectTags.vue';
import SelectYear from '@/components/select/SelectYear.vue';
import { useDevice } from '@/composables';
import {
  useAlbumStore,
  useDialogStore,
  useFeaturedAlbumsStore,
  useUserConfigStore,
} from '@/stores';
import { IconSortAscendingLetters, IconSortDescendingLetters } from '@tabler/icons-vue';
import { storeToRefs } from 'pinia';
import { Button, Message, Paginator, ScrollTop, Skeleton, ToggleSwitch } from 'primevue';
import { useToast } from 'primevue/usetoast';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const toast = useToast();
const route = useRoute();
const router = useRouter();
const { isXSmallDevice } = useDevice();
const albumStore = useAlbumStore();
const dialogStore = useDialogStore();

const {
  isFetching: isFetchingAlbums,
  filteredAlbums,
  filterState,
  isError: isFetchingAlbumError,
  filteredAlbumsByYear,
  selectedYear,
} = storeToRefs(albumStore);
const { isFetching: isFetchingFeaturedAlbums, data: featuredAlbums } =
  storeToRefs(useFeaturedAlbumsStore());
const { isAdmin } = storeToRefs(useUserConfigStore());
const { dialogStates } = storeToRefs(dialogStore);

onMounted(() => {
  albumStore.setEnabled(true);
  // Initialise selectedYear from route params if available, but only if different
  if (route.params.year && route.params.year !== selectedYear.value) {
    albumStore.setSelectedYear(route.params.year as string);
  }
});

// UI state
const isFeaturedCollapsed = ref(false);

// Pagination state. `firstIndex` is the zero-relative index of the first album on the
// current page, the same shape PrimeVue's Paginator uses, so the two stay in step.
const firstIndex = ref(0);
const itemsPerPage = ref(20);

const sortOrder = computed(() => filterState.value.sortOrder);
const unlistedOnly = computed({
  get: () => filterState.value.unlistedOnly,
  set: (value: boolean) => albumStore.setUnlistedOnly(value),
});

const paramsYear = computed(() => route.params['year'] as string);
const totalItems = computed(() => filteredAlbums.value.length);
const chunkAlbumList = computed(() =>
  filteredAlbums.value.slice(firstIndex.value, firstIndex.value + itemsPerPage.value),
);

const toggleSortOrder = () => albumStore.setSortOrder(sortOrder.value === 'desc' ? 'asc' : 'desc');
const setSelectedTags = (tags: string[]) => albumStore.setSelectedTags(tags);
const setSelectedYear = (year: string) => albumStore.setSelectedYear(year);

watch(
  isFetchingAlbumError,
  (newValue) => {
    if (newValue) {
      toast.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Error while fetching albums. Please try again later.',
        life: 3000,
      });
    }
  },
  { immediate: true },
);

// Changing the year or a filter puts the user back on the first page. Without this the
// Paginator (which is unmounted while albums are fetching, so it restarts at page 1)
// and `firstIndex` would disagree, showing a later page under a "page 1" paginator.
watch([selectedYear, filterState], () => (firstIndex.value = 0), { deep: true });

// The list can also shrink past the current page without the year or a filter changing:
// deleting an album refetches the same year. `slice` clamps its end but not its start,
// so a stale `firstIndex` would render "No results." with albums present. The Paginator
// guards this itself, but only while mounted, and the refetch unmounts it.
watch(totalItems, (total) => {
  if (firstIndex.value < total) return;
  // Land on the last page, matching what the Paginator does when it stays mounted.
  firstIndex.value =
    total === 0 ? 0 : (Math.ceil(total / itemsPerPage.value) - 1) * itemsPerPage.value;
});

watch(paramsYear, (newValue) => {
  // Only update selectedYear if it differs from the current store value
  if (newValue && newValue !== selectedYear.value) {
    albumStore.setSelectedYear(newValue);
  }
});

watch(isFetchingAlbums, (newValue) => {
  if (!newValue && !paramsYear.value) {
    router.push({
      name: 'albumsByYear',
      params: { year: filteredAlbumsByYear.value?.year || 'na' },
    });
  }
});
</script>
