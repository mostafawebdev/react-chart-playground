// Turning profiled columns into something a chart can draw: x categories, one
// value array per series, and the stacking maths kept out of the components.

export function buildSeries(columns, xName, yNames) {
  const x = columns.find((c) => c.name === xName);
  const ys = yNames
    .map((name) => columns.find((c) => c.name === name))
    .filter(Boolean);
  if (!x || ys.length === 0) return { categories: [], labels: [], series: [] };
  const categories = x.values.map((v) => (x.type === 'date' ? v : String(v ?? '')));
  return {
    xType: x.type,
    categories,
    labels: categories.map((v) => (x.type === 'date' ? v : String(v ?? ''))),
    series: ys.map((col) => ({
      name: col.name,
      values: col.values.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)),
    })),
  };
}

// Stacked bars need each segment's floor as well as its height, and the tallest
// column is what the y axis has to cover. Missing values count as zero here: a gap
// in a stack should not punch a hole in the column.
export function stackSeries(series) {
  const length = series.reduce((max, s) => Math.max(max, s.values.length), 0);
  const stacks = series.map((s) => ({ name: s.name, segments: new Array(length).fill(null) }));
  const totals = new Array(length).fill(0);
  for (let i = 0; i < length; i += 1) {
    let floor = 0;
    series.forEach((s, si) => {
      const value = s.values[i];
      const height = typeof value === 'number' ? value : 0;
      stacks[si].segments[i] = { y0: floor, y1: floor + height };
      floor += height;
    });
    totals[i] = floor;
  }
  return { stacks, totals };
}

export function seriesExtent(series, { stacked = false } = {}) {
  if (stacked) {
    const { totals } = stackSeries(series);
    const mins = series.flatMap((s) => s.values.filter((v) => typeof v === 'number' && v < 0));
    return [Math.min(0, ...mins), Math.max(0, ...totals)];
  }
  const all = series.flatMap((s) => s.values).filter((v) => typeof v === 'number');
  if (all.length === 0) return [0, 1];
  return [Math.min(...all), Math.max(...all)];
}

export function summarize(values) {
  const numbers = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (numbers.length === 0) return null;
  const sum = numbers.reduce((a, b) => a + b, 0);
  return {
    count: numbers.length,
    sum,
    mean: sum / numbers.length,
    min: Math.min(...numbers),
    max: Math.max(...numbers),
    last: numbers[numbers.length - 1],
  };
}

export function downsample(points, limit) {
  if (!limit || points.length <= limit) return points;
  const stride = points.length / limit;
  const out = [];
  for (let i = 0; i < limit; i += 1) {
    out.push(points[Math.min(points.length - 1, Math.round(i * stride))]);
  }
  const last = points[points.length - 1];
  if (out[out.length - 1] !== last) out[out.length - 1] = last;
  return out;
}
