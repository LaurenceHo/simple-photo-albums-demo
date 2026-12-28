import { delay, http, HttpResponse } from 'msw';

export const mockTrackManifest = [
  {
    trackId: '2026-04-12-day-1',
    colour: '#0072B2',
    size: 24576,
    lastModified: '2026-04-12T09:30:00.000Z',
  },
  {
    trackId: '2026-04-13-day-2',
    colour: '#D55E00',
    size: 31744,
    lastModified: '2026-04-13T10:15:00.000Z',
  },
];

export const mockTrackFeature = {
  type: 'Feature',
  properties: {
    name: 'Day 1',
    startTime: '2026-04-12T08:00:00Z',
    endTime: '2026-04-12T09:30:00Z',
    distanceKm: 6.4,
    pointCount: 9,
    simplified: false,
  },
  geometry: {
    type: 'LineString',
    coordinates: [
      [174.76, -36.85, 12],
      [174.768, -36.852, 40],
      [174.772, -36.858, 95],
      [174.768, -36.864, 150],
      [174.774, -36.869, 240],
      [174.784, -36.87, 310],
      [174.79, -36.876, 385],
      [174.786, -36.883, 420],
      [174.794, -36.886, 396],
    ],
  },
};

/** Day 2 walks day 1's path back, so the two tracks' direction arrows must disagree. */
export const mockReturnTrackFeature = {
  ...mockTrackFeature,
  properties: { ...mockTrackFeature.properties, name: 'Day 2 (back)' },
  geometry: {
    ...mockTrackFeature.geometry,
    coordinates: [...mockTrackFeature.geometry.coordinates].reverse(),
  },
};

/**
 * Albums deliberately left without any GPS track.
 *
 * Returning a manifest for every album made the "no tracks" states unreachable in the
 * MSW-backed dev server — including the map panel showing only the album's own location,
 * and the empty state for an album with nothing mappable at all. Most real albums have no
 * track, so this is also the more representative fixture.
 */
const ALBUMS_WITHOUT_TRACKS = new Set(['demo-album-4', 'demo-album2']);

export const getGpsTracks = http.get('*/albums/:albumId/gps-tracks', async ({ params }) => {
  await delay();

  return HttpResponse.json({
    code: 200,
    status: 'Success',
    message: 'ok',
    data: ALBUMS_WITHOUT_TRACKS.has(String(params['albumId'])) ? [] : mockTrackManifest,
  });
});

export const getGpsTrack = http.get('*/albums/:albumId/gps-tracks/:trackId', async ({ params }) => {
  await delay();

  return HttpResponse.json({
    code: 200,
    status: 'Success',
    message: 'ok',
    data: params['trackId'] === '2026-04-13-day-2' ? mockReturnTrackFeature : mockTrackFeature,
  });
});

export const uploadGpsTrack = http.post('*/albums/:albumId/gps-tracks', async () => {
  await delay();

  return HttpResponse.json({
    code: 200,
    status: 'Success',
    message: 'Track uploaded',
    data: mockTrackFeature,
  });
});

export const deleteGpsTrack = http.delete('*/albums/:albumId/gps-tracks/:trackId', async () => {
  await delay();

  return HttpResponse.json({
    code: 200,
    status: 'Success',
    message: 'Track deleted',
  });
});
