import { afterEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BatchProgress, { type BatchProgressItem } from './batch-progress'
import type { VerifyResult } from '../types/label'

afterEach(() => {
  cleanup()
})

function makeResult(overall: VerifyResult['overall']): VerifyResult {
  return {
    verdicts: [],
    overall,
    timings: { extractMs: 100, compareMs: 5, totalMs: 105 },
    usedRetryModel: false,
  }
}

function makeItem(overrides: Partial<BatchProgressItem>): BatchProgressItem {
  return {
    id: 'label-1',
    fileName: 'label-one.jpg',
    status: 'pending',
    ...overrides,
  }
}

describe('BatchProgress', () => {
  it('renders progress text and aria progressbar values', () => {
    render(
      <BatchProgress
        completed={2}
        total={5}
        items={[
          makeItem({ id: 'one', fileName: 'one.jpg', status: 'done', result: makeResult('MATCH') }),
          makeItem({ id: 'two', fileName: 'two.jpg', status: 'done', result: makeResult('MATCH') }),
        ]}
        isPaused={false}
        onPause={vi.fn()}
        onResume={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    const progressbar = screen.getByRole('progressbar', { name: 'Batch verification progress' })
    expect(progressbar).toHaveAttribute('aria-valuemin', '0')
    expect(progressbar).toHaveAttribute('aria-valuenow', '2')
    expect(progressbar).toHaveAttribute('aria-valuemax', '5')
    expect(screen.getByText('2 of 5 complete')).toBeInTheDocument()
  })

  it('renders each file name with status icon, text, and color', () => {
    render(
      <BatchProgress
        completed={1}
        total={4}
        items={[
          makeItem({ id: 'pending', fileName: 'pending.jpg', status: 'pending' }),
          makeItem({ id: 'processing', fileName: 'processing.jpg', status: 'processing' }),
          makeItem({
            id: 'done',
            fileName: 'done.jpg',
            status: 'done',
            result: makeResult('MATCH'),
          }),
          makeItem({ id: 'error', fileName: 'error.jpg', status: 'error' }),
        ]}
        isPaused={false}
        onPause={vi.fn()}
        onResume={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByText('pending.jpg')).toBeInTheDocument()
    expect(screen.getByText('processing.jpg')).toBeInTheDocument()
    expect(screen.getByText('done.jpg')).toBeInTheDocument()
    expect(screen.getByText('error.jpg')).toBeInTheDocument()

    expect(screen.getByText('○ Pending')).toHaveClass('text-gray-600')
    expect(screen.getByText('… Processing')).toHaveClass('text-primary')
    expect(screen.getByText('✓ Done')).toHaveClass('text-pass')
    expect(screen.getByText('✕ Error')).toHaveClass('text-fail')
  })

  it('toggles between pause and resume actions', async () => {
    const user = userEvent.setup()
    const onPause = vi.fn()
    const onResume = vi.fn()
    const props = {
      completed: 0,
      total: 1,
      items: [makeItem({ id: 'one' })],
      onPause,
      onResume,
      onCancel: vi.fn(),
    }

    const { rerender } = render(<BatchProgress {...props} isPaused={false} />)
    await user.click(screen.getByRole('button', { name: 'Pause batch' }))

    expect(onPause).toHaveBeenCalledOnce()
    expect(onResume).not.toHaveBeenCalled()

    rerender(<BatchProgress {...props} isPaused />)
    await user.click(screen.getByRole('button', { name: 'Resume batch' }))

    expect(onResume).toHaveBeenCalledOnce()
  })

  it('calls cancel when the cancel button is clicked', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()

    render(
      <BatchProgress
        completed={0}
        total={1}
        items={[makeItem({ id: 'one' })]}
        isPaused={false}
        onPause={vi.fn()}
        onResume={vi.fn()}
        onCancel={onCancel}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Cancel batch' }))

    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('updates match, review, and mismatch counters from item results', () => {
    const { rerender } = render(
      <BatchProgress
        completed={1}
        total={3}
        items={[
          makeItem({ id: 'match', status: 'done', result: makeResult('MATCH') }),
          makeItem({ id: 'pending-review', status: 'pending' }),
          makeItem({ id: 'pending-mismatch', status: 'pending' }),
        ]}
        isPaused={false}
        onPause={vi.fn()}
        onResume={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByText('Matches')).toBeInTheDocument()
    expect(screen.getByLabelText('Matches count')).toHaveTextContent('1')
    expect(screen.getByLabelText('Needs review count')).toHaveTextContent('0')
    expect(screen.getByLabelText('Mismatches count')).toHaveTextContent('0')

    rerender(
      <BatchProgress
        completed={3}
        total={3}
        items={[
          makeItem({ id: 'match', status: 'done', result: makeResult('MATCH') }),
          makeItem({ id: 'review', status: 'done', result: makeResult('NEEDS_REVIEW') }),
          makeItem({ id: 'mismatch', status: 'done', result: makeResult('MISMATCH') }),
        ]}
        isPaused={false}
        onPause={vi.fn()}
        onResume={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Matches count')).toHaveTextContent('1')
    expect(screen.getByLabelText('Needs review count')).toHaveTextContent('1')
    expect(screen.getByLabelText('Mismatches count')).toHaveTextContent('1')
  })
})
