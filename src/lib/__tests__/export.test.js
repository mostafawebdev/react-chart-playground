import { describe, expect, it } from 'vitest';
import { slugifyFilename } from '../export.js';

describe('slugifyFilename', () => {
  it('turns a title into a safe file name', () => {
    expect(slugifyFilename('Revenue by channel')).toBe('revenue-by-channel');
  });

  it('drops punctuation and collapses runs', () => {
    expect(slugifyFilename('  Q1 / 2026 — revenue!  ')).toBe('q1-2026-revenue');
  });

  it('falls back when there is nothing usable', () => {
    expect(slugifyFilename('***')).toBe('chart');
    expect(slugifyFilename(undefined, 'export')).toBe('export');
  });
});
