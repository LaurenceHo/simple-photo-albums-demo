<template>
  <div
    class="album-list-item border-surface-200 hover:border-surface-300 dark:border-surface-800 dark:hover:border-surface-600 dark:bg-surface-800/50 flex h-28 items-center rounded-md border p-3 hover:shadow-xs sm:h-36"
    data-test-id="list-album-item"
  >
    <router-link
      :to="`/album/${albumItem.year}/${albumItem.id}`"
      class="flex min-w-0 grow items-center self-stretch"
    >
      <div class="relative shrink-0">
        <SquareImage
          v-if="albumItem['albumCover']"
          :alt="`photo album: ${albumItem.albumName}`"
          :size="thumbnailSize"
          :src="`${thumbnail}?tr=w-${thumbnailSize},h-${thumbnailSize}`"
        />
        <NoImagePlaceholder v-else :icon-size="30" :size="thumbnailSize" />
        <!-- Eye-off, not a padlock: unlisted hides the album from the site, it does not
           make its photos confidential. A lock would imply otherwise. -->
        <IconEyeOff
          v-if="albumItem?.isUnlisted"
          v-tooltip="'This album is unlisted'"
          :size="20"
          aria-label="Unlisted album"
          class="absolute top-1 left-1 text-gray-300"
          role="img"
        />
        <IconStarFilled
          v-if="albumItem?.isFeatured"
          :size="20"
          class="absolute top-1 left-1 text-pink-400"
        />
      </div>
      <div class="ml-3 min-w-0 grow">
        <h3 class="text-surface-900 dark:text-surface-300 truncate text-lg font-semibold">
          {{ albumItem.albumName }}
        </h3>
        <p v-if="albumItem.description" class="text-surface-400 dark:text-surface-500 truncate">
          {{ albumItem.description }}
        </p>
        <div class="mt-1 flex flex-nowrap overflow-hidden">
          <Tag
            v-for="tag in tagsForDisplay"
            :key="tag"
            :value="tag"
            class="mr-2"
            severity="success"
          />
        </div>
      </div>
    </router-link>
    <div v-if="isAdmin" class="shrink-0">
      <EditAlbumButton :album-item="albumItem" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { EditAlbumButton } from '@/components/button';
import NoImagePlaceholder from '@/components/NoImagePlaceholder.vue';
import SquareImage from '@/components/SquareImage.vue';
import useDevice from '@/composables/use-device';
import type { Album } from '@/schema';
import { useUserConfigStore } from '@/stores';
import { initialAlbum } from '@/stores/album';
import { IconEyeOff, IconStarFilled } from '@tabler/icons-vue';
import { storeToRefs } from 'pinia';
import Tag from 'primevue/tag';
import { computed, toRefs } from 'vue';

const cdnURL = import.meta.env.VITE_IMAGEKIT_CDN_URL as string;

const props = defineProps({
  albumItem: {
    type: Object as () => Album,
    required: true,
    default: () => initialAlbum,
  },
});

const userConfigStore = useUserConfigStore();
const { isAdmin } = storeToRefs(userConfigStore);

const { isXSmallDevice } = useDevice();
const { albumItem } = toRefs(props);

const thumbnailSize = computed(() => (isXSmallDevice.value ? 90 : 120));
const thumbnail = computed(() => `${cdnURL}/${encodeURI(albumItem.value?.albumCover ?? '')}`);
const tagsForDisplay = computed(() =>
  albumItem.value?.tags ? albumItem.value.tags.slice(0, 3) : [],
);
</script>
