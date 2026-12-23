import { describe, expect, it } from 'vitest';
import {
  dedupeHeaders,
  detectDelimiter,
  inferType,
  parseCsv,
  parseDate,
  parseNumber,
  profileColumns,
  splitRecords,
  splitRow,
} from '../csv.js';

describe('detectDelimiter', () => {
  it('picks the delimiter that appears most often', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a\tb\tc\n1\t2\t3')).toBe('\t');
  });

  it('ignores delimiters inside quotes', () => {
    expect(detectDelimiter('"a,b,c,d";x\n1;2')).toBe(';');
  });

  it('falls back to a comma on a single-column file', () => {
    expect(detectDelimiter('name\nAli\nMona')).toBe(',');
    expect(detectDelimiter('')).toBe(',');
  });
});

describe('splitRow', () => {
  it('keeps quoted delimiters in the field', () => {
    expect(splitRow('"Doe, Jane",42', ',')).toEqual(['Doe, Jane', '42']);
  });

  it('unescapes doubled quotes', () => {
    expect(splitRow('"he said ""hi""",1', ',')).toEqual(['he said "hi"', '1']);
  });

  it('treats a quote mid-field as a literal character', () => {
    expect(splitRow('5" nail,2', ',')).toEqual(['5" nail', '2']);
  });

  it('keeps empty fields', () => {
    expect(splitRow('a,,c', ',')).toEqual(['a', '', 'c']);
  });
});

describe('splitRecords', () => {
  it('does not break a record on a newline inside quotes', () => {
    expect(splitRecords('a,b\n"line one\nline two",2\nc,3')).toEqual(['a,b', '"line one\nline two",2', 'c,3']);
  });

  it('handles CRLF', () => {
    expect(splitRecords('a,b\r\n1,2\r\n')).toEqual(['a,b', '1,2']);
  });
});

describe('parseCsv', () => {
  it('returns headers and rows keyed by header', () => {
    const { headers, rows, delimiter } = parseCsv('month,total\n2026-01,10\n2026-02,20');
    expect(headers).toEqual(['month', 'total']);
    expect(rows).toEqual([
      { month: '2026-01', total: '10' },
      { month: '2026-02', total: '20' },
    ]);
    expect(delimiter).toBe(',');
  });

  it('strips a BOM and trims cells', () => {
    const { headers, rows } = parseCsv('\ufeffa , b\n 1 , 2 ');
    expect(headers).toEqual(['a', 'b']);
    expect(rows[0]).toEqual({ a: '1', b: '2' });
  });

  it('names blank header cells and de-duplicates repeats', () => {
    const { headers } = parseCsv('a,,a\n1,2,3');
    expect(headers).toEqual(['a', 'column_2', 'a_2']);
  });

  it('skips blank lines', () => {
    const { rows } = parseCsv('a,b\n1,2\n\n3,4\n');
    expect(rows).toHaveLength(2);
  });

  it('returns nothing for empty input', () => {
    expect(parseCsv('   ')).toEqual({ headers: [], rows: [], delimiter: ',' });
  });

  it('handles a semicolon file with decimal commas left as text', () => {
    const { headers, rows } = parseCsv('city;score\nCairo;91\nGiza;88');
    expect(headers).toEqual(['city', 'score']);
    expect(rows[1]).toEqual({ city: 'Giza', score: '88' });
  });
});

describe('dedupeHeaders', () => {
  it('suffixes later duplicates', () => {
    expect(dedupeHeaders(['x', 'x', 'x'])).toEqual(['x', 'x_2', 'x_3']);
  });
});

describe('parseNumber', () => {
  it('accepts plain, signed, decimal and exponent forms', () => {
    expect(parseNumber('42')).toBe(42);
    expect(parseNumber('-3.5')).toBe(-3.5);
    expect(parseNumber('+1')).toBe(1);
    expect(parseNumber('1e3')).toBe(1000);
    expect(parseNumber('.5')).toBe(0.5);
  });

  it('accepts thousands separators and a leading currency symbol', () => {
    expect(parseNumber('1,240')).toBe(1240);
    expect(parseNumber('$1,240')).toBe(1240);
    expect(parseNumber('1,240,000')).toBe(1240000);
  });

  it('rejects anything else', () => {
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('n/a')).toBeNull();
    expect(parseNumber('12abc')).toBeNull();
    expect(parseNumber(null)).toBeNull();
    expect(parseNumber('Infinity')).toBeNull();
  });
});

describe('parseDate', () => {
  it('reads ISO dates and datetimes as UTC', () => {
    expect(parseDate('2026-01-01')).toBe(Date.UTC(2026, 0, 1));
    expect(parseDate('2026-01-01T10:30:00')).toBe(Date.UTC(2026, 0, 1, 10, 30));
  });

  it('treats a year-month as the first of the month', () => {
    expect(parseDate('2026-03')).toBe(Date.UTC(2026, 2, 1));
  });

  it('refuses ambiguous formats', () => {
    expect(parseDate('01/02/2026')).toBeNull();
    expect(parseDate('March 2026')).toBeNull();
  });
});

describe('inferType', () => {
  it('calls a mostly numeric column numeric', () => {
    expect(inferType(['1', '2', '3', '4', 'n/a'])).toBe('number');
  });

  it('calls a mostly date column a date', () => {
    expect(inferType(['2026-01-01', '2026-02-01', '2026-03-01'])).toBe('date');
  });

  it('falls back to text below the four fifths threshold', () => {
    expect(inferType(['1', '2', 'x', 'y'])).toBe('text');
  });

  it('calls an empty column text', () => {
    expect(inferType(['', '  '])).toBe('text');
  });
});

describe('profileColumns', () => {
  it('reports type, min and max and keeps gaps as null', () => {
    const { headers, rows } = parseCsv('name,v\nA,10\nB,\nC,30');
    const [name, v] = profileColumns(headers, rows);
    expect(name.type).toBe('text');
    expect(v.type).toBe('number');
    expect(v.values).toEqual([10, null, 30]);
    expect(v.min).toBe(10);
    expect(v.max).toBe(30);
    expect(v.filled).toBe(2);
  });
});
