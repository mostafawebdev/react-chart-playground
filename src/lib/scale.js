// Scales, tick generation and number formatting. All pure, all testable.

export function extent(values) {
  const numbers = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (numbers.length === 0) return [0, 1];
  return [Math.min(...numbers), Math.max(...numbers)];
}

// Round a raw step to 1, 2, 5 or 10 times a power of ten so tick labels read like
// 0 / 50 / 100 rather than 0 / 47.3 / 94.6.
export function niceNum(range, round) {
  if (range === 0 || !Number.isFinite(range)) return 0;
  const exponent = Math.floor(Math.log10(Math.abs(range)));
  const fraction = Math.abs(range) / 10 ** exponent;
  let niceFraction;
  if (round) {
    if (fraction < 1.5) niceFraction = 1;
    else if (fraction < 3) niceFraction = 2;
    else if (fraction < 7) niceFraction = 5;
    else niceFraction = 10;
  } else if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return Math.sign(range) * niceFraction * 10 ** exponent;
}

export function niceTicks(min, max, count = 5) {
  let lo = Number.isFinite(min) ? min : 0;
  let hi = Number.isFinite(max) ? max : 1;
  if (lo === hi) {
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.1;
    lo -= pad;
    hi += pad;
  }
  if (hi < lo) [lo, hi] = [hi, lo];
  const target = Math.max(2, Math.floor(count));
  const range = niceNum(hi - lo, false);
  const step = niceNum(range / (target - 1), true) || 1;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = niceMin; v <= niceMax + step * 0.5; v += step) {
    // Kill floating point dust: 0.30000000000000004 must print as 0.3.
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toFixed(10)));
  }
  return { min: niceMin, max: niceMax, step, ticks };
}

export function padDomain(domain, { includeZero = false, padding = 0 } = {}) {
  let [lo, hi] = domain;
  if (includeZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (padding > 0 && hi !== lo) {
    const pad = (hi - lo) * padding;
    lo -= pad;
    hi += pad;
    if (includeZero) lo = Math.min(lo, 0);
  }
  if (lo === hi) {
    const bump = lo === 0 ? 1 : Math.abs(lo) * 0.1;
    return [lo - bump, hi + bump];
  }
  return [lo, hi];
}

export function linearScale({ domain, range }) {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  return (value) => r0 + ((value - d0) / span) * (r1 - r0);
}

export function logScale({ domain, range }) {
  const [d0, d1] = domain.map((v) => Math.max(v, 1e-9));
  const [r0, r1] = range;
  const span = Math.log10(d1) - Math.log10(d0) || 1;
  return (value) => {
    const safe = Math.max(value, 1e-9);
    return r0 + ((Math.log10(safe) - Math.log10(d0)) / span) * (r1 - r0);
  };
}

// A log axis should span whole decades, otherwise the top of the data sits on the
// top edge of the plot and there is nothing round to label.
export function logDomain(min, max) {
  const lo = Math.max(min, 1e-9);
  const hi = Math.max(max, lo * 1.0001);
  return [10 ** Math.floor(Math.log10(lo)), 10 ** Math.ceil(Math.log10(hi))];
}

export function logTicks(min, max) {
  const lo = Math.max(min, 1e-9);
  const hi = Math.max(max, lo * 1.0001);
  const start = Math.floor(Math.log10(lo));
  const end = Math.ceil(Math.log10(hi));
  const decades = [];
  for (let e = start; e <= end; e += 1) decades.push(10 ** e);
  // Four or more decades: one label each is already dense enough.
  if (decades.length >= 4) return decades;
  const ticks = [];
  for (let e = start; e <= end; e += 1) {
    for (const multiple of [1, 2, 5]) {
      const v = multiple * 10 ** e;
      if (v >= lo * 0.999 && v <= hi * 1.001) ticks.push(v);
    }
  }
  return ticks.length >= 2 ? ticks : [lo, hi];
}

export function formatNumber(value, step) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${trimZero(value / 1e9)}B`;
  if (abs >= 1e6) return `${trimZero(value / 1e6)}M`;
  if (abs >= 1e4) return `${trimZero(value / 1e3)}k`;
  const decimals = step && step < 1 ? Math.min(4, Math.ceil(-Math.log10(step))) : 0;
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function trimZero(n) {
  return String(Number(n.toFixed(1)));
}

export function formatDate(stamp, { long = false } = {}) {
  if (typeof stamp !== 'number' || !Number.isFinite(stamp)) return '';
  const d = new Date(stamp);
  const month = d.toLocaleString('en-US', { month: long ? 'short' : 'short', timeZone: 'UTC' });
  const day = d.getUTCDate();
  const year = d.getUTCFullYear();
  return long ? `${month} ${day}, ${year}` : `${month} ${day}`;
}
