// Geometry only: where every line, bar and label goes. The component draws what
// these functions return, so the maths can be tested without a browser.

export function computeLayout({ width, height, margin }) {
  const left = margin.left;
  const top = margin.top;
  const right = Math.max(width - margin.right, left + 1);
  const bottom = Math.max(height - margin.bottom, top + 1);
  return { left, top, width: right - left, height: bottom - top, right, bottom };
}

export function bandScale({ count, range, paddingInner = 0.25, paddingOuter = 0.1 }) {
  const [r0, r1] = range;
  const span = r1 - r0;
  const n = Math.max(count, 1);
  const step = span / (n - paddingInner + paddingOuter * 2 || 1);
  const bandwidth = step * (1 - paddingInner);
  const start = r0 + step * paddingOuter;
  return {
    step,
    bandwidth,
    position: (i) => start + i * step,
    center: (i) => start + i * step + bandwidth / 2,
  };
}

// A null value breaks the line: drawing through it would invent a trend that is
// not in the data. Each run of defined points becomes its own subpath.
export function linePath(points) {
  let path = '';
  let drawing = false;
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      drawing = false;
      continue;
    }
    path += `${drawing ? 'L' : 'M'}${round(p.x)},${round(p.y)}`;
    drawing = true;
  }
  return path;
}

export function areaPath(points, baseY) {
  const runs = splitRuns(points);
  let path = '';
  for (const run of runs) {
    if (run.length === 0) continue;
    const first = run[0];
    const last = run[run.length - 1];
    path += `M${round(first.x)},${round(baseY)}`;
    for (const p of run) path += `L${round(p.x)},${round(p.y)}`;
    path += `L${round(last.x)},${round(baseY)}Z`;
  }
  return path;
}

export function splitRuns(points) {
  const runs = [];
  let run = [];
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      if (run.length) runs.push(run);
      run = [];
      continue;
    }
    run.push(p);
  }
  if (run.length) runs.push(run);
  return runs;
}

// Grouped bars share one band: each series gets an equal slice of it, and a small
// gap keeps neighbouring bars from reading as one block.
export function barRects(values, { centers, scaleY, groupCount, groupIndex, bandwidth, gap = 0.15 }) {
  const slot = bandwidth / Math.max(groupCount, 1);
  const width = Math.max(slot - slot * gap, 1);
  const offset = slot * groupIndex + (slot - width) / 2;
  return values.map((value, i) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    const x = centers[i] - bandwidth / 2 + offset;
    const y0 = scaleY(0);
    const y1 = scaleY(value);
    return {
      x,
      y: Math.min(y0, y1),
      width,
      height: Math.abs(y1 - y0),
      baseline: y0,
      value,
      index: i,
    };
  });
}

export function stackRects(segments, { centers, scaleY, bandwidth, gap = 0.15 }) {
  const width = Math.max(bandwidth * (1 - gap), 1);
  return segments.map((seg, i) => {
    if (!seg) return null;
    const y0 = scaleY(seg.y0);
    const y1 = scaleY(seg.y1);
    return {
      x: centers[i] - width / 2,
      y: Math.min(y0, y1),
      width,
      height: Math.abs(y1 - y0),
      value: seg.y1 - seg.y0,
      index: i,
    };
  });
}

export function scatterPoints(values, { centers, scaleY }) {
  return values.map((value, i) =>
    typeof value === 'number' && Number.isFinite(value)
      ? { cx: centers[i], cy: scaleY(value), value, index: i }
      : null,
  );
}

// Thin x labels so they never overlap: show every nth one, but always the first and
// the last, which is what a reader uses to orient.
export function labelIndices(count, maxLabels) {
  if (count <= maxLabels) return Array.from({ length: count }, (_, i) => i);
  const step = Math.ceil(count / maxLabels);
  const kept = [];
  for (let i = 0; i < count; i += step) kept.push(i);
  const last = count - 1;
  if (kept[kept.length - 1] !== last) {
    if (last - kept[kept.length - 1] < step / 2) kept[kept.length - 1] = last;
    else kept.push(last);
  }
  return kept;
}

export function round(n) {
  return Math.round(n * 100) / 100;
}

export function niceDomainFor({ series, chartType, stacked, yMin, yMax }) {
  const values = series.flatMap((s) => s.values);
  const numeric = values.filter((v) => typeof v === 'number');
  let lo = yMin === '' || yMin === null || yMin === undefined ? null : Number(yMin);
  let hi = yMax === '' || yMax === null || yMax === undefined ? null : Number(yMax);
  const includeZero = chartType === 'bar' || stacked;
  if (lo === null || hi === null) {
    const extent = stacked
      ? [Math.min(0, ...numeric), Math.max(0, sumStacks(series))]
      : [Math.min(...(numeric.length ? numeric : [0])), Math.max(...(numeric.length ? numeric : [1]))];
    const padded = includeZero
      ? [Math.min(extent[0], 0), Math.max(extent[1], 0)]
      : [extent[0], extent[1]];
    if (lo === null) lo = padded[0];
    if (hi === null) hi = padded[1];
  }
  if (lo === hi) hi = lo + (Math.abs(lo) || 1);
  return [lo, hi];
}

function sumStacks(series) {
  const length = series.reduce((max, s) => Math.max(max, s.values.length), 0);
  let max = 0;
  for (let i = 0; i < length; i += 1) {
    const total = series.reduce((acc, s) => acc + (typeof s.values[i] === 'number' ? s.values[i] : 0), 0);
    if (total > max) max = total;
  }
  return max;
}
