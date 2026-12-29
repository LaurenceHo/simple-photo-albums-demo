<template>
  <Dialog
    v-model:visible="dialogStates.showTravelRecords"
    :breakpoints="{ '960px': '75vw', '641px': '90vw' }"
    :closable="false"
    :close-on-escape="!isDetailOpen"
    modal
  >
    <template #header>
      <div class="flex items-center">
        <Button
          data-test-id="create-travel-record-button"
          severity="secondary"
          text
          @click="dialogStore.setDialogState('createTravelRecords', true)"
        >
          <IconPlus :size="24" />
        </Button>
        <span class="ml-2 text-lg font-semibold">Travel Records</span>
      </div>
    </template>
    <div class="max-h-[50vh] overflow-y-auto">
      <DataTable
        ref="dataTableRef"
        :rows="10"
        :rowsPerPageOptions="[10, 20, 50]"
        :sortOrder="-1"
        :value="travelRecords"
        paginator
        sortField="travelDate"
        tableStyle="min-width: 20rem"
      >
        <template #empty> No travel records found.</template>

        <Column :sortable="true" field="travelDate" header="Date">
          <template #body="{ data }">
            {{ data.travelDate ? formatTravelDate(data.travelDate) : '--' }}
          </template>
        </Column>
        <Column :sortable="true" field="departure" header="Departure">
          <template #body="{ data }">
            {{ data.departure?.displayName ?? '--' }}
          </template>
        </Column>
        <Column :sortable="true" field="destination" header="Destination">
          <template #body="{ data }">
            {{ data.destination?.displayName ?? '--' }}
          </template>
        </Column>
        <Column :sortable="true" field="transportType" header="Transport Type">
          <template #body="{ data }">
            {{ data.transportType ? data.transportType : 'flight' }}
          </template>
        </Column>
        <Column header="">
          <template #body="{ data }">
            <Button
              :aria-describedby="
                isDetailOpen && hoveredRecord?.id === data.id ? DETAIL_ID : undefined
              "
              :aria-label="detailLabel(data)"
              data-test-id="travel-record-details-button"
              rounded
              severity="secondary"
              text
              @blur="onDetailLeave"
              @click="(e: MouseEvent) => showDetail(e.currentTarget as HTMLElement, data)"
              @focus="(e: FocusEvent) => onDetailHover(e, data)"
              @mouseenter="(e: MouseEvent) => onDetailHover(e, data)"
              @mouseleave="onDetailLeave"
            >
              <template #icon>
                <IconInfoCircle :size="20" />
              </template>
            </Button>
          </template>
        </Column>
        <Column field="manage" header="">
          <template #body="{ data }">
            <Button
              :data-test-id="`delete-record-button-${data.id}`"
              severity="secondary"
              text
              @click="confirmDelete(data)"
            >
              <IconTrash :size="24" />
            </Button>
          </template>
        </Column>
      </DataTable>
      <Popover
        :id="DETAIL_ID"
        ref="detailPopover"
        :aria-modal="undefined"
        role="tooltip"
        @hide="isDetailOpen = false"
        @show="isDetailOpen = true"
      >
        <div v-if="hoveredRecord" class="flex min-w-48 flex-col gap-2 p-1">
          <div v-if="hoveredRecord.departure?.formattedAddress" class="flex justify-between gap-4">
            <span class="text-gray-500">From</span>
            <span class="font-semibold">{{ hoveredRecord.departure.formattedAddress }}</span>
          </div>
          <div
            v-if="hoveredRecord.destination?.formattedAddress"
            class="flex justify-between gap-4"
          >
            <span class="text-gray-500">To</span>
            <span class="font-semibold">{{ hoveredRecord.destination.formattedAddress }}</span>
          </div>
          <div v-if="hoveredRecord.flightNumber" class="flex justify-between gap-4">
            <span class="text-gray-500">Flight</span>
            <span class="font-semibold">{{ hoveredRecord.flightNumber }}</span>
          </div>
          <div v-if="hoveredRecord.airline" class="flex justify-between gap-4">
            <span class="text-gray-500">Airline</span>
            <span class="font-semibold">{{ hoveredRecord.airline }}</span>
          </div>
          <div v-if="hoveredRecord.aircraftType" class="flex justify-between gap-4">
            <span class="text-gray-500">Aircraft</span>
            <span class="font-semibold">{{ hoveredRecord.aircraftType }}</span>
          </div>
          <div v-if="hoveredRecord.distance" class="flex justify-between gap-4">
            <span class="text-gray-500">Distance</span>
            <span class="font-semibold">{{ hoveredRecord.distance.toLocaleString() }} km</span>
          </div>
          <div v-if="hoveredRecord.durationMinutes" class="flex justify-between gap-4">
            <span class="text-gray-500">Duration</span>
            <span class="font-semibold">{{ formatDuration(hoveredRecord.durationMinutes) }}</span>
          </div>
        </div>
      </Popover>
    </div>
    <template #footer>
      <Button label="Close" text @click="dialogStore.setDialogState('showTravelRecords', false)" />
    </template>
  </Dialog>
  <ConfirmDialog>
    <template #message="slotProps">
      <div class="flex items-center">
        <IconAlertCircle :size="40" class="shrink-0 pr-2 text-red-400" />
        <span class="text-lg font-semibold" data-test-id="confirm-delete-album-dialog-title">
          {{ slotProps.message.message }}
          {{ selectedRecord?.travelDate ? formatTravelDate(selectedRecord.travelDate) : '--' }}
          fly from "{{ selectedRecord?.departure?.displayName }}" to "{{
            selectedRecord?.destination?.displayName
          }}"?
        </span>
      </div>
    </template>
  </ConfirmDialog>
</template>

<script lang="ts" setup>
import type { TravelRecord } from '@/schema/travel-record';
import { TravelRecordService } from '@/services/travel-record-service';
import { useDialogStore, useTravelRecordsStore } from '@/stores';
import { formatTravelDate } from '@/utils/helper';
import { IconAlertCircle, IconInfoCircle, IconPlus, IconTrash } from '@tabler/icons-vue';
import { useMutation } from '@tanstack/vue-query';
import { storeToRefs } from 'pinia';
import {
  Button,
  Column,
  ConfirmDialog,
  DataTable,
  Dialog,
  Popover,
  useConfirm,
  useToast,
} from 'primevue';
import { nextTick, onBeforeUnmount, ref } from 'vue';

const confirm = useConfirm();
const toast = useToast();
const dialogStore = useDialogStore();
const { dialogStates } = storeToRefs(dialogStore);

const travelRecordsStore = useTravelRecordsStore();
const { travelRecords } = storeToRefs(travelRecordsStore);
const selectedRecord = ref<TravelRecord | null>(null);
const selectedRecordId = ref<string | undefined>('');
const hoveredRecord = ref<TravelRecord | null>(null);
const detailPopover = ref();
/**
 * The dialog and the popover both listen for Escape on `document`. While the popover is
 * open the dialog ignores the key, so Escape closes only the details.
 */
const isDetailOpen = ref(false);
/** Ties the details to the button they describe. Only one popover exists at a time. */
const DETAIL_ID = 'travel-record-details';
let hoverTimeout: ReturnType<typeof setTimeout> | null = null;

const clearHoverTimeout = () => {
  if (hoverTimeout) clearTimeout(hoverTimeout);
  hoverTimeout = null;
};

/** Each row needs its own name, or a screen reader lists identical buttons. */
const detailLabel = (record: TravelRecord): string =>
  `Details for ${record.departure?.displayName ?? 'unknown departure'} to ${record.destination?.displayName ?? 'unknown destination'}`;

/** Opens the details next to `target`, moving them there if another row had them open. */
const showDetail = async (target: HTMLElement, record: TravelRecord) => {
  clearHoverTimeout();
  hoveredRecord.value = record;
  detailPopover.value?.show({ currentTarget: target, target });
  await nextTick();
  // PrimeVue positions a popover only as it opens, so one that is already open has to be
  // told to move. It may also have been closed again while we waited.
  if (isDetailOpen.value) detailPopover.value?.alignOverlay();
};

const onDetailHover = (event: MouseEvent | FocusEvent, record: TravelRecord) => {
  clearHoverTimeout();
  const target = event.currentTarget as HTMLElement;
  hoverTimeout = setTimeout(() => showDetail(target, record), 200);
};

const onDetailLeave = () => {
  clearHoverTimeout();
  detailPopover.value?.hide();
};

onBeforeUnmount(clearHoverTimeout);

const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
};

const confirmDelete = (record: TravelRecord) => {
  selectedRecord.value = record;
  selectedRecordId.value = record.id;

  confirm.require({
    message: 'Do you want to delete record on ',
    header: 'Confirmation',
    rejectProps: {
      label: 'Cancel',
      text: true,
    },
    acceptProps: {
      label: 'Confirm',
    },
    accept: () => {
      deleteRecord();
    },
    reject: () => {
      reset();
    },
  });
};

const { mutate: deleteRecord, reset } = useMutation({
  mutationFn: async () => {
    if (!selectedRecordId.value) throw new Error('No record selected');
    return await TravelRecordService.deleteTravelRecord(selectedRecordId.value);
  },
  onSuccess: async () => {
    toast.add({
      severity: 'success',
      summary: 'Success',
      detail: `Record "${selectedRecord.value?.id}" deleted.`,
      life: 3000,
    });
    await travelRecordsStore.refetchTravelRecords();
    selectedRecord.value = null;
  },
  onError: () => {
    toast.add({
      severity: 'error',
      summary: 'Error',
      detail: 'Error while deleting record. Please try again later.',
      life: 3000,
    });
  },
});
</script>
