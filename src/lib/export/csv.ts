/**
 * CSV export for batch verification results (browser-only).
 *
 * All cells are unconditionally quoted to prevent CSV formula injection —
 * model-extracted text is untrusted input (constitution §5).
 */
import type { FieldVerdict, VerifyResult } from '../../types/label'

type CsvCell = string | number

interface CsvVerdictColumn {
  field: FieldVerdict['field']
  label: string
}

export interface BatchVerificationResult {
  fileName: string
  result: VerifyResult
}

const VERDICT_COLUMNS: readonly CsvVerdictColumn[] = [
  { field: 'brand_name', label: 'Brand Name' },
  { field: 'class_type', label: 'Class Type' },
  { field: 'abv_statement', label: 'ABV' },
  { field: 'net_contents', label: 'Net Contents' },
  { field: 'government_warning', label: 'Government Warning' },
]

const HEADER_COLUMNS: readonly string[] = [
  'File Name',
  'Overall Verdict',
  ...VERDICT_COLUMNS.flatMap((column) => [
    `${column.label} Expected`,
    `${column.label} Extracted`,
    `${column.label} Status`,
  ]),
  'Extraction Time (ms)',
  'Total Time (ms)',
]

export function exportBatchResultsCsv(results: readonly BatchVerificationResult[]): string {
  const rows = [HEADER_COLUMNS, ...results.map(toCsvRow)]

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
}

export function downloadCsv(csv: string, fileName = 'labelcheck-batch-results.csv'): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = fileName
  anchor.style.display = 'none'

  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

function toCsvRow(batchResult: BatchVerificationResult): CsvCell[] {
  const verdictsByField = new Map<FieldVerdict['field'], FieldVerdict>()

  for (const verdict of batchResult.result.verdicts) {
    verdictsByField.set(verdict.field, verdict)
  }

  return [
    batchResult.fileName,
    batchResult.result.overall,
    ...VERDICT_COLUMNS.flatMap((column) => {
      const verdict = verdictsByField.get(column.field)

      return [verdict?.expected ?? '', verdict?.extracted ?? '', verdict?.status ?? '']
    }),
    batchResult.result.timings.extractMs,
    batchResult.result.timings.totalMs,
  ]
}

/**
 * Unconditionally quote every cell to prevent CSV formula injection.
 * Model-extracted text is untrusted (constitution §5) — cells starting with
 * =, +, -, @, \t, or ; can be interpreted as formulas by Excel/LibreOffice.
 */
function escapeCsvCell(value: CsvCell): string {
  const text = String(value)
  return `"${text.replaceAll('"', '""')}"`
}
