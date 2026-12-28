/** Raw RGBA pixels, in the shape Mapbox's `addImage` accepts. */
export interface RawImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Pixel density the image is drawn at; pass the same value to `addImage`. */
export const DIRECTION_ARROW_PIXEL_RATIO = 2;

const SIZE = 36;
const CENTRE = SIZE / 2;
const BADGE_RADIUS = 16;
const BORDER_WIDTH = 3;
const STROKE_WIDTH = 3.5;

const DARK = [31, 41, 55] as const;
const WHITE = [255, 255, 255] as const;

type Stroke = readonly [startX: number, startY: number, endX: number, endY: number];

/** A right-pointing arrow: the shaft, then the two sides of the head. */
const ARROW: readonly Stroke[] = [
  [10, 18, 26, 18],
  [19.5, 11.5, 26, 18],
  [19.5, 24.5, 26, 18],
];

const distanceToStroke = (x: number, y: number, [startX, startY, endX, endY]: Stroke): number => {
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const along = ((x - startX) * deltaX + (y - startY) * deltaY) / (deltaX ** 2 + deltaY ** 2);
  const clamped = Math.max(0, Math.min(1, along));
  return Math.hypot(x - (startX + clamped * deltaX), y - (startY + clamped * deltaY));
};

/** How much of a pixel a shape covers, given its distance outside the shape's edge. */
const coverage = (distanceOutside: number): number =>
  Math.max(0, Math.min(1, 0.5 - distanceOutside));

/**
 * The direction badge: a white disc with a dark border and an arrow pointing **right**.
 *
 * Right matters. With `symbol-placement: 'line'` Mapbox rotates an icon so that its
 * x axis follows the line's coordinate order, which is the order the track was recorded.
 *
 * Drawn as pixels rather than loaded from a file because `loadImage` is asynchronous, and
 * the arrow layer can be added, toggled off and re-added before it would resolve.
 */
export const createDirectionArrowImage = (): RawImage => {
  const data = new Uint8Array(SIZE * SIZE * 4);

  for (let row = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      const x = column + 0.5;
      const y = row + 0.5;
      const fromCentre = Math.hypot(x - CENTRE, y - CENTRE);
      const toArrow = Math.min(...ARROW.map((stroke) => distanceToStroke(x, y, stroke)));

      const inBadge = coverage(fromCentre - BADGE_RADIUS);
      const inBorder = 1 - coverage(fromCentre - (BADGE_RADIUS - BORDER_WIDTH));
      const inArrow = coverage(toArrow - STROKE_WIDTH / 2);
      const darkness = Math.max(inBorder, inArrow);

      const offset = (row * SIZE + column) * 4;
      for (const channel of [0, 1, 2] as const) {
        data[offset + channel] = Math.round(
          WHITE[channel] + (DARK[channel] - WHITE[channel]) * darkness,
        );
      }
      data[offset + 3] = Math.round(inBadge * 255);
    }
  }

  return { width: SIZE, height: SIZE, data };
};
