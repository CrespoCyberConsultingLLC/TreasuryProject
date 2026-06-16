import { describe, it, expect, vi, afterEach } from 'vitest'
import { exportBatchResultsCsv, downloadCsv } from './csv'
import type { FieldVerdict, VerifyResult, Verdict } from '../../types/label'

/** All cells are unconditionally quoted for CSV injection protection. */
function q(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

const HEADER = [
  'File Name',
  'Overall Verdict',
  'Brand Name Expected',
  'Brand Name Extracted',
  'Brand Name Status',
  'Class Type Expected',
  'Class Type Extracted',
  'Class Type Status',
  'ABV Expected',
  'ABV Extracted',
  'ABV Status',
  'Net Contents Expected',
  'Net Contents Extracted',
  'Net Contents Status',
  'Government Warning Expected',
  'Government Warning Extracted',
  'Government Warning Status',
  'Extraction Time (ms)',
  'Total Time (ms)',
]
  .map((h) => q(h))
  .join(',')

function makeVerdict(
  field: FieldVerdict['field'],
  status: Verdict,
  expected: string,
  extracted: string,
): FieldVerdict {
  return {
    field,
    status,
    expected,
    extracted,
    note: 'test note',
    confidence: 'high',
  }
}

function makeResult(overrides: Partial<VerifyResult> = {}): VerifyResult {
  return {
    verdicts: [
      makeVerdict('brand_name', 'MATCH', 'Blackwood Reserve', 'Blackwood Reserve'),
      makeVerdict('class_type', 'MATCH', 'Straight Bourbon Whiskey', 'Straight Bourbon Whiskey'),
      makeVerdict('abv_statement', 'MATCH', '45% Alc./Vol.', '45% Alc./Vol.'),
      makeVerdict('net_contents', 'MATCH', '750 mL', '750 mL'),
      makeVerdict(
        'government_warning',
        'MATCH',
        'Government Warning text',
        'Government Warning text',
      ),
    ],
    overall: 'MATCH',
    timings: { extractMs: 1200, compareMs: 5, totalMs: 1205 },
    usedRetryModel: false,
    ...overrides,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('exportBatchResultsCsv', () => {
  it('returns only the header row when there are no results', () => {
    expect(exportBatchResultsCsv([])).toBe(HEADER)
  })

  it('exports one data row with every configured verdict field and timings', () => {
    const csv = exportBatchResultsCsv([
      {
        fileName: 'front-label.jpg',
        result: makeResult(),
      },
    ])

    expect(csv).toBe(
      [
        HEADER,
        [
          'front-label.jpg',
          'MATCH',
          'Blackwood Reserve',
          'Blackwood Reserve',
          'MATCH',
          'Straight Bourbon Whiskey',
          'Straight Bourbon Whiskey',
          'MATCH',
          '45% Alc./Vol.',
          '45% Alc./Vol.',
          'MATCH',
          '750 mL',
          '750 mL',
          'MATCH',
          'Government Warning text',
          'Government Warning text',
          'MATCH',
          '1200',
          '1205',
        ]
          .map((v) => q(v))
          .join(','),
      ].join('\r\n'),
    )
  })

  it('exports one row per label in input order', () => {
    const csv = exportBatchResultsCsv([
      {
        fileName: 'first.jpg',
        result: makeResult({
          overall: 'MATCH',
          timings: { extractMs: 100, compareMs: 1, totalMs: 101 },
        }),
      },
      {
        fileName: 'second.jpg',
        result: makeResult({
          overall: 'MISMATCH',
          timings: { extractMs: 200, compareMs: 2, totalMs: 202 },
          verdicts: [
            makeVerdict('brand_name', 'MISMATCH', 'Blackwood Reserve', 'Blackwood'),
            makeVerdict(
              'class_type',
              'MATCH',
              'Straight Bourbon Whiskey',
              'Straight Bourbon Whiskey',
            ),
            makeVerdict('abv_statement', 'MATCH', '45% Alc./Vol.', '45% Alc./Vol.'),
            makeVerdict('net_contents', 'MATCH', '750 mL', '750 mL'),
            makeVerdict(
              'government_warning',
              'MATCH',
              'Government Warning text',
              'Government Warning text',
            ),
          ],
        }),
      },
    ])

    const rows = csv.split('\r\n')
    expect(rows).toHaveLength(3)
    expect(rows[1]?.startsWith('"first.jpg","MATCH"')).toBe(true)
    expect(rows[2]?.startsWith('"second.jpg","MISMATCH"')).toBe(true)
    expect(rows[2]).toContain('"Blackwood Reserve","Blackwood","MISMATCH"')
  })

  it('escapes commas, quotes, and newlines using RFC 4180 quoting', () => {
    const csv = exportBatchResultsCsv([
      {
        fileName: 'batch "A", front.jpg',
        result: makeResult({
          verdicts: [
            makeVerdict('brand_name', 'MATCH', 'Barrel, Lot "Seven"', 'Barrel, Lot "Seven"'),
            makeVerdict('class_type', 'MATCH', 'Straight\nBourbon', 'Straight\r\nBourbon'),
            makeVerdict('abv_statement', 'MATCH', '45% Alc./Vol.', '45% Alc./Vol.'),
            makeVerdict('net_contents', 'MATCH', '750 mL', '750 mL'),
            makeVerdict(
              'government_warning',
              'NEEDS_REVIEW',
              'Government Warning text',
              'Government Warning text',
            ),
          ],
        }),
      },
    ])

    expect(csv).toContain('"batch ""A"", front.jpg"')
    expect(csv).toContain('"Barrel, Lot ""Seven"""')
    expect(csv).toContain('"Straight\nBourbon"')
    expect(csv).toContain('"Straight\r\nBourbon"')
  })

  it('leaves cells blank when a verdict field is absent', () => {
    const csv = exportBatchResultsCsv([
      {
        fileName: 'partial.jpg',
        result: makeResult({
          verdicts: [makeVerdict('brand_name', 'MATCH', 'Blackwood Reserve', 'Blackwood Reserve')],
        }),
      },
    ])

    const row = csv.split('\r\n')[1]
    expect(row).toBe(
      [
        'partial.jpg',
        'MATCH',
        'Blackwood Reserve',
        'Blackwood Reserve',
        'MATCH',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '1200',
        '1205',
      ]
        .map((v) => q(v))
        .join(','),
    )
  })
})

describe('downloadCsv', () => {
  it('creates a CSV blob URL, clicks a hidden anchor, and revokes the URL', () => {
    const click = vi.fn()
    const appendChild = vi.fn()
    const removeChild = vi.fn()
    const anchor = {
      click,
      download: '',
      href: '',
      style: { display: '' },
    } as unknown as HTMLAnchorElement
    const createElement = vi.fn(() => anchor)
    const createObjectURL = vi.fn(() => 'blob:csv-url')
    const revokeObjectURL = vi.fn()

    vi.stubGlobal('document', {
      createElement,
      body: { appendChild, removeChild },
    })
    vi.stubGlobal('URL', {
      createObjectURL,
      revokeObjectURL,
    })

    downloadCsv('a,b\r\nc,d', 'audit.csv')

    expect(createElement).toHaveBeenCalledWith('a')
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
    expect(anchor.href).toBe('blob:csv-url')
    expect(anchor.download).toBe('audit.csv')
    expect(anchor.style.display).toBe('none')
    expect(appendChild).toHaveBeenCalledWith(anchor)
    expect(click).toHaveBeenCalledOnce()
    expect(removeChild).toHaveBeenCalledWith(anchor)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:csv-url')
  })
})
