/**
 * Per-field verdict table with overall banner and timing footer.
 *
 * Status is conveyed by icon + text + color (never color alone) per constitution §11.
 */
import type { VerifyResult } from '../types/label'

interface ResultTableProps {
  result: VerifyResult
}

/** Map ExtractedLabel field keys to human-readable display names. */
const FIELD_LABELS: Record<string, string> = {
  brand_name: 'Brand Name',
  class_type: 'Class/Type',
  abv_statement: 'ABV Statement',
  net_contents: 'Net Contents',
  government_warning: 'Gov. Warning',
}

export default function ResultTable({ result }: ResultTableProps) {
  const { verdicts, overall, timings } = result

  let bannerClass: string
  let bannerText: string
  if (overall === 'MATCH') {
    bannerClass = 'bg-pass-fill text-pass'
    bannerText = '✓ All fields verified'
  } else if (overall === 'NEEDS_REVIEW') {
    bannerClass = 'bg-warn-fill text-warn-text'
    bannerText = '⚠ Some fields need manual review'
  } else {
    bannerClass = 'bg-fail-fill text-fail'
    bannerText = '✗ Label does not match application'
  }

  return (
    <div>
      <div
        className={`${bannerClass} rounded-lg p-4 mb-4 text-xl font-bold flex items-center gap-2`}
      >
        {bannerText}
      </div>

      <table className="w-full text-base border-collapse">
        <thead>
          <tr className="bg-gray-100 text-left">
            <th className="px-3 py-2 border-b">Field</th>
            <th className="px-3 py-2 border-b">Expected</th>
            <th className="px-3 py-2 border-b">Extracted</th>
            <th className="px-3 py-2 border-b">Status</th>
            <th className="px-3 py-2 border-b">Note</th>
          </tr>
        </thead>
        <tbody>
          {verdicts.map((verdict) => {
            let statusClass: string
            let statusText: string
            if (verdict.status === 'MATCH') {
              statusClass = 'text-pass'
              statusText = '✓ Match'
            } else if (verdict.status === 'NEEDS_REVIEW') {
              statusClass = 'text-warn-text'
              statusText = '⚠ Review'
            } else {
              statusClass = 'text-fail'
              statusText = '✗ Mismatch'
            }

            return (
              <tr key={verdict.field}>
                <td className="px-3 py-2 border-b">
                  {FIELD_LABELS[verdict.field] ?? verdict.field}
                </td>
                <td className="px-3 py-2 border-b">{verdict.expected}</td>
                <td className="px-3 py-2 border-b">{verdict.extracted}</td>
                <td className={`px-3 py-2 border-b font-semibold whitespace-nowrap ${statusClass}`}>
                  {statusText}
                </td>
                <td className="px-3 py-2 border-b">{verdict.note}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p className="text-sm text-gray-600 mt-3">
        Extraction: {timings.extractMs}ms · Comparison: {timings.compareMs}ms · Total:{' '}
        {timings.totalMs}ms
      </p>
    </div>
  )
}
