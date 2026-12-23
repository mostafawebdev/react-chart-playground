import { describe, expect, it } from 'vitest';
import {
  bandScale,
  barRects,
  computeLayout,
  labelIndices,
  linePath,
  areaPath,
  scatterPoints,
  splitRuns,
  stackRects,
  niceDomainFor,
} from '../chart.js';
import { stackSeries } from '../series.js';

describe('computeLayout', () => {
  it('subtracts the margins from both sides', () => {
    const l = computeLayout({ width: 960, height: 520, margin: { top: 64, right: 28, bottom: 56, left: 72 } });
    expect(l).toEqual({ left: 72, top: 64, width: 860, height: 400, right: 932, bottom: 464 });
  });

  it('never collapses to a negative width', () => {
    const l = computeLayout({ width: 50, height: 50, margin: { top: 60, right: 10, bottom: 60, left: 10 } });
    expect(l.width).toBeGreaterThan(0);
    expect(l.height).toBeGreaterThan(0);
  });
});

describe('bandScale', () => {
  it('gives every category a slot inside the range', () => {
    const band = bandScale({ count: 12, range: [0, 600] });
    expect(band.center(0)).toBeGreaterThan(0);
    expect(band.center(11)).toBeLessThan(600);
    expect(band.bandwidth).toBeLessThan(band.step);
  });

  it('does not divide by zero for an empty series', () => {
    const band = bandScale({ count: 0, range: [0, 100] });
    expect(Number.isFinite(band.bandwidth)).toBe(true);
  });
});

describe('linePath', () => {
  it('moves on the first point and lines after it', () => {
    expect(linePath([{ x: 0, y: 10 }, { x: 5, y: 20 }])).toBe('M0,10L5,20');
  });

  it('starts a new subpath after a gap instead of bridging it', () => {
    const path = linePath([{ x: 0, y: 10 }, { x: 5, y: 20 }, { x: 10, y: NaN }, { x: 15, y: 5 }]);
    expect(path).toBe('M0,10L5,20M15,5');
  });

  it('returns an empty string when nothing is defined', () => {
    expect(linePath([{ x: 0, y: NaN }])).toBe('');
  });
});

describe('areaPath', () => {
  it('closes the shape down to the baseline', () => {
    const path = areaPath([{ x: 0, y: 10 }, { x: 10, y: 20 }], 100);
    expect(path).toBe('M0,100L0,10L10,20L10,100Z');
  });

  it('splits at gaps so the fill does not cross missing data', () => {
    const runs = splitRuns([{ x: 0, y: 1 }, null, { x: 2, y: 3 }]);
    expect(runs).toHaveLength(2);
  });
});

describe('barRects', () => {
  const centers = [100, 200];
  const scaleY = (v) => 300 - v;

  it('splits one band between the series', () => {
    const rects = barRects([10, 20], { centers, scaleY, groupCount: 2, groupIndex: 0, bandwidth: 40 });
    expect(rects[0].width).toBeLessThan(20);
    expect(rects[0].x).toBeLessThan(centers[0]);
    const second = barRects([10, 20], { centers, scaleY, groupCount: 2, groupIndex: 1, bandwidth: 40 });
    expect(second[0].x).toBeGreaterThan(rects[0].x);
  });

  it('measures height from the zero baseline, not from the previous bar', () => {
    const [rect] = barRects([50], { centers: [100], scaleY, groupCount: 1, groupIndex: 0, bandwidth: 40 });
    expect(rect.y).toBe(250);
    expect(rect.height).toBe(50);
  });

  it('draws negative bars downwards', () => {
    const [rect] = barRects([-40], { centers: [100], scaleY, groupCount: 1, groupIndex: 0, bandwidth: 40 });
    expect(rect.y).toBe(300);
    expect(rect.height).toBe(40);
  });

  it('skips missing values', () => {
    const rects = barRects([10, null], { centers, scaleY, groupCount: 1, groupIndex: 0, bandwidth: 40 });
    expect(rects[1]).toBeNull();
  });
});

describe('stackRects', () => {
  it('stacks segments from the floor up', () => {
    const { stacks } = stackSeries([
      { name: 'a', values: [10, 5] },
      { name: 'b', values: [20, null] },
    ]);
    const rects = stackRects(stacks[1].segments, { centers: [0, 100], scaleY: (v) => 300 - v, bandwidth: 40 });
    expect(rects[0].value).toBe(20);
    expect(rects[1].value).toBe(0);
  });
});

describe('scatterPoints', () => {
  it('places a dot per value and skips gaps', () => {
    const points = scatterPoints([1, null, 3], { centers: [10, 20, 30], scaleY: (v) => v * 2 });
    expect(points[0]).toEqual({ cx: 10, cy: 2, value: 1, index: 0 });
    expect(points[1]).toBeNull();
    expect(points[2].cx).toBe(30);
  });
});

describe('labelIndices', () => {
  it('keeps every label when they all fit', () => {
    expect(labelIndices(4, 10)).toEqual([0, 1, 2, 3]);
  });

  it('thins labels and keeps the last one', () => {
    const kept = labelIndices(40, 8);
    expect(kept[0]).toBe(0);
    expect(kept[kept.length - 1]).toBe(39);
    expect(kept.length).toBeLessThanOrEqual(9);
  });
});

describe('niceDomainFor', () => {
  it('includes zero for bars', () => {
    const [lo, hi] = niceDomainFor({ series: [{ name: 'a', values: [40, 90] }], chartType: 'bar', stacked: false });
    expect(lo).toBe(0);
    expect(hi).toBe(90);
  });

  it('honours a manual bound and keeps the other automatic', () => {
    const [lo, hi] = niceDomainFor({
      series: [{ name: 'a', values: [40, 90] }],
      chartType: 'line',
      stacked: false,
      yMin: 20,
      yMax: '',
    });
    expect(lo).toBe(20);
    expect(hi).toBe(90);
  });

  it('uses the stack total for a stacked chart', () => {
    const [lo, hi] = niceDomainFor({
      series: [
        { name: 'a', values: [10, 10] },
        { name: 'b', values: [15, 15] },
      ],
      chartType: 'bar',
      stacked: true,
    });
    expect(lo).toBe(0);
    expect(hi).toBe(25);
  });
});
