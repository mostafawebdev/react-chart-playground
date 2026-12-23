// CSV parsing and column profiling. No DOM, no React: everything here is a pure
// function so the fiddly cases (quotes, delimiters, dates) can be tested directly.

const CANDIDATES = [',', ';', '\t', '|'];

export function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

// Count delimiters outside quotes on the first non-empty line. The delimiter that
// appears most often wins; a tie keeps the earlier candidate, so comma beats tab.
export function detectDelimiter(text) {
  const line = stripBom(String(text))
    .split(/\r\n|\n|\r/)
    .find((l) => l.trim() !== '');
  if (!line) return ',';
  const counts = new Map(CANDIDATES.map((d) => [d, 0]));
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        i += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (!quoted && counts.has(ch)) counts.set(ch, counts.get(ch) + 1);
  }
  let best = ',';
  let bestCount = 0;
  for (const d of CANDIDATES) {
    if (counts.get(d) > bestCount) {
      best = d;
      bestCount = counts.get(d);
    }
  }
  return best;
}

// Split one delimited row into fields. Quotes only mean something at the start of a
// field, which is how spreadsheets write them, and "" inside a quoted field is a
// literal quote.
export function splitRow(line, delimiter) {
  const fields = [];
  let field = '';
  let quoted = false;
  let atFieldStart = true;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && atFieldStart) {
      quoted = true;
      atFieldStart = false;
      continue;
    }
    if (ch === delimiter) {
      fields.push(field);
      field = '';
      atFieldStart = true;
      continue;
    }
    field += ch;
    atFieldStart = false;
  }
  fields.push(field);
  return fields;
}

export function parseCsv(text, options = {}) {
  const source = stripBom(String(text)).trim();
  if (!source) return { headers: [], rows: [], delimiter: ',' };
  const delimiter = options.delimiter || detectDelimiter(source);
  const lines = splitRecords(source);
  const headerCells = splitRow(lines[0], delimiter).map((h, i) => {
    const name = h.trim();
    return name === '' ? `column_${i + 1}` : name;
  });
  const headers = dedupeHeaders(headerCells);
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '') continue;
    const cells = splitRow(lines[i], delimiter);
    const row = {};
    headers.forEach((h, j) => {
      row[h] = (cells[j] ?? '').trim();
    });
    rows.push(row);
  }
  return { headers, rows, delimiter };
}

// A quoted field can contain the record separator, so a naive split on newlines
// tears rows apart. Walk the text and only break on newlines outside quotes.
export function splitRecords(text) {
  const records = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        current += '""';
        i += 1;
        continue;
      }
      quoted = !quoted;
      current += ch;
      continue;
    }
    if (!quoted && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      records.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  if (current !== '') records.push(current);
  return records;
}

export function dedupeHeaders(headers) {
  const seen = new Map();
  return headers.map((h) => {
    const count = seen.get(h) || 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });
}

const NUMBER = /^[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/;
const ISO_DATE = /^\d{4}-\d{2}(-\d{2})?([T ]\d{2}:\d{2}(:\d{2})?)?$/;

export function parseNumber(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().replace(/,(?=\d{3}\b)/g, '').replace(/^[$€£]/, '');
  if (text === '' || !NUMBER.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function parseDate(value) {
  const text = String(value ?? '').trim();
  if (!ISO_DATE.test(text)) return null;
  const base = text.length === 7 ? `${text}-01` : text.replace(' ', 'T');
  // A bare timestamp with no zone is read as UTC. Without the Z, Date.parse uses the
  // machine's local zone and every date shifts by the offset of whoever is looking.
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(base) ? base : `${base}Z`;
  const stamp = Date.parse(iso);
  return Number.isNaN(stamp) ? null : stamp;
}

// A column is numeric when at least four fifths of its non-empty cells are numbers,
// so one stray "n/a" does not turn a year column into text.
export function inferType(values) {
  const filled = values.filter((v) => String(v ?? '').trim() !== '');
  if (filled.length === 0) return 'text';
  const numbers = filled.filter((v) => parseNumber(v) !== null).length;
  if (numbers / filled.length >= 0.8) return 'number';
  const dates = filled.filter((v) => parseDate(v) !== null).length;
  if (dates / filled.length >= 0.8) return 'date';
  return 'text';
}

export function profileColumns(headers, rows) {
  return headers.map((name) => {
    const raw = rows.map((row) => row[name]);
    const type = inferType(raw);
    const values = raw.map((v) => {
      if (type === 'number') return parseNumber(v);
      if (type === 'date') return parseDate(v);
      return String(v ?? '');
    });
    const numeric = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
    return {
      name,
      type,
      values,
      filled: raw.filter((v) => String(v ?? '').trim() !== '').length,
      min: numeric.length ? Math.min(...numeric) : null,
      max: numeric.length ? Math.max(...numeric) : null,
    };
  });
}
