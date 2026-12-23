import { useMemo, useRef, useState } from 'react';
import {
  bandScale,
  barRects,
  computeLayout,
  labelIndices,
  linePath,
  areaPath,
  scatterPoints,
  stackRects,
} from '../lib/chart.js';
import { formatDate, formatNumber, linearScale, logDomain, logScale, logTicks, niceTicks } from '../lib/scale.js';
import { stackSeries } from '../lib/series.js';

const COLORS = ['#2f6df6', '#e8563f', '#12a37a', '#a45cf0', '#e0a21b', '#3aa6c9'];

export function colorFor(index) {
  return COLORS[index % COLORS.length];
}

export default function Chart({
  width = 960,
  height = 520,
  title,
  xType,
  categories,
  series,
  chartType,
  stacked = false,
  logY = false,
  yMin = '',
  yMax = '',
  showGrid = true,
  showLegend = true,
  showPoints = true,
  svgRef,
}) {
  const [hover, setHover] = useState(null);

  const margin = { top: title ? 78 : 32, right: 28, bottom: 56, left: 76 };
  const layout = computeLayout({ width, height, margin });
  const count = categories.length;

  const model = useMemo(() => {
    const numeric = series.flatMap((s) => s.values).filter((v) => typeof v === 'number');
    const stackData = stackSeries(series);
    const maxStack = Math.max(0, ...stackData.totals);
    let lo = yMin === '' ? (chartType === 'bar' || stacked ? Math.min(0, ...numeric) : Math.min(...numeric)) : Number(yMin);
    let hi = yMax === '' ? (stacked ? Math.max(maxStack, 0) : Math.max(...numeric)) : Number(yMax);
    if (!Number.isFinite(lo)) lo = 0;
    if (!Number.isFinite(hi)) hi = 1;
    if (lo === hi) hi = lo + (Math.abs(lo) || 1);

    // Round the axis to the nice tick bounds rather than the raw data bounds: a tick
    // outside the plot is a label drawn on top of the title.
    let ticksY;
    let domain;
    if (logY) {
      const snapped = logDomain(lo, hi);
      domain = [yMin === '' ? snapped[0] : lo, yMax === '' ? snapped[1] : hi];
      ticksY = logTicks(domain[0], domain[1]);
    } else {
      const auto = niceTicks(lo, hi, 6);
      domain = [yMin === '' ? auto.min : lo, yMax === '' ? auto.max : hi];
      ticksY = niceTicks(domain[0], domain[1], 6).ticks;
    }

    const scaleY = logY
      ? logScale({ domain, range: [layout.bottom, layout.top] })
      : linearScale({ domain, range: [layout.bottom, layout.top] });

    const band = bandScale({ count, range: [layout.left, layout.right] });
    const centers = Array.from({ length: count }, (_, i) => band.center(i));

    return { lo, hi, domain, scaleY, ticksY, band, centers, stackData };
  }, [series, categories.length, chartType, stacked, logY, yMin, yMax, layout.left, layout.right, layout.top, layout.bottom, count]);

  const labelIdx = labelIndices(count, Math.max(4, Math.floor(layout.width / 78)));

  const hoverIndex = hover;
  const guideX = hoverIndex !== null && hoverIndex < count ? model.centers[hoverIndex] : null;

  function handleMove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * width;
    if (x < layout.left || x > layout.right) {
      setHover(null);
      return;
    }
    const ratio = (x - layout.left) / layout.width;
    const idx = Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1))));
    setHover(idx);
  }

  const baseY = model.scaleY(Math.min(Math.max(model.domain[0], 0), model.domain[1]));

  return (
    <div className="chart-frame">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={title ? `Chart: ${title}` : 'Chart'}
        onMouseMove={handleMove}
        onMouseLeave={() => setHover(null)}
      >
        <rect x="0" y="0" width={width} height={height} fill="#ffffff" />
        {title ? (
          <text x={margin.left} y={30} className="chart-title">
            {title}
          </text>
        ) : null}

        {showLegend ? (
          <g transform={`translate(${margin.left}, ${margin.top - 14})`}>
            {series.map((s, i) => (
              <g key={s.name} transform={`translate(${i * 150}, 0)`}>
                <rect x="0" y="-9" width="11" height="11" rx="2" fill={colorFor(i)} />
                <text x="17" y="1" className="legend-label">
                  {s.name}
                </text>
              </g>
            ))}
          </g>
        ) : null}

        {showGrid
          ? model.ticksY.map((tick) => (
              <line
                key={`grid-${tick}`}
                x1={layout.left}
                x2={layout.right}
                y1={model.scaleY(tick)}
                y2={model.scaleY(tick)}
                className="grid-line"
              />
            ))
          : null}

        {model.ticksY.map((tick) => (
          <text
            key={`tick-${tick}`}
            x={layout.left - 12}
            y={model.scaleY(tick) + 4}
            textAnchor="end"
            className="axis-label"
          >
            {formatNumber(tick)}
          </text>
        ))}

        <line x1={layout.left} x2={layout.right} y1={layout.bottom} y2={layout.bottom} className="axis-line" />

        {labelIdx.map((i) => (
          <text
            key={`x-${i}`}
            x={model.centers[i]}
            y={layout.bottom + 22}
            textAnchor="middle"
            className="axis-label"
          >
            {xType === 'date' ? formatDate(categories[i]) : String(categories[i])}
          </text>
        ))}

        {chartType === 'bar'
          ? series.map((s, si) =>
              stacked
                ? null
                : barRects(s.values, {
                    centers: model.centers,
                    scaleY: model.scaleY,
                    groupCount: series.length,
                    groupIndex: si,
                    bandwidth: model.band.bandwidth,
                  }).map((rect, i) =>
                    rect ? (
                      <rect
                        key={`${s.name}-${i}`}
                        x={rect.x}
                        y={rect.y}
                        width={rect.width}
                        height={rect.height}
                        fill={colorFor(si)}
                        rx="2"
                      />
                    ) : null,
                  ),
            )
          : null}

        {chartType === 'bar' && stacked
          ? model.stackData.stacks.map((stack, si) =>
              stackRects(stack.segments, {
                centers: model.centers,
                scaleY: model.scaleY,
                bandwidth: model.band.bandwidth,
              }).map((rect, i) =>
                rect ? (
                  <rect
                    key={`${stack.name}-${i}`}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    fill={colorFor(si)}
                  />
                ) : null,
              ),
            )
          : null}

        {(chartType === 'line' || chartType === 'area') && !stacked
          ? series.map((s, si) => {
              const points = s.values.map((v, i) => ({
                x: model.centers[i],
                y: typeof v === 'number' ? model.scaleY(v) : NaN,
              }));
              return (
                <g key={s.name}>
                  {chartType === 'area' ? (
                    <path d={areaPath(points, baseY)} fill={colorFor(si)} fillOpacity="0.14" />
                  ) : null}
                  <path d={linePath(points)} fill="none" stroke={colorFor(si)} strokeWidth="2.2" />
                  {showPoints
                    ? points.map((p, i) =>
                        Number.isFinite(p.y) ? (
                          <circle key={`${s.name}-p-${i}`} cx={p.x} cy={p.y} r="2.6" fill={colorFor(si)} />
                        ) : null,
                      )
                    : null}
                </g>
              );
            })
          : null}

        {chartType === 'scatter'
          ? series.map((s, si) =>
              scatterPoints(s.values, { centers: model.centers, scaleY: model.scaleY }).map((p, i) =>
                p ? <circle key={`${s.name}-s-${i}`} cx={p.cx} cy={p.cy} r="4" fill={colorFor(si)} fillOpacity="0.85" /> : null,
              ),
            )
          : null}

        {guideX !== null ? (
          <line x1={guideX} x2={guideX} y1={layout.top} y2={layout.bottom} className="guide-line" />
        ) : null}

        {guideX !== null ? (
          <g transform={`translate(${Math.min(guideX + 12, layout.right - 170)}, ${layout.top + 8})`}>
            <rect width="158" height={26 + series.length * 20} rx="6" className="tip-box" />
            <text x="10" y="18" className="tip-title">
              {xType === 'date' ? formatDate(categories[hoverIndex], { long: true }) : String(categories[hoverIndex])}
            </text>
            {series.map((s, si) => (
              <text key={s.name} x="10" y={38 + si * 20} className="tip-row">
                {`${s.name}: ${typeof s.values[hoverIndex] === 'number' ? formatNumber(s.values[hoverIndex]) : 'no value'}`}
              </text>
            ))}
          </g>
        ) : null}
      </svg>
    </div>
  );
}
