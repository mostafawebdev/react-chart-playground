import { describe, expect, it } from 'vitest';
import { buildSeries, downsample, seriesExtent, stackSeries, summarize } from '../series.js';
import { parseCsv, profileColumns } from '../csv.js';

function columnsFor(csv) {
  const { headers, rows } = parseCsv(csv);
  return profileColumns(headers, rows);
}

describe('buildSeries', () => {
  it('pairs the x column with each chosen series', () => {
    const columns = columnsFor('month,a,b\n2026-01,10,20\n2026-02,15,25');
    const built = buildSeries(columns, 'month', ['a', 'b']);
    expect(built.xType).toBe('date');
    expect(built.series.map((s) => s.name)).toEqual(['a', 'b']);
    expect(built.series[0].values).toEqual([10, 15]);
    expect(built.categories[0]).toBe(Date.UTC(2026, 0, 1));
  });

  it('keeps gaps as null rather than zero', () => {
    const columns = columnsFor('k,v\nx,1\ny,\nz,3');
    const built = buildSeries(columns, 'k', ['v']);
    expect(built.series[0].values).toEqual([1, null, 3]);
  });

  it('returns nothing when the x column is unknown', () => {
    const columns = columnsFor('k,v\nx,1');
    expect(buildSeries(columns, 'nope', ['v']).series).toEqual([]);
  });
});

describe('stackSeries', () => {
  it('records the floor and the top of every segment', () => {
    const { stacks, totals } = stackSeries([
      { name: 'a', values: [10, 4] },
      { name: 'b', values: [5, 6] },
    ]);
    expect(stacks[0].segments[0]).toEqual({ y0: 0, y1: 10 });
    expect(stacks[1].segments[0]).toEqual({ y0: 10, y1: 15 });
    expect(totals).toEqual([15, 10]);
  });

  it('treats a gap as zero so the stack stays solid', () => {
    const { totals } = stackSeries([
      { name: 'a', values: [10] },
      { name: 'b', values: [null] },
    ]);
    expect(totals).toEqual([10]);
  });
});

describe('seriesExtent', () => {
  it('covers every series', () => {
    expect(seriesExtent([{ name: 'a', values: [1, 9] }, { name: 'b', values: [-3, 2] }])).toEqual([-3, 9]);
  });

  it('uses the stacked totals when stacking', () => {
    const [, hi] = seriesExtent(
      [
        { name: 'a', values: [10] },
        { name: 'b', values: [20] },
      ],
      { stacked: true },
    );
    expect(hi).toBe(30);
  });
});

describe('summarize', () => {
  it('ignores gaps', () => {
    expect(summarize([2, null, 4])).toEqual({ count: 2, sum: 6, mean: 3, min: 2, max: 4, last: 4 });
  });

  it('returns null for a series with no numbers', () => {
    expect(summarize([null, null])).toBeNull();
  });
});

describe('downsample', () => {
  it('leaves a short series alone', () => {
    const points = [1, 2, 3];
    expect(downsample(points, 10)).toBe(points);
  });

  it('keeps the first and last point when thinning', () => {
    const points = Array.from({ length: 100 }, (_, i) => i);
    const kept = downsample(points, 10);
    expect(kept).toHaveLength(10);
    expect(kept[0]).toBe(0);
    expect(kept[kept.length - 1]).toBe(99);
  });
});
