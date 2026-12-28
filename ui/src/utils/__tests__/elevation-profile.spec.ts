import type { Position, TrackFeature } from '@/schema/gps-track';
import { buildElevationProfile, elevationPath } from '@/utils/elevation-profile';
import { describe, expect, it } from 'vitest';

const properties = { distanceKm: 10, pointCount: 0, simplified: false };

const line = (coordinates: Position[], distanceKm = 10): TrackFeature => ({
  type: 'Feature',
  properties: { ...properties, distanceKm },
  geometry: { type: 'LineString', coordinates },
});

describe('buildElevationProfile', () => {
  it('measures distance along the track, scaled to the distance the server reported', () => {
    const profile = buildElevationProfile(
      line([
        [174, -36, 100],
        [174, -36.01, 300],
        [174, -36.02, 200],
      ]),
    );

    expect(profile).toMatchObject({ totalKm: 10, minElevation: 100, maxElevation: 300 });
    const distances = profile?.segments[0]?.map((point) => point.distanceKm);
    expect(distances?.[0]).toBe(0);
    expect(distances?.[1]).toBeCloseTo(5);
    expect(distances?.[2]).toBeCloseTo(10);
  });

  it('uses the measured distance when the server reported none', () => {
    const profile = buildElevationProfile(
      line(
        [
          [174, -36, 0],
          [174, -37, 50],
        ],
        0,
      ),
    );

    // One degree of latitude.
    expect(profile?.totalKm).toBeCloseTo(111.19, 1);
  });

  /** A straight track of 101 evenly spaced points, with no elevation where `isMissing`. */
  const evenTrack = (isMissing: (index: number) => boolean) =>
    line(
      Array.from({ length: 101 }, (_, index): Position => {
        const latitude = -36 - index / 1000;
        return isMissing(index) ? [174, latitude] : [174, latitude, index];
      }),
    );

  it('joins across a short stretch without elevation, still counting its distance', () => {
    const profile = buildElevationProfile(evenTrack((index) => index === 50));

    expect(profile?.segments).toHaveLength(1);
    expect(profile?.segments[0]).toHaveLength(100);
    expect(profile?.segments[0]?.[99]?.distanceKm).toBeCloseTo(10);
  });

  it('leaves a gap where a long stretch has no elevation, instead of drawing a slope', () => {
    const profile = buildElevationProfile(evenTrack((index) => index > 10 && index < 90));

    expect(profile?.segments).toHaveLength(2);
    expect(profile?.segments[0]?.[10]?.distanceKm).toBeCloseTo(1);
    expect(profile?.segments[1]?.[0]?.distanceKm).toBeCloseTo(9);
  });

  it('keeps segments apart and adds no distance for the gap between them', () => {
    const profile = buildElevationProfile({
      type: 'Feature',
      properties,
      geometry: {
        type: 'MultiLineString',
        coordinates: [
          [
            [174, -36, 10],
            [174, -36.01, 20],
          ],
          [
            [174, -37, 30],
            [174, -37.01, 40],
          ],
        ],
      },
    });

    expect(profile?.segments).toHaveLength(2);
    expect(profile?.segments[0]?.[1]?.distanceKm).toBeCloseTo(5);
    expect(profile?.segments[1]?.[0]?.distanceKm).toBeCloseTo(5);
  });

  it.each([
    [
      'no elevation',
      [
        [174, -36],
        [174, -36.01],
      ],
    ],
    [
      'a single elevation',
      [
        [174, -36, 5],
        [174, -36.01],
      ],
    ],
    [
      'no movement',
      [
        [174, -36, 5],
        [174, -36, 9],
      ],
    ],
  ] as Array<[string, Position[]]>)('returns null for a track with %s', (_, coordinates) => {
    expect(buildElevationProfile(line(coordinates))).toBeNull();
  });
});

describe('elevationPath', () => {
  const profile = (elevations: number[]) => ({
    segments: [elevations.map((elevation, distanceKm) => ({ distanceKm, elevation }))],
    totalKm: elevations.length - 1,
    minElevation: Math.min(...elevations),
    maxElevation: Math.max(...elevations),
  });

  it('fills the box, with the highest point at the top', () => {
    expect(elevationPath(profile([100, 300, 200]), 200, 60)).toBe('M0.0,60.0L100.0,0.0L200.0,30.0');
  });

  it('draws a level track through the middle', () => {
    expect(elevationPath(profile([50, 50]), 200, 60)).toBe('M0.0,30.0L200.0,30.0');
  });

  it('does not exaggerate a metre or two of GPS noise', () => {
    expect(elevationPath(profile([50, 52]), 200, 60)).toBe('M0.0,33.0L200.0,27.0');
  });

  it('starts a new line for each segment', () => {
    const [segment] = profile([0, 100]).segments;
    const path = elevationPath(
      { ...profile([0, 100]), segments: [segment ?? [], segment ?? []] },
      200,
      60,
    );
    expect(path.match(/M/g)).toHaveLength(2);
  });
});
