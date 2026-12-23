import { describe, expect, it } from 'vitest';
import {
  extent,
  formatDate,
  formatNumber,
  linearScale,
  logDomain,
  logScale,
  logTicks,
  niceNum,
  niceTicks,
  padDomain,
} from '../scale.js';

describe('extent', () => {
  it('ignores gaps and non-numbers', () => {
    expect(extent([3, null, 9, NaN, -2])).toEqual([-2, 9]);
  });

  it('returns a usable domain for empty input', () => {
    expect(extent([])).toEqual([0, 1]);
  });
});

describe('niceNum', () => {
  it('rounds to 1, 2, 5 or 10 times a power of ten', () => {
    expect(niceNum(93, true)).toBe(100);
    expect(niceNum(12, true)).toBe(10);
    expect(niceNum(3.1, true)).toBe(5);
    expect(niceNum(2.4, true)).toBe(2);
    expect(niceNum(0.4, true)).toBe(0.5);
  });
});

describe('niceTicks', () => {
  it('produces round ticks that cover the data', () => {
    const { ticks, min, max, step } = niceTicks(0, 88400, 6);
    expect(min).toBe(0);
    expect(max).toBeGreaterThanOrEqual(88400);
    expect(step).toBeGreaterThan(0);
    expect(ticks[0]).toBe(0);
    expect(ticks[ticks.length - 1]).toBe(max);
    ticks.forEach((t) => expect(Number.isInteger(t / step)).toBe(true));
  });

  it('expands a single value into a readable range', () => {
    const { min, max, ticks } = niceTicks(42, 42);
    expect(min).toBeLessThan(42);
    expect(max).toBeGreaterThan(42);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
  });

  it('swaps a reversed domain', () => {
    const { min, max } = niceTicks(10, -10);
    expect(min).toBeLessThan(max);
  });

  it('does not leak floating point dust', () => {
    const { ticks } = niceTicks(0, 0.5, 5);
    ticks.forEach((t) => expect(String(t)).not.toMatch(/00000000004|999999999/));
  });
});

describe('padDomain', () => {
  it('includes zero when asked', () => {
    expect(padDomain([12, 40], { includeZero: true })).toEqual([0, 40]);
  });

  it('pads both ends by a fraction of the span', () => {
    const [lo, hi] = padDomain([0, 100], { padding: 0.1 });
    expect(lo).toBeCloseTo(-10);
    expect(hi).toBeCloseTo(110);
  });
});

describe('linearScale', () => {
  it('maps the domain onto the range, inverted as in SVG', () => {
    const y = linearScale({ domain: [0, 100], range: [300, 20] });
    expect(y(0)).toBe(300);
    expect(y(100)).toBe(20);
    expect(y(50)).toBe(160);
  });
});

describe('logScale', () => {
  it('maps decades evenly', () => {
    const y = logScale({ domain: [1, 1000], range: [300, 0] });
    expect(y(1)).toBeCloseTo(300);
    expect(y(10)).toBeCloseTo(200);
    expect(y(1000)).toBeCloseTo(0);
  });

  it('never returns NaN for zero or negative input', () => {
    const y = logScale({ domain: [1, 100], range: [100, 0] });
    expect(Number.isFinite(y(0))).toBe(true);
    expect(Number.isFinite(y(-5))).toBe(true);
  });
});

describe('logTicks', () => {
  it('returns decades inside the domain', () => {
    expect(logTicks(1, 1000)).toEqual([1, 10, 100, 1000]);
  });

  it('adds 2x and 5x labels when the range is under four decades', () => {
    expect(logTicks(39, 468)).toEqual([50, 100, 200]);
    expect(logTicks(2, 8)).toEqual([2, 5]);
  });
});

describe('logDomain', () => {
  it('snaps to whole decades', () => {
    expect(logDomain(39, 468)).toEqual([10, 1000]);
    expect(logDomain(1, 100)).toEqual([1, 100]);
  });

  it('never returns a zero bound', () => {
    const [lo] = logDomain(0, 5);
    expect(lo).toBeGreaterThan(0);
  });
});

describe('formatNumber', () => {
  it('compacts thousands, millions and billions', () => {
    expect(formatNumber(88400)).toBe('88.4k');
    expect(formatNumber(2400000)).toBe('2.4M');
    expect(formatNumber(3200000000)).toBe('3.2B');
  });

  it('leaves small numbers readable', () => {
    expect(formatNumber(950)).toBe('950');
    expect(formatNumber(-1200)).toBe('-1,200');
  });

  it('adds decimals for a fractional step', () => {
    expect(formatNumber(0.3, 0.1)).toBe('0.3');
  });

  it('renders nothing for a gap', () => {
    expect(formatNumber(null)).toBe('');
    expect(formatNumber(NaN)).toBe('');
  });
});

describe('formatDate', () => {
  it('formats a UTC date', () => {
    expect(formatDate(Date.UTC(2026, 0, 5))).toBe('Jan 5');
    expect(formatDate(Date.UTC(2026, 0, 5), { long: true })).toBe('Jan 5, 2026');
  });

  it('renders nothing for a gap', () => {
    expect(formatDate(null)).toBe('');
  });
});
