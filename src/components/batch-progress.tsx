/**
 * Batch verification progress display with ARIA progressbar.
 *
 * Shows per-file status, live stat counters (match/review/mismatch),
 * and pause/resume/cancel controls.
 */
import type { Verdict, VerifyResult } from '../types/label'
import type { BatchItemStatus } from '../hooks/use-batch'

export interface BatchProgressItem {
  id: string
  fileName: string
  status: BatchItemStatus
  result?: VerifyResult
  error?: string
}

interface BatchProgressProps {
  completed: number
  total: number
  items: BatchProgressItem[]
  isPaused: boolean
  onPause: () => void
  onResume: () => void
  onCancel: () => void
}

interface StatusMeta {
  icon: string
  label: string
  className: string
}

const STATUS_META: Record<BatchItemStatus, StatusMeta> = {
  pending: {
    icon: '○',
    label: 'Pending',
    className: 'text-gray-600',
  },
  processing: {
    icon: '…',
    label: 'Processing',
    className: 'text-primary',
  },
  done: {
    icon: '✓',
    label: 'Done',
    className: 'text-pass',
  },
  error: {
    icon: '✕',
    label: 'Error',
    className: 'text-fail',
  },
}

const VERDICT_META: Record<Verdict, StatusMeta> = {
  MATCH: {
    icon: '✓',
    label: 'Match',
    className: 'text-pass bg-pass-fill',
  },
  NEEDS_REVIEW: {
    icon: '⚠',
    label: 'Review',
    className: 'text-warn-text bg-warn-fill',
  },
  MISMATCH: {
    icon: '✕',
    label: 'Mismatch',
    className: 'text-fail bg-fail-fill',
  },
}

function clampProgressValue(value: number, max: number) {
  if (max <= 0) return 0
  return Math.min(Math.max(value, 0), max)
}

function countVerdicts(items: BatchProgressItem[]): Record<Verdict, number> {
  return items.reduce<Record<Verdict, number>>(
    (counts, item) => {
      if (item.status === 'done' && item.result) {
        counts[item.result.overall] += 1
      }
      return counts
    },
    { MATCH: 0, NEEDS_REVIEW: 0, MISMATCH: 0 },
  )
}

export default function BatchProgress({
  completed,
  total,
  items,
  isPaused,
  onPause,
  onResume,
  onCancel,
}: BatchProgressProps) {
  const safeTotal = Math.max(total, 0)
  const safeCompleted = clampProgressValue(completed, safeTotal)
  const progressPercent = safeTotal === 0 ? 0 : Math.round((safeCompleted / safeTotal) * 100)
  const stats = countVerdicts(items)
  const toggleLabel = isPaused ? 'Resume batch' : 'Pause batch'

  return (
    <section aria-labelledby="batch-progress-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="batch-progress-heading" className="text-xl font-bold text-primary">
            Batch progress
          </h2>
          <p className="text-gray-600">
            {safeCompleted} of {safeTotal} complete
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={isPaused ? onResume : onPause}
            className="min-h-touch rounded bg-primary px-4 font-bold text-white"
          >
            {toggleLabel}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-touch rounded border border-fail px-4 font-bold text-fail"
          >
            Cancel batch
          </button>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Batch verification progress"
        aria-valuemin={0}
        aria-valuenow={safeCompleted}
        aria-valuemax={safeTotal}
        className="h-4 overflow-hidden rounded bg-gray-200"
      >
        <div
          className="h-full rounded bg-primary transition-[width]"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <dl className="grid gap-2 sm:grid-cols-3" aria-live="polite">
        <div className="rounded border border-pass bg-pass-fill p-3">
          <dt className="font-semibold text-pass">Matches</dt>
          <dd aria-label="Matches count" className="text-xl font-bold text-pass">
            {stats.MATCH}
          </dd>
        </div>
        <div className="rounded border border-warn bg-warn-fill p-3">
          <dt className="font-semibold text-warn-text">Needs review</dt>
          <dd aria-label="Needs review count" className="text-xl font-bold text-warn-text">
            {stats.NEEDS_REVIEW}
          </dd>
        </div>
        <div className="rounded border border-fail bg-fail-fill p-3">
          <dt className="font-semibold text-fail">Mismatches</dt>
          <dd aria-label="Mismatches count" className="text-xl font-bold text-fail">
            {stats.MISMATCH}
          </dd>
        </div>
      </dl>

      <ul
        aria-label="Batch file statuses"
        className="divide-y rounded border max-h-96 overflow-y-auto"
      >
        {items.map((item) => {
          const status = STATUS_META[item.status]
          const verdict = item.result ? VERDICT_META[item.result.overall] : null

          return (
            <li
              key={item.id}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{item.fileName}</p>
                {item.error && <p className="text-sm text-fail">{item.error}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className={`font-semibold ${status.className}`}>
                  {status.icon} {status.label}
                </span>
                {verdict && (
                  <span className={`rounded px-2 py-1 text-sm font-semibold ${verdict.className}`}>
                    {verdict.icon} {verdict.label}
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
