// Invented datasets. Nothing here is real: they exist so the page opens with
// something to chart, and the page says so.

export const SAMPLES = {
  'Monthly revenue': {
    csv: `month,online,wholesale
2026-01,41200,18500
2026-02,44800,17200
2026-03,52100,19800
2026-04,49300,21400
2026-05,55400,22100
2026-06,61200,23900
2026-07,58900,20100
2026-08,63700,24800
2026-09,68100,25600
2026-10,72400,26300
2026-11,79800,28900
2026-12,88400,31200`,
    x: 'month',
    y: ['online', 'wholesale'],
    type: 'area',
    title: 'Revenue by channel',
  },
  'API latency': {
    csv: `day,p50,p95,p99
1,42,118,240
2,44,131,262
3,39,109,221
4,47,142,298
5,51,168,412
6,46,139,281
7,43,121,244
8,41,115,236
9,48,152,318
10,55,189,468
11,49,144,296
12,45,128,251
13,47,137,272
14,52,171,431
15,44,124,239`,
    x: 'day',
    y: ['p50', 'p95', 'p99'],
    type: 'line',
    title: 'Response time by percentile (ms)',
  },
  'Product mix': {
    csv: `quarter,hardware,software,support
Q1 2025,182000,94000,41000
Q2 2025,196000,101000,46000
Q3 2025,174000,118000,52000
Q4 2025,221000,131000,58000
Q1 2026,208000,142000,61000
Q2 2026,236000,158000,67000`,
    x: 'quarter',
    y: ['hardware', 'software', 'support'],
    type: 'bar',
    title: 'Revenue by product line',
  },
  'Conversion by cohort': {
    csv: `cohort,visitors,signups,paid
Jan,"1,240",186,41
Feb,"1,410",214,52
Mar,"1,880",301,78
Apr,"1,650",252,61
May,"2,010",318,86
Jun,"2,340",372,104`,
    x: 'cohort',
    y: ['visitors', 'signups', 'paid'],
    type: 'bar',
    title: 'Funnel by monthly cohort',
  },
};
