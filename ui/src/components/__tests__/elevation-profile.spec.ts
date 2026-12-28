import ElevationProfile, { type ElevationTrack } from '@/components/ElevationProfile.vue';
import { mount } from '@vue/test-utils';
import { Select } from 'primevue';
import PrimeVue from 'primevue/config';
import { describe, expect, it } from 'vitest';

const track = (trackId: string, maxElevation: number): ElevationTrack => ({
  trackId,
  label: `Label ${trackId}`,
  colour: '#0072B2',
  profile: {
    segments: [
      [
        { distanceKm: 0, elevation: 451 },
        { distanceKm: 6.7, elevation: maxElevation },
      ],
    ],
    totalKm: 6.7,
    minElevation: 451,
    maxElevation,
  },
});

const mountProfile = (tracks: ElevationTrack[]) =>
  mount(ElevationProfile, { props: { tracks }, global: { plugins: [PrimeVue] } });

const highest = (wrapper: ReturnType<typeof mountProfile>) =>
  wrapper.find('[data-test-id="elevation-max"]').text();

/** Formatted as the component does, so the spec passes whatever the machine's locale is. */
const HIGHEST = `${(1292).toLocaleString()} m`;

describe('ElevationProfile', () => {
  it('labels the elevation range and the start, middle and end distance', () => {
    const wrapper = mountProfile([track('a', 1292)]);

    expect(highest(wrapper)).toBe(HIGHEST);
    expect(wrapper.find('[data-test-id="elevation-min"]').text()).toBe('451 m');
    expect(
      wrapper.findAll('[data-test-id="elevation-distances"] span').map((span) => span.text()),
    ).toEqual(['0.0 km', '3.4 km', '6.7 km']);
  });

  it('describes the chart to screen readers', () => {
    const wrapper = mountProfile([track('a', 1292)]);

    expect(wrapper.find('[role="img"]').attributes('aria-label')).toBe(
      `Elevation profile of Label a: 6.7 km, lowest 451 m, highest ${HIGHEST}`,
    );
  });

  it('offers a track selector only when there is a choice', () => {
    expect(
      mountProfile([track('a', 500)])
        .findComponent(Select)
        .exists(),
    ).toBe(false);
    expect(
      mountProfile([track('a', 500), track('b', 600)])
        .findComponent(Select)
        .exists(),
    ).toBe(true);
  });

  it('names the track in text when there is no selector to do it', () => {
    const label = '[data-test-id="elevation-track-label"]';

    expect(
      mountProfile([track('a', 500)])
        .find(label)
        .text(),
    ).toBe('Label a');
    expect(
      mountProfile([track('a', 500), track('b', 600)])
        .find(label)
        .exists(),
    ).toBe(false);
  });

  it('shows the track colour as a swatch and keeps the line readable on any colour', () => {
    const wrapper = mountProfile([track('a', 500)]);

    expect(wrapper.find('[data-test-id="elevation-swatch"]').attributes('style')).toContain(
      'rgb(0, 114, 178)',
    );
    expect(wrapper.find('[data-test-id="elevation-line"]').attributes('stroke')).toBe(
      'currentColor',
    );
  });

  it('switches track, falls back while the choice is hidden, then restores it', async () => {
    const [first, second] = [track('a', 500), track('b', 600)];
    const wrapper = mountProfile([first, second]);
    expect(highest(wrapper)).toBe('500 m');

    wrapper.findComponent(Select).vm.$emit('update:modelValue', 'b');
    await wrapper.vm.$nextTick();
    expect(highest(wrapper)).toBe('600 m');

    await wrapper.setProps({ tracks: [first] });
    expect(highest(wrapper)).toBe('500 m');

    await wrapper.setProps({ tracks: [first, second] });
    expect(highest(wrapper)).toBe('600 m');
  });
});
