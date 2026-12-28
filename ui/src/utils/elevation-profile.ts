import type { Position, TrackFeature } from '@/schema/gps-track';

/** One plotted point: how far along the track it is, and how high. */
export interface ElevationPoint {
  distanceKm: number;
  elevation: number;
}

export interface ElevationProfile {
  /**
   * Stretches to draw as separate lines. A new one starts at each track segment, and after
   * a long run of points without elevation, so missing data is a gap and not a made-up slope.
   */
  segments: ElevationPoint[][];
  totalKm: number;
  minElevation: number;
  maxElevation: number;
}

const EARTH_RADIUS_KM = 6371;

/**
 * Smallest height range the chart is scaled to, in metres.
 *
 * Without a floor, a flat walk would have its metre or two of GPS noise stretched over the
 * full height of the chart and look like a mountain (and a perfectly level one would divide
 * by zero).
 */
const MIN_ELEVATION_SPAN = 20;

/**
 * Longest stretch without elevation that is still joined by a line, as a share of the track.
 *
 * A share rather than a number of points, because simplifying a track leaves its points
 * unevenly spaced: one missing point can cover a few metres or a kilometre.
 */
const MAX_BRIDGED_SHARE = 0.05;

/** Great-circle distance between two GeoJSON positions, in kilometres. */
const distanceBetween = (from: Position, to: Position): number => {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLatitude = toRadians(to[1] - from[1]);
  const deltaLongitude = toRadians(to[0] - from[0]);

  const a =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(toRadians(from[1])) * Math.cos(toRadians(to[1])) * Math.sin(deltaLongitude / 2) ** 2;

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/** Drop the points without elevation, splitting where they leave a gap over `maxBridgedKm`. */
const splitAtMissingElevation = (
  line: Array<{ distanceKm: number; elevation: number | undefined }>,
  maxBridgedKm: number,
): ElevationPoint[][] => {
  let segment: ElevationPoint[] = [];
  const segments = [segment];
  let isAfterMissing = false;

  for (const { distanceKm, elevation } of line) {
    if (elevation === undefined) {
      isAfterMissing = true;
      continue;
    }

    const last = segment[segment.length - 1];
    if (isAfterMissing && last && distanceKm - last.distanceKm > maxBridgedKm) {
      segment = [];
      segments.push(segment);
    }
    segment.push({ distanceKm, elevation });
    isAfterMissing = false;
  }

  return segments;
};

/**
 * Turn a track into distance/elevation points.
 *
 * Gaps between segments add no distance, matching how the server measures a track. The
 * result is then scaled to the server's `distanceKm`: that figure was measured before the
 * track was simplified, so summing the remaining points comes out slightly short and the
 * chart would disagree with the legend.
 *
 * @returns `null` when there is nothing to plot, e.g. a GPX recorded without `<ele>`.
 */
export const buildElevationProfile = (feature: TrackFeature): ElevationProfile | null => {
  const geometry = feature?.geometry;
  if (!geometry) return null;

  const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;

  // A point without elevation still counts towards distance; it just is not plotted.
  let measuredKm = 0;
  const measuredLines = lines.map((line) =>
    line.map((position, index) => {
      const previous = line[index - 1];
      if (previous) measuredKm += distanceBetween(previous, position);
      return { distanceKm: measuredKm, elevation: position[2] };
    }),
  );
  if (measuredKm === 0) return null;

  const maxBridgedKm = measuredKm * MAX_BRIDGED_SHARE;
  // A lone point cannot be drawn as a line.
  const segments = measuredLines
    .flatMap((line) => splitAtMissingElevation(line, maxBridgedKm))
    .filter((segment) => segment.length > 1);
  if (segments.length === 0) return null;

  let minElevation = Infinity;
  let maxElevation = -Infinity;
  for (const { elevation } of segments.flat()) {
    minElevation = Math.min(minElevation, elevation);
    maxElevation = Math.max(maxElevation, elevation);
  }

  const totalKm = feature.properties.distanceKm || measuredKm;
  const scale = totalKm / measuredKm;

  return {
    segments: segments.map((segment) =>
      segment.map((point) => ({ ...point, distanceKm: point.distanceKm * scale })),
    ),
    totalKm,
    minElevation,
    maxElevation,
  };
};

/**
 * SVG path data for a profile, filling a `width` x `height` box.
 *
 * SVG's y axis points down, so the highest elevation maps to 0.
 */
export const elevationPath = (
  { segments, totalKm, minElevation, maxElevation }: ElevationProfile,
  width: number,
  height: number,
): string => {
  const span = Math.max(maxElevation - minElevation, MIN_ELEVATION_SPAN);
  // Centred, so a flat track runs through the middle instead of along an edge.
  const top = (minElevation + maxElevation + span) / 2;

  return segments
    .flatMap((segment) =>
      segment.map(({ distanceKm, elevation }, index) => {
        const x = (distanceKm / totalKm) * width;
        const y = ((top - elevation) / span) * height;
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }),
    )
    .join('');
};
