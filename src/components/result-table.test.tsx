import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import ResultTable from './result-table'
import type { VerifyResult, FieldVerdict, Verdict } from '../types/label'

function makeVerdict(
  field: FieldVerdict['field'],
  status: Verdict,
  expected = 'expected value',
  extracted = 'extracted value',
  note = 'test note',
): FieldVerdict {
  return {
    field,
    status,
    expected,
    extracted,
    note,
    confidence: 'high',
  }
}

function makeResult(overrides: Partial<VerifyResult> = {}): VerifyResult {
  return {
    verdicts: [
      makeVerdict('brand_name', 'MATCH', 'Blackwood Reserve', 'Blackwood Reserve', 'Exact match'),
      makeVerdict(
        'class_type',
        'MATCH',
        'Straight Bourbon Whiskey',
        'Straight Bourbon Whiskey',
        'Exact match',
      ),
      makeVerdict('abv_statement', 'MATCH', '45% Alc./Vol.', '45% Alc./Vol.', 'Within tolerance'),
      makeVerdict('net_contents', 'MATCH', '750 mL', '750 mL', 'Exact match'),
      makeVerdict(
        'government_warning',
        'MATCH',
        'Government Warning text',
        'Government Warning text',
        'Exact match',
      ),
    ],
    overall: 'MATCH',
    timings: { extractMs: 1200, compareMs: 5, totalMs: 1205 },
    usedRetryModel: false,
    ...overrides,
  }
}

describe('ResultTable', () => {
  it('renders all 5 field labels', () => {
    render(<ResultTable result={makeResult()} />)

    expect(screen.getByText('Brand Name')).toBeInTheDocument()
    expect(screen.getByText('Class/Type')).toBeInTheDocument()
    expect(screen.getByText('ABV Statement')).toBeInTheDocument()
    expect(screen.getByText('Net Contents')).toBeInTheDocument()
    expect(screen.getByText('Gov. Warning')).toBeInTheDocument()
  })

  it('all-MATCH shows green banner with "All fields verified"', () => {
    render(<ResultTable result={makeResult({ overall: 'MATCH' })} />)

    const banner = screen.getByText('✓ All fields verified')
    expect(banner).toBeInTheDocument()
    expect(banner).toHaveClass('bg-pass-fill')
    expect(banner).toHaveClass('text-pass')
  })

  it('MISMATCH overall shows red banner with "does not match"', () => {
    render(
      <ResultTable
        result={makeResult({
          overall: 'MISMATCH',
          verdicts: [
            makeVerdict(
              'brand_name',
              'MISMATCH',
              'Blackwood Reserve',
              'Blackwood',
              'Name truncated',
            ),
            makeVerdict('class_type', 'MATCH'),
            makeVerdict('abv_statement', 'MATCH'),
            makeVerdict('net_contents', 'MATCH'),
            makeVerdict('government_warning', 'MATCH'),
          ],
        })}
      />,
    )

    const banner = screen.getByText('✗ Label does not match application')
    expect(banner).toBeInTheDocument()
    expect(banner).toHaveClass('bg-fail-fill')
    expect(banner).toHaveClass('text-fail')
  })

  it('each status row shows correct icon and text', () => {
    render(
      <ResultTable
        result={makeResult({
          overall: 'MISMATCH',
          verdicts: [
            makeVerdict('brand_name', 'MATCH', 'A', 'A', 'ok'),
            makeVerdict('class_type', 'NEEDS_REVIEW', 'B', 'b', 'check this'),
            makeVerdict('abv_statement', 'MISMATCH', '45%', '40%', 'out of tolerance'),
            makeVerdict('net_contents', 'MATCH'),
            makeVerdict('government_warning', 'MATCH'),
          ],
        })}
      />,
    )

    expect(screen.getAllByText('✓ Match').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('⚠ Review')).toBeInTheDocument()
    expect(screen.getByText('✗ Mismatch')).toBeInTheDocument()
  })

  it('NEEDS_REVIEW overall shows warn banner', () => {
    render(
      <ResultTable
        result={makeResult({
          overall: 'NEEDS_REVIEW',
          verdicts: [
            makeVerdict('brand_name', 'NEEDS_REVIEW', 'A', 'a', 'case differs'),
            makeVerdict('class_type', 'MATCH'),
            makeVerdict('abv_statement', 'MATCH'),
            makeVerdict('net_contents', 'MATCH'),
            makeVerdict('government_warning', 'MATCH'),
          ],
        })}
      />,
    )

    const banner = screen.getByText('⚠ Some fields need manual review')
    expect(banner).toBeInTheDocument()
    expect(banner).toHaveClass('bg-warn-fill')
    expect(banner).toHaveClass('text-warn-text')
  })

  it('timings are displayed', () => {
    render(
      <ResultTable
        result={makeResult({
          timings: { extractMs: 800, compareMs: 3, totalMs: 803 },
        })}
      />,
    )

    expect(screen.getByText(/Extraction: 800ms/)).toBeInTheDocument()
    expect(screen.getByText(/Comparison: 3ms/)).toBeInTheDocument()
    expect(screen.getByText(/Total: 803ms/)).toBeInTheDocument()
  })
})
