import { getVisiblePart } from './embed-visible-width';

const entry = (left, width, isIntersecting = true) => ({
  isIntersecting,
  intersectionRect: { left, width }
});

describe('getVisiblePart', () => {
  it('returns null when the whole width is on screen', () => {
    expect(getVisiblePart(entry(0, 1230), 1230)).toBe(null);
    expect(getVisiblePart(entry(0, 1228), 1230)).toBe(null);
  });

  it('returns the part on screen when the page cuts the iframe', () => {
    expect(getVisiblePart(entry(0, 447.4), 1230)).toEqual({
      left: 0,
      width: 447
    });
    expect(getVisiblePart(entry(73.75, 487), 944)).toEqual({
      left: 74,
      width: 487
    });
  });

  it('returns null when the iframe is off screen', () => {
    expect(getVisiblePart(entry(0, 0, false), 1230)).toBe(null);
    expect(getVisiblePart(null, 1230)).toBe(null);
  });
});
