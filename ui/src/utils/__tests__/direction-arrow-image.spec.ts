import { createDirectionArrowImage } from '@/utils/direction-arrow-image';
import { describe, expect, it } from 'vitest';

describe('createDirectionArrowImage', () => {
  const { width, height, data } = createDirectionArrowImage();
  const pixel = (x: number, y: number) =>
    Array.from(data.slice((y * width + x) * 4, (y * width + x) * 4 + 4));

  it('supplies four bytes per pixel, as Mapbox requires', () => {
    expect(data).toHaveLength(width * height * 4);
  });

  it('is transparent outside the badge and opaque inside it', () => {
    expect(pixel(0, 0)[3]).toBe(0);
    expect(pixel(width / 2, height / 2)[3]).toBe(255);
  });

  /** Mapbox aligns +x with the direction of travel, so a left-pointing icon would lie. */
  it('points right: the head is on the right half only', () => {
    const headRow = 13;
    // Inside the border on both sides, so only the arrow head can be dark here.
    expect(pixel(21, headRow)[0]).toBeLessThan(100);
    expect(pixel(width - 1 - 21, headRow)[0]).toBe(255);
  });
});
