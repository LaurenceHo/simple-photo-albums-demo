<template>
  <Accordion
    v-model:value="openPanel"
    :data-test-id="dataTestId"
    class="border-surface-200 dark:border-surface-800 dark:bg-surface-800/50 overflow-hidden rounded-md border"
  >
    <AccordionPanel :value="PANEL_ID" class="border-none!">
      <!-- Header and content paint their own background, which would cover the panel's
           dark tint. -->
      <AccordionHeader class="dark:bg-transparent">
        <slot name="header" />
      </AccordionHeader>
      <!-- The content root is a grid whose column otherwise grows to fit its content, so a
           wide child such as the carousel would stretch past the panel, not scroll in it. -->
      <AccordionContent
        :pt="{ content: 'dark:bg-transparent' }"
        class="grid-cols-[minmax(0,1fr)] dark:bg-transparent"
      >
        <slot />
      </AccordionContent>
    </AccordionPanel>
  </Accordion>
</template>

<script lang="ts" setup>
import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primevue';
import { computed } from 'vue';

/**
 * Accordion rather than Panel: its whole header is the toggle, where Panel only offers a
 * small icon button at the end of the row.
 *
 * An accordion tracks which panel is open by value; this one only ever has the one.
 */
const PANEL_ID = 'panel';

defineProps<{
  dataTestId?: string;
}>();

const collapsed = defineModel<boolean>('collapsed', { default: false });

/** Translates between the accordion's "open panel" value and our `collapsed` flag. */
const openPanel = computed({
  get: () => (collapsed.value ? null : PANEL_ID),
  set: (value) => {
    collapsed.value = value !== PANEL_ID;
  },
});
</script>
