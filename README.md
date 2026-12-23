# Chart Playground

Paste a CSV, choose the columns, tune the axes, and export the chart as SVG or a 2x PNG. Everything runs in the browser: no upload, no account, no chart library.

![The playground with a stacked revenue chart](docs/screenshots/demo.png)

Live demo: https://mostafawebdev.github.io/react-chart-playground/

## What it does

- **Reads real CSVs.** Comma, semicolon, tab or pipe is detected from the file itself. Quoted fields may contain the delimiter, a newline or an escaped `""`, which is where naive splitters fall over.
- **Works out the columns.** A column is numeric when at least four fifths of its cells parse as numbers, so one `n/a` in a year column does not turn the whole thing into text. ISO dates and year-months are recognised as dates.
- **Draws four chart types.** Line, area, grouped bar and scatter, with several series at once, stacked bars and areas, and a log y axis.
- **Tunes the axes.** Automatic or manual y bounds, tick count, grid, legend and points on or off, all recomputed on every change.
- **Exports what you see.** The SVG is the one already on screen, serialised with its font; the PNG is that SVG rasterised at 2x, so it is sharp enough for a slide.
- **Summarises the series.** Points, total, mean, min, max and last value per series, so the table agrees with the picture.

Four invented datasets are built in, and the page says they are invented.

## The parts worth reading

**Hand-rolled SVG, not a chart library.** A line chart is a path, a bar is a rect, and an axis is a set of lines and labels. Writing that out keeps the bundle at one file, makes the export exact, and means the geometry can be tested as plain functions instead of through a headless browser.

**Ticks are rounded to 1, 2 or 5 times a power of ten,** and the axis takes the rounded bounds rather than the raw data bounds. This is the difference between an axis reading 0 / 20k / 40k and one reading 0 / 18.4k / 36.8k, and it stops the top tick from being drawn on top of the title.

**A log axis snaps to whole decades.** Data between 39 and 468 becomes an axis of 10 to 1,000 with labels at 10, 20, 50, 100, 200, 500 and 1,000. Under four decades the 2x and 5x labels are added; above that, one label per decade is already dense enough.

**Gaps break the line instead of bridging it.** A missing value starts a new subpath, and an area chart splits into separate shapes. Drawing straight through a gap invents a trend that is not in the data.

**Dates are read as UTC.** A bare `2026-01-01T10:30:00` is treated as UTC rather than the local zone, because otherwise every chart shifts by the offset of whoever opens it.

**Stacks keep their floor.** Each segment carries the value it starts from and the value it ends at, so a gap in one series does not punch a hole in the column.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 88 tests
npm run build    # static output in dist/
```

The build uses `base: '/react-chart-playground/'` because it is published under a project path on GitHub Pages. Change that one line in `vite.config.js` if you host it at a domain root.

## Deploying

`npm run build`, then publish the contents of `dist/` to the `gh-pages` branch. That is what the live demo is: the same files this repository builds.

## Licence

MIT, Mostafa Ahmed.
