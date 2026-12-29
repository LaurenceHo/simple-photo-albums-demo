<template>
  <Dialog
    v-model:visible="visible"
    :breakpoints="{ '960px': '75vw', '641px': '90vw' }"
    :closable="false"
    class="w-[450px]"
    modal
  >
    <template #header>
      <span class="text-lg font-semibold" data-test-id="dialog-title">
        {{ albumToBeUpdate?.id ? 'Edit' : 'New' }} Album
      </span>
    </template>

    <form @reset.prevent="resetAlbum" @submit.prevent="validateAndSubmit">
      <div class="mb-4">
        <div class="mb-4 flex items-center pb-4">
          <label for="album-unlisted">Unlisted album</label>
          <ToggleSwitch
            v-model="unlistedAlbum"
            :disabled="isCreatingAlbum"
            class="ml-2"
            input-id="album-unlisted"
          />
        </div>

        <div class="mb-4 pb-4">
          <FloatLabel>
            <Select
              v-model="selectedYear"
              :invalid="v$.selectedYear.$invalid"
              :options="yearOptions"
              class="w-full"
              data-test-id="select-album-year"
              input-id="select-year"
            />
            <label for="select-year">Select Year</label>
          </FloatLabel>
          <Message
            v-if="v$.selectedYear.$invalid"
            aria-live="polite"
            class="mt-1"
            role="status"
            severity="error"
            size="small"
            variant="simple"
          >
            Year is required
          </Message>
        </div>

        <div class="mb-4 pb-4">
          <FloatLabel>
            <InputText
              id="album-id"
              v-model="albumId"
              :disabled="albumToBeUpdate?.id !== '' || isCreatingAlbum"
              :invalid="v$.albumId.$invalid"
              class="w-full"
              data-test-id="input-album-id"
            />
            <label for="album-id">Album ID</label>
          </FloatLabel>
          <Message
            v-if="v$.albumId.$invalid"
            aria-live="polite"
            class="mt-1"
            role="status"
            severity="error"
            size="small"
            variant="simple"
          >
            {{ v$.albumId.$silentErrors[0]?.$message }}
          </Message>
          <div class="mt-1 flex items-center justify-between text-gray-500">
            <small v-if="!albumToBeUpdate?.id">
              Once album is created, album id cannot be changed.
            </small>
            <small class="ml-auto">{{ albumId.length }}/30</small>
          </div>
        </div>

        <div class="mb-4 pb-4">
          <FloatLabel>
            <InputText
              id="album-name"
              v-model="albumName"
              :disabled="isCreatingAlbum"
              :invalid="v$.albumName.$invalid"
              class="w-full"
              data-test-id="input-album-name"
            />
            <label for="album-name">Album Name</label>
          </FloatLabel>
          <div class="mt-1 flex items-center justify-between text-gray-500">
            <Message
              v-if="v$.albumName.$invalid"
              aria-live="polite"
              role="status"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ v$.albumName.$silentErrors[0]?.$message }}
            </Message>
            <small class="ml-auto">{{ albumName.length }}/50</small>
          </div>
        </div>

        <div class="mb-4 pb-4">
          <FloatLabel>
            <Textarea
              id="album-desc"
              v-model="albumDesc"
              :disabled="isCreatingAlbum"
              :rows="3"
              class="w-full"
              data-test-id="input-album-desc"
            />
            <label for="album-desc">Album Description</label>
          </FloatLabel>
          <div class="mt-1 flex items-center justify-between text-gray-500">
            <Message
              v-if="v$.albumDesc.$invalid"
              aria-live="polite"
              role="status"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ v$.albumDesc.$silentErrors[0]?.$message }}
            </Message>
            <small class="ml-auto">{{ albumDesc.length }}/200</small>
          </div>
        </div>

        <div class="mb-4 flex gap-2">
          <FloatLabel class="w-full grow">
            <SelectTags
              :selected-tags="selectedAlbumTags"
              extra-class="w-full"
              @select-tags="setSelectedTags"
            />
            <label for="select-tags">Album Tag</label>
          </FloatLabel>

          <Button
            data-test-id="create-tag-button"
            severity="secondary"
            text
            @click="dialogStore.setDialogState('createAlbumTag', true)"
          >
            <IconPlus :size="24" />
          </Button>
        </div>

        <div class="mb-4 pb-4">
          <div class="flex items-center">
            <label for="album-featured">Featured album</label>
            <ToggleSwitch
              v-model="featuredAlbum"
              :disabled="isCreatingAlbum || unlistedAlbum"
              class="ml-2"
              input-id="album-featured"
            />
          </div>
          <small v-if="unlistedAlbum" class="text-gray-500">
            Cannot be featured album if album is unlisted.
          </small>
        </div>

        <div class="mb-4">
          <FloatLabel>
            <AutoComplete
              v-model="selectedPlace"
              :disabled="isCreatingAlbum"
              :loading="isSearching"
              :suggestions="placeSuggestions"
              class="w-full"
              input-class="w-full"
              input-id="album-location"
              option-label="displayName"
              @complete="searchPlace"
            >
              <template #option="{ option }">
                <div class="flex flex-col">
                  <span class="font-bold">{{ option.displayName }}</span>
                  <span class="text-sm text-gray-600">{{ option.formattedAddress }}</span>
                </div>
              </template>
              <template #empty>
                <div class="text-gray-500 italic">No suggestion found</div>
              </template>
            </AutoComplete>
            <label for="album-location">Album Location</label>
          </FloatLabel>
        </div>

        <div v-if="selectedPlace && locationLatitude !== 0 && locationLongitude !== 0" class="mt-4">
          <PhotoLocationMap :latitude="locationLatitude" :longitude="locationLongitude" />
        </div>

        <!-- A summary row plus a button, following the Album Tag row above: the album
             dialog is a staged form whose Reset discards changes, while track upload and
             delete hit R2 immediately. Embedding the uploader here would leave Reset
             unable to undo an upload and Cancel unable to undo a delete. -->
        <div class="mt-4 mb-4 flex items-center gap-2">
          <div class="grow">
            <div class="text-surface-900 dark:text-surface-300">GPS tracks</div>
            <small class="text-surface-400" data-test-id="gps-track-count">
              {{ gpsTrackSummary }}
            </small>
          </div>
          <Button
            :disabled="!albumToBeUpdate?.id || isCreatingAlbum"
            data-test-id="manage-gps-tracks-button"
            label="Manage"
            severity="secondary"
            text
            @click="dialogStore.setDialogState('manageGpsTracks', true)"
          />
        </div>
      </div>

      <div class="flex justify-end">
        <Button
          :disabled="isCreatingAlbum"
          class="mr-2"
          data-test-id="cancel-button"
          label="Cancel"
          text
          @click="resetAlbum"
        />
        <Button
          :disabled="v$.$invalid"
          :label="albumToBeUpdate?.id ? 'Update' : 'Create'"
          :loading="isCreatingAlbum"
          autofocus
          data-test-id="submit-album-button"
          type="submit"
        />
      </div>
    </form>
  </Dialog>

  <ManageGpsTracks v-if="dialogStates.manageGpsTracks" />
</template>

<script lang="ts" setup>
import PhotoLocationMap from '@/components/PhotoLocationMap.vue';
import SelectTags from '@/components/select/SelectTags.vue';
import type { Album, Place } from '@/schema';
import ManageGpsTracks from '@/components/dialog/ManageGpsTracks.vue';
import { AlbumService } from '@/services/album-service';
import { AlbumTagService } from '@/services/album-tag-service';
import { LocationService } from '@/services/location-service';
import { useAlbumStore, useAlbumTagsStore, useDialogStore, useGpsTrackStore } from '@/stores';
import { initialAlbum } from '@/stores/album';
import { getYearOptions } from '@/utils/helper';
import { IconPlus } from '@tabler/icons-vue';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { useVuelidate } from '@vuelidate/core';
import { helpers, maxLength, minLength, required } from '@vuelidate/validators';
import { storeToRefs } from 'pinia';
import {
  AutoComplete,
  Button,
  Dialog,
  FloatLabel,
  InputText,
  Message,
  Select,
  Textarea,
  ToggleSwitch,
} from 'primevue';
import { useToast } from 'primevue/usetoast';
import { isEmpty } from 'radash';
import { computed, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

const toast = useToast();
const router = useRouter();
const queryClient = useQueryClient();

const dialogStore = useDialogStore();
const albumTagsStore = useAlbumTagsStore();
const albumStore = useAlbumStore();

const { setAlbumToBeUpdated } = albumStore;
const { dialogStates } = storeToRefs(dialogStore);

const gpsTrackStore = useGpsTrackStore();
const { tracks: gpsTracks } = storeToRefs(gpsTrackStore);
const { albumToBeUpdate } = storeToRefs(albumStore);

const visible = computed({
  get: () => !!dialogStates.value?.updateAlbum,
  set: (val) => dialogStore.setDialogState('updateAlbum', val),
});

/**
 * Point the track store at the album being *edited*, which is not necessarily the one
 * being *viewed* — opened from the album list they are different albums entirely, and
 * without this the dialog would list and upload tracks against the wrong one. Cleared on
 * close so the map view falls back to `currentAlbum`.
 */
watch(
  () => albumToBeUpdate.value?.id,
  (editedAlbumId) => gpsTrackStore.setAlbumId(editedAlbumId ?? ''),
  {
    immediate: true,
  },
);

/**
 * Release the override when the dialog goes away.
 *
 * This has to be `onUnmounted`, not a watcher on `visible`. Both hosts render this dialog
 * behind `v-if="dialogStates.updateAlbum"`, so closing it **destroys the component** - a
 * watcher watching `visible` is torn down before it can observe the change to false and
 * never clears anything.
 *
 * Getting this wrong pinned the store to the last-edited album for the rest of the
 * session: opening Edit on one album and then viewing another showed, uploaded to, and
 * deleted from the first one.
 */
onUnmounted(() => {
  gpsTrackStore.setAlbumId('');
  // The nested dialog's own flag lives in the shared store, so leaving it set would
  // re-open the track manager unprompted the next time any album is edited.
  dialogStore.setDialogState('manageGpsTracks', false);
});

const gpsTrackSummary = computed(() => {
  if (!albumToBeUpdate.value?.id) return 'Save the album first';
  const count = gpsTracks.value.length;
  if (count === 0) return 'No tracks yet';
  return count === 1 ? '1 track' : `${count} tracks`;
});
const { data: albumTags } = storeToRefs(albumTagsStore);

const selectedYear = ref(String(new Date().getFullYear()));
const albumId = ref('');
const albumName = ref('');
const albumDesc = ref('');
const unlistedAlbum = ref(false);
const featuredAlbum = ref<boolean | undefined>(undefined);
const selectedAlbumTags = ref<string[]>([]);
const selectedPlace = ref<Place | null>(null);
const placeSuggestions = ref<Place[]>([]);
const isSearching = ref(false);

const storedTagsStringArray = computed(() =>
  albumTags.value ? albumTags.value.map((tag) => tag.tag) : [],
);
const locationLatitude = computed(() => selectedPlace.value?.location?.latitude || 0);
const locationLongitude = computed(() => selectedPlace.value?.location?.longitude || 0);

// Validation rules
const rules = computed(() => ({
  selectedYear: { required },
  albumId: {
    required: helpers.withMessage('This field is required.', required),
    minLength: helpers.withMessage('It must be at least 2 characters long', minLength(2)),
    maxLength: helpers.withMessage('It cannot exceed 30 characters', maxLength(30)),
    validName: helpers.withMessage(
      'Only lowercase alphanumeric, underscore and dash are allowed',
      (value: string) => /^[a-z0-9-_]*$/.test(value),
    ),
  },
  albumName: {
    required: helpers.withMessage('This field is required.', required),
    minLength: helpers.withMessage('It must be at least 2 characters long', minLength(2)),
    maxLength: helpers.withMessage('It cannot exceed 50 characters', maxLength(50)),
  },
  albumDesc: {
    maxLength: helpers.withMessage('It cannot exceed 200 characters', maxLength(200)),
  },
}));

const v$ = useVuelidate(rules, { selectedYear, albumId, albumName, albumDesc });

const setSelectedTags = (tags: string[]) => {
  selectedAlbumTags.value = tags;
};

const searchPlace = async (event: { query: string }) => {
  if (event.query) {
    isSearching.value = true;
    const { data } = await LocationService.searchPlaces(event.query);
    placeSuggestions.value = data ?? [];
    isSearching.value = false;
  } else {
    placeSuggestions.value = [];
  }
};

const { isPending: isCreatingAlbum, mutate: createAlbum } = useMutation({
  mutationFn: async () => {
    // Remove duplicate tags
    if (!isEmpty(selectedAlbumTags.value)) {
      const tagSet = new Set(selectedAlbumTags.value);
      selectedAlbumTags.value = Array.from(tagSet);
    } else {
      selectedAlbumTags.value = [];
    }

    // Create tag
    if (!isEmpty(selectedAlbumTags.value)) {
      const findNewTags = selectedAlbumTags.value.filter(
        (tag) => !storedTagsStringArray.value.includes(tag),
      );
      if (findNewTags.length > 0) {
        await AlbumTagService.createAlbumTags(findNewTags.map((tag) => ({ tag })));
      }
    }

    const albumToBeUpdated: Album = {
      year: selectedYear.value,
      id: albumToBeUpdate.value.id || albumId.value,
      albumCover: albumToBeUpdate.value.albumCover || '',
      albumName: albumName.value,
      description: albumDesc.value,
      isUnlisted: unlistedAlbum.value,
      isFeatured: featuredAlbum.value ?? undefined,
      place: selectedPlace.value,
      tags: selectedAlbumTags.value,
    };

    let result;
    if (albumToBeUpdate.value.id) {
      result = await AlbumService.updateAlbum(albumToBeUpdated);
    } else {
      result = await AlbumService.createAlbum(albumToBeUpdated);
    }

    return { result, album: albumToBeUpdated };
  },
  onSuccess: async ({ result, album }) => {
    if (result.code === 200) {
      toast.add({
        severity: 'success',
        summary: 'Success',
        detail: `Album "${album.albumName}" ${albumToBeUpdate.value.id ? 'updated' : 'created'}.`,
        life: 3000,
      });

      // Reset form and close dialog
      setTimeout(async () => {
        resetAlbum();
        if (router.currentRoute.value.params.year === album.year) {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['count-albums-by-year'] }),
            queryClient.invalidateQueries({
              queryKey: ['fetchAlbumsByYears', album.year],
            }),
          ]);
        } else {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['count-albums-by-year'] }),
            router.push({
              name: 'albumsByYear',
              params: { year: album.year },
            }),
          ]);
        }
      }, 2000);
    } else {
      toast.add({
        severity: 'error',
        summary: 'Error',
        detail: result.message || 'Failed to save album',
        life: 3000,
      });
    }
  },
  onError: (error: Error) => {
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: error.message || 'Internal server error',
      life: 3000,
    });
  },
});

const validateAndSubmit = async () => {
  const isFormCorrect = await v$.value.$validate();
  if (isFormCorrect) {
    createAlbum();
  }
};

const resetAlbum = () => {
  selectedPlace.value = null;
  setAlbumToBeUpdated(initialAlbum);
  dialogStore.setDialogState('updateAlbum', false);
};

const yearOptions = getYearOptions();

watch(
  () => dialogStore.dialogStates?.updateAlbum,
  (visible) => {
    if (visible) {
      selectedYear.value = albumStore.albumToBeUpdate?.year || String(new Date().getFullYear());
      albumId.value = albumStore.albumToBeUpdate?.id || '';
      albumName.value = albumStore.albumToBeUpdate?.albumName || '';
      albumDesc.value = albumStore.albumToBeUpdate?.description || '';
      unlistedAlbum.value = albumStore.albumToBeUpdate?.isUnlisted ?? true;
      featuredAlbum.value = albumStore.albumToBeUpdate?.isFeatured ?? undefined;
      selectedAlbumTags.value = albumStore.albumToBeUpdate?.tags || [];
      selectedPlace.value = albumStore.albumToBeUpdate?.place || null;
    }
  },
  { immediate: true },
);

// Watch for album changes while it's already visible
watch(
  () => albumStore.albumToBeUpdate,
  (newAlbum) => {
    if (dialogStore.dialogStates?.updateAlbum) {
      selectedYear.value = newAlbum.year || String(new Date().getFullYear());
      albumId.value = newAlbum.id;
      albumName.value = newAlbum.albumName;
      albumDesc.value = newAlbum.description || '';
      unlistedAlbum.value = newAlbum.isUnlisted;
      featuredAlbum.value = newAlbum.isFeatured || undefined;
      selectedAlbumTags.value = newAlbum.tags || [];
      selectedPlace.value = newAlbum.place || null;
    }
  },
  { deep: true },
);

// If it's unlisted album, it cannot be featured album
watch(unlistedAlbum, (newValue) => {
  if (newValue) {
    featuredAlbum.value = false;
  }
});
</script>
