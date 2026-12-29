<template>
  <Card
    v-if="selected"
    :pt="{ body: { class: 'p-3' } }"
    class="border-surface-200 dark:border-surface-800 border shadow-md"
    data-test-id="elevation-profile"
  >
    <template #content>
      <!-- The swatch carries the track's colour, matching the legend. The line itself is drawn
         in the text colour, because some track colours are too faint against the panel. -->
      <div class="mb-2 flex items-center gap-2">
        <span
          :style="{ backgroundColor: selected.colour }"
          aria-hidden="true"
          class="h-3 w-3 shrink-0 rounded-full"
          data-test-id="elevation-swatch"
        ></span>
        <Select
          v-if="tracks.length > 1"
          v-model="selectedTrackId"
          :options="tracks"
          aria-label="Track shown in the elevation profile"
          class="min-w-0 grow"
          data-test-id="elevation-track-select"
          option-label="label"
          option-value="trackId"
          size="small"
        />
        <!-- aria-hidden: the chart's own label already names the track. -->
        <span
          v-else
          aria-hidden="true"
          class="text-surface-900 dark:text-surface-300 min-w-0 truncate text-sm"
          data-test-id="elevation-track-label"
        >
          {{ selected.label }}
        </span>
      </div>

      <!-- The labels are HTML beside the plot, not SVG text: the plot stretches to fit its
         box, which would stretch the letters with it. -->
      <div :aria-label="summary" role="img">
        <div class="text-surface-600 dark:text-surface-300 flex gap-2 text-xs">
          <svg
            :viewBox="`0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`"
            class="border-surface-200 dark:border-surface-700 h-16 min-w-0 grow overflow-visible border-b"
            preserveAspectRatio="none"
          >
            <path
              :d="path"
              data-test-id="elevation-line"
              fill="none"
              stroke="currentColor"
              stroke-linejoin="round"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <div class="flex shrink-0 flex-col justify-between text-right">
            <span data-test-id="elevation-max">{{ metres(selected.profile.maxElevation) }}</span>
            <span data-test-id="elevation-min">{{ metres(selected.profile.minElevation) }}</span>
          </div>
        </div>
        <div
          class="text-surface-600 dark:text-surface-300 mt-1 flex justify-between text-xs"
          data-test-id="elevation-distances"
        >
          <span>0.0 km</span>
          <span>{{ kilometres(selected.profile.totalKm / 2) }}</span>
          <span>{{ kilometres(selected.profile.totalKm) }}</span>
        </div>
      </div>
    </template>
  </Card>
</template>

<script lang="ts">
import type { ElevationProfile } from '@/utils/elevation-profile';

/** A track the panel can show. */
export interface ElevationTrack {
  trackId: string;
  label: string;
  colour: string;
  profile: ElevationProfile;
}
</script>

<script lang="ts" setup>
import { elevationPath } from '@/utils/elevation-profile';
import { Card, Select } from 'primevue';
import { computed, ref } from 'vue';

const props = defineProps<{ tracks: ElevationTrack[] }>();

/** Drawing units only; the SVG is stretched to whatever width the panel has. */
const PLOT_WIDTH = 200;
const PLOT_HEIGHT = 64;

const chosenTrackId = ref<string>();

/**
 * The chosen track, or the first one when nothing is chosen or the choice has since been
 * hidden. The choice itself is kept, so showing that track again brings it back.
 */
const selected = computed(
  () => props.tracks.find(({ trackId }) => trackId === chosenTrackId.value) ?? props.tracks[0],
);

const selectedTrackId = computed({
  get: () => selected.value?.trackId,
  set: (trackId) => {
    chosenTrackId.value = trackId;
  },
});

const path = computed(() =>
  selected.value ? elevationPath(selected.value.profile, PLOT_WIDTH, PLOT_HEIGHT) : '',
);

const metres = (value: number) => `${Math.round(value).toLocaleString()} m`;
const kilometres = (value: number) => `${value.toFixed(1)} km`;

const summary = computed(() => {
  if (!selected.value) return '';
  const { label, profile } = selected.value;
  return (
    `Elevation profile of ${label}: ${kilometres(profile.totalKm)}, ` +
    `lowest ${metres(profile.minElevation)}, highest ${metres(profile.maxElevation)}`
  );
});
</script>
