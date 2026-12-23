import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from './components/Chart.jsx';
import { parseCsv, profileColumns } from './lib/csv.js';
import { buildSeries, summarize } from './lib/series.js';
import { formatNumber } from './lib/scale.js';
import { download, serializeSvg, slugifyFilename, svgToPngBlob } from './lib/export.js';
import { SAMPLES } from './lib/samples.js';

const CHART_TYPES = [
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'bar', label: 'Bar' },
  { id: 'scatter', label: 'Scatter' },
];

export default function App() {
  const [sampleName, setSampleName] = useState('Monthly revenue');
  const [text, setText] = useState(SAMPLES['Monthly revenue'].csv);
  const [xName, setXName] = useState(SAMPLES['Monthly revenue'].x);
  const [yNames, setYNames] = useState(SAMPLES['Monthly revenue'].y);
  const [chartType, setChartType] = useState(SAMPLES['Monthly revenue'].type);
  const [title, setTitle] = useState(SAMPLES['Monthly revenue'].title);
  const [stacked, setStacked] = useState(false);
  const [logY, setLogY] = useState(false);
  const [yMin, setYMin] = useState('');
  const [yMax, setYMax] = useState('');
  const [showGrid, setShowGrid] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [showPoints, setShowPoints] = useState(true);
  const [status, setStatus] = useState('');
  const svgRef = useRef(null);
  const fileRef = useRef(null);

  const parsed = useMemo(() => parseCsv(text), [text]);
  const columns = useMemo(() => profileColumns(parsed.headers, parsed.rows), [parsed]);
  const numericColumns = columns.filter((c) => c.type === 'number');

  // When the data changes, keep the current picks if they still exist, otherwise
  // fall back to the first text/date column and every numeric column (up to four).
  useEffect(() => {
    if (columns.length === 0) return;
    const names = columns.map((c) => c.name);
    if (!names.includes(xName)) {
      const preferred = columns.find((c) => c.type !== 'number') || columns[0];
      setXName(preferred.name);
    }
    const keptY = yNames.filter((n) => names.includes(n) && numericColumns.some((c) => c.name === n));
    if (keptY.length === 0) setYNames(numericColumns.slice(0, 4).map((c) => c.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed.headers.join('|'), parsed.rows.length]);

  const built = useMemo(() => buildSeries(columns, xName, yNames), [columns, xName, yNames]);
  const usable = built.series.length > 0 && built.categories.length > 0;

  function loadSample(name) {
    const sample = SAMPLES[name];
    setSampleName(name);
    setText(sample.csv);
    setXName(sample.x);
    setYNames(sample.y);
    setChartType(sample.type);
    setTitle(sample.title);
    setStacked(false);
    setLogY(false);
    setYMin('');
    setYMax('');
    setStatus(`Loaded the invented "${name}" dataset.`);
  }

  async function onFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    setText(content);
    setSampleName('');
    setTitle(file.name.replace(/\.csv$/i, ''));
    setStatus(`Read ${file.name} (${(file.size / 1024).toFixed(1)} kB). It stays in this tab; nothing is uploaded.`);
  }

  function toggleSeries(name) {
    setYNames((current) =>
      current.includes(name) ? current.filter((n) => n !== name) : [...current, name].slice(0, 6),
    );
  }

  function exportSvg() {
    if (!svgRef.current) return;
    download(`${slugifyFilename(title, 'chart')}.svg`, serializeSvg(svgRef.current), 'image/svg+xml');
    setStatus('SVG downloaded.');
  }

  async function exportPng() {
    if (!svgRef.current) return;
    try {
      const blob = await svgToPngBlob(svgRef.current, { scale: 2 });
      download(`${slugifyFilename(title, 'chart')}@2x.png`, blob, 'image/png');
      setStatus('PNG downloaded at 2x.');
    } catch (error) {
      setStatus(`PNG export failed: ${error.message}`);
    }
  }

  const stats = built.series.map((s) => ({ name: s.name, summary: summarize(s.values) }));

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Chart Playground</h1>
          <p className="lede">
            Paste a CSV, choose the columns, tune the axes, and export the chart as SVG or a 2x PNG.
            Everything happens in this tab.
          </p>
        </div>
        <div className="samples">
          <span className="samples-label">Invented data</span>
          {Object.keys(SAMPLES).map((name) => (
            <button
              key={name}
              type="button"
              className={name === sampleName ? 'chip is-active' : 'chip'}
              onClick={() => loadSample(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </header>

      <p className="notice">
        Demo only: the sample datasets are invented, nothing is uploaded or saved, and the page keeps
        everything in your browser.
      </p>

      <div className="layout">
        <section className="panel data-panel">
          <div className="panel-head">
            <h2>Data</h2>
            <div className="panel-actions">
              <button type="button" className="ghost" onClick={() => fileRef.current?.click()}>
                Open CSV
              </button>
              <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" onChange={onFile} hidden />
            </div>
          </div>
          <textarea
            aria-label="CSV data"
            value={text}
            spellCheck={false}
            onChange={(event) => {
              setText(event.target.value);
              setSampleName('');
            }}
          />
          <p className="hint">
            {parsed.rows.length} rows, {parsed.headers.length} columns, delimiter{' '}
            {parsed.delimiter === '\t' ? 'tab' : `"${parsed.delimiter}"`}
          </p>
        </section>

        <section className="panel controls">
          <h2>Chart</h2>
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="field">
            <span>X axis</span>
            <select value={xName} onChange={(event) => setXName(event.target.value)}>
              {columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>
          </label>
          <div className="field">
            <span>Series</span>
            <div className="series-list">
              {numericColumns.length === 0 ? (
                <em>No numeric columns found.</em>
              ) : (
                numericColumns.map((c) => (
                  <label key={c.name} className={yNames.includes(c.name) ? 'series is-on' : 'series'}>
                    <input
                      type="checkbox"
                      checked={yNames.includes(c.name)}
                      onChange={() => toggleSeries(c.name)}
                    />
                    {c.name}
                  </label>
                ))
              )}
            </div>
          </div>
          <div className="field">
            <span>Type</span>
            <div className="segmented">
              {CHART_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={chartType === t.id ? 'is-active' : ''}
                  onClick={() => setChartType(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <label className="field">
              <span>Y min</span>
              <input
                value={yMin}
                inputMode="decimal"
                placeholder="auto"
                onChange={(event) => setYMin(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Y max</span>
              <input
                value={yMax}
                inputMode="decimal"
                placeholder="auto"
                onChange={(event) => setYMax(event.target.value)}
              />
            </label>
          </div>
          <div className="toggles">
            <label>
              <input
                type="checkbox"
                checked={stacked}
                disabled={chartType !== 'bar' && chartType !== 'area'}
                onChange={(event) => setStacked(event.target.checked)}
              />
              Stack
            </label>
            <label>
              <input type="checkbox" checked={logY} onChange={(event) => setLogY(event.target.checked)} />
              Log Y
            </label>
            <label>
              <input type="checkbox" checked={showGrid} onChange={(event) => setShowGrid(event.target.checked)} />
              Grid
            </label>
            <label>
              <input
                type="checkbox"
                checked={showLegend}
                onChange={(event) => setShowLegend(event.target.checked)}
              />
              Legend
            </label>
            <label>
              <input
                type="checkbox"
                checked={showPoints}
                onChange={(event) => setShowPoints(event.target.checked)}
              />
              Points
            </label>
          </div>
        </section>
      </div>

      <section className="panel chart-panel">
        {usable ? (
          <Chart
            svgRef={svgRef}
            title={title}
            xType={built.xType}
            categories={built.categories}
            series={built.series}
            chartType={chartType}
            stacked={stacked && (chartType === 'bar' || chartType === 'area')}
            logY={logY}
            yMin={yMin}
            yMax={yMax}
            showGrid={showGrid}
            showLegend={showLegend}
            showPoints={showPoints}
          />
        ) : (
          <p className="empty">Pick an X column and at least one numeric series to draw a chart.</p>
        )}
        <div className="export-row">
          <button type="button" onClick={exportSvg} disabled={!usable}>
            Download SVG
          </button>
          <button type="button" onClick={exportPng} disabled={!usable}>
            Download PNG (2x)
          </button>
          {status ? <span className="status">{status}</span> : null}
        </div>
      </section>

      {stats.length > 0 ? (
        <section className="panel stats">
          <h2>What the numbers say</h2>
          <table>
            <thead>
              <tr>
                <th>Series</th>
                <th>Points</th>
                <th>Total</th>
                <th>Mean</th>
                <th>Min</th>
                <th>Max</th>
                <th>Last</th>
              </tr>
            </thead>
            <tbody>
              {stats.map(({ name, summary }) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{summary ? summary.count : 0}</td>
                  <td>{summary ? formatNumber(summary.sum) : '-'}</td>
                  <td>{summary ? formatNumber(summary.mean) : '-'}</td>
                  <td>{summary ? formatNumber(summary.min) : '-'}</td>
                  <td>{summary ? formatNumber(summary.max) : '-'}</td>
                  <td>{summary ? formatNumber(summary.last) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <footer>
        <p>
          Built by Mostafa Ahmed. Source on{' '}
          <a href="https://github.com/mostafawebdev/react-chart-playground">GitHub</a>. MIT licensed.
        </p>
      </footer>
    </div>
  );
}
