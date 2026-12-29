<template>
  <Button
    :class="extraClass"
    aria-label="Photo actions"
    data-test-id="edit-photo-button"
    rounded
    severity="secondary"
    text
    @click="toggle"
  >
    <template #icon>
      <IconDotsVertical :size="24" />
    </template>
  </Button>
  <Menu ref="menu" :model="items" popup />
</template>

<script lang="ts" setup>
import type { Album } from '@/schema';
import { AlbumService } from '@/services/album-service';
import { useAlbumStore, useDialogStore, usePhotoStore } from '@/stores';
import { getStaticFileUrl } from '@/utils/helper';
import {
  IconDotsVertical,
  IconEdit,
  IconFileExport,
  IconLink,
  IconPhotoStar,
  IconTrash,
} from '@tabler/icons-vue';
import { useMutation } from '@tanstack/vue-query';
import { storeToRefs } from 'pinia';
import { Button, Menu, useToast } from 'primevue';
import { ref, toRefs } from 'vue';

const props = defineProps({
  extraClass: {
    type: String,
    default: '',
  },
  photoKey: {
    type: String,
    required: true,
  },
});

const menu = ref();
const { photoKey } = toRefs(props);

const toast = useToast();
const photoStore = usePhotoStore();
const { setSelectedPhotos, setCurrentPhotoToBeRenamed } = photoStore;
const { refetchAlbums, setCurrentAlbum, isAlbumCover } = useAlbumStore();
const dialogStore = useDialogStore();
const { currentAlbum } = storeToRefs(useAlbumStore());

const { mutate } = useMutation({
  mutationFn: async () => {
    // TODO: should show menu when clicking assign photo cover button
    const albumToBeUpdated = {
      ...(currentAlbum.value as Album),
      albumCover: photoKey.value as string,
    };
    const result = await AlbumService.updateAlbum(albumToBeUpdated);
    return { result, album: albumToBeUpdated };
  },
  onSuccess: async ({ result, album }) => {
    if (result?.code === 200) {
      await refetchAlbums(album.year, true);
      setCurrentAlbum(album);
    }
    toast.add({
      severity: 'success',
      summary: 'Success',
      detail: `Album "${album.albumName}" cover photo updated.`,
      life: 3000,
    });
  },
  onError: () => {
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: 'Error while updating album. Please try again later.',
      life: 3000,
    });
  },
});

const makeCoverPhoto = () => {
  if (!currentAlbum.value || isAlbumCover(photoKey.value)) {
    return;
  }
  mutate();
};

const deletePhoto = () => {
  setSelectedPhotos([photoKey.value]);
  dialogStore.setDialogState('deletePhoto', true);
};

const movePhoto = () => {
  setSelectedPhotos([photoKey.value]);
  dialogStore.setDialogState('movePhoto', true);
};

const renamePhoto = () => {
  setCurrentPhotoToBeRenamed(photoKey.value);
  dialogStore.setDialogState('renamePhoto', true);
};

const copyPhotoLink = async () => {
  try {
    await navigator.clipboard.writeText(getStaticFileUrl(photoKey.value));
    toast.add({
      severity: 'success',
      summary: 'Success',
      detail: 'Photo link copied.',
      life: 3000,
    });
  } catch {
    // Refused permission, or no clipboard at all outside HTTPS.
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: 'Could not copy the photo link.',
      life: 3000,
    });
  }
};

const toggle = (event: Event) => {
  menu.value.toggle(event);
};

const items = [
  {
    label: 'Copy Link',
    icon: IconLink,
    command: copyPhotoLink,
  },
  {
    label: 'Delete Photo',
    icon: IconTrash,
    command: deletePhoto,
  },
  {
    label: 'Move Photo',
    icon: IconFileExport,
    command: movePhoto,
  },
  {
    label: 'Rename Photo',
    icon: IconEdit,
    command: renamePhoto,
  },
  {
    label: 'Make Album Cover',
    icon: IconPhotoStar,
    command: makeCoverPhoto,
    visible: !isAlbumCover(photoKey.value),
  },
];
</script>
