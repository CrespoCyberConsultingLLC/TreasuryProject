/**
 * App shell — orchestrates the multi-step verification flow.
 *
 * Navigation is a state machine: form → mode-select → single/batch → results.
 * displayStep is derived from both the navigation step and hook state so the JSX
 * branches on fully-resolved display states rather than scattering conditionals.
 */
import { useMemo, useState, type ChangeEvent } from 'react'
import type { ApplicationData } from './types/label'
import { useVerify } from './hooks/use-verify'
import { useBatch } from './hooks/use-batch'
import ApplicationForm from './components/application-form'
import UploadDropzone from './components/upload-dropzone'
import ResultTable from './components/result-table'
import BatchProgress, { type BatchProgressItem } from './components/batch-progress'
import { downloadCsv, exportBatchResultsCsv, type BatchVerificationResult } from './lib/export/csv'

type Step = 'form' | 'mode' | 'single-upload' | 'batch-select' | 'batch-progress'
type DisplayStep = Step | 'single-error' | 'single-results' | 'batch-complete'

function AppDataSummary({ data }: { data: ApplicationData }) {
  return (
    <div className="mb-4 p-3 bg-gray-50 rounded border text-base">
      <p>
        <span className="font-medium">Brand:</span> {data.brand_name}
      </p>
      <p>
        <span className="font-medium">Class/Type:</span> {data.class_type}
      </p>
      <p>
        <span className="font-medium">ABV:</span> {data.abv}%
      </p>
      <p>
        <span className="font-medium">Net Contents:</span> {data.net_contents}
      </p>
      <p>
        <span className="font-medium">Commodity:</span> {data.commodity}
      </p>
    </div>
  )
}

export default function App() {
  const [step, setStep] = useState<Step>('form')
  const [appData, setAppData] = useState<ApplicationData | null>(null)
  const [batchFiles, setBatchFiles] = useState<File[]>([])
  const { verify, result, error, loading, reset } = useVerify()
  const batch = useBatch()

  const completedBatchResults = useMemo(
    () =>
      batch.items.flatMap((item): BatchVerificationResult[] => {
        if (item.status !== 'done' || item.result === null) return []
        return [{ fileName: item.file.name, result: item.result }]
      }),
    [batch.items],
  )

  const batchProgressItems: BatchProgressItem[] = useMemo(
    () =>
      batch.items.map((item) => {
        const progressItem: BatchProgressItem = {
          id: item.id,
          fileName: item.file.name,
          status: item.status,
        }
        if (item.result !== null) progressItem.result = item.result
        if (item.error !== null) progressItem.error = item.error
        return progressItem
      }),
    [batch.items],
  )

  function handleFormSubmit(data: ApplicationData) {
    setAppData(data)
    setStep('mode')
  }

  function handleChooseSingle() {
    setBatchFiles([])
    setStep('single-upload')
  }

  function handleChooseBatch() {
    setBatchFiles([])
    setStep('batch-select')
  }

  async function handleFileSelected(file: File) {
    if (!appData) return
    await verify(appData, file)
  }

  function handleBatchFilesChange(event: ChangeEvent<HTMLInputElement>) {
    const newFiles = Array.from(event.target.files ?? [])
    setBatchFiles((prev) => [...prev, ...newFiles])
    // Reset input so the same files can be added again if needed
    event.target.value = ''
  }

  function handleStartBatch() {
    if (!appData || batchFiles.length === 0) return
    batch.start(batchFiles, appData)
    setStep('batch-progress')
  }

  function handleDownloadCsv() {
    const csv = exportBatchResultsCsv(completedBatchResults)
    downloadCsv(csv)
  }

  function handleStartOver() {
    reset()
    batch.reset()
    setBatchFiles([])
    setAppData(null)
    setStep('form')
  }

  function handleBackToMode() {
    reset()
    setStep('mode')
  }

  function handleTryAgain() {
    reset()
    setStep('single-upload')
  }

  const displayStep: DisplayStep = (() => {
    if (step === 'single-upload' && !loading && error !== null) return 'single-error'
    if (step === 'single-upload' && !loading && result !== null) return 'single-results'
    if (
      step === 'batch-progress' &&
      batch.progress.total > 0 &&
      batch.progress.completed >= batch.progress.total &&
      !batch.running
    ) {
      return 'batch-complete'
    }
    return step
  })()

  return (
    <main className="mx-auto max-w-3xl px-2 py-5">
      <h1 className="text-3xl font-bold text-primary mb-1">LabelCheck</h1>

      {displayStep === 'form' && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 1 of 4: Enter application data</p>
          <ApplicationForm onSubmit={handleFormSubmit} />
        </>
      )}

      {displayStep === 'mode' && (
        <section aria-labelledby="mode-heading">
          <p className="text-base text-gray-600 mb-4">Step 2 of 4: Choose verification mode</p>

          {appData && <AppDataSummary data={appData} />}

          <h2 id="mode-heading" className="text-xl font-bold text-primary mb-3">
            Verification mode
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleChooseSingle}
              className="min-h-touch rounded border border-primary px-4 py-3 text-left font-bold text-primary"
            >
              Verify single label
            </button>
            <button
              type="button"
              onClick={handleChooseBatch}
              className="min-h-touch rounded bg-primary px-4 py-3 text-left font-bold text-white"
            >
              Verify batch (multiple labels)
            </button>
          </div>

          <button
            type="button"
            onClick={handleStartOver}
            className="mt-4 min-h-touch inline-flex items-center text-base text-gray-600 underline"
          >
            Start over
          </button>
        </section>
      )}

      {displayStep === 'single-upload' && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 3 of 4: Upload label image</p>

          {appData && <AppDataSummary data={appData} />}

          <UploadDropzone onFileSelected={handleFileSelected} disabled={loading} />

          {loading && (
            <p className="mt-3 text-base text-gray-600" aria-live="polite">
              Verifying label...
            </p>
          )}

          <button
            type="button"
            onClick={handleBackToMode}
            disabled={loading}
            className="mt-4 min-h-touch inline-flex items-center text-base text-gray-600 underline disabled:opacity-50"
          >
            Back
          </button>
        </>
      )}

      {displayStep === 'single-error' && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 3 of 4: Upload label image</p>

          {appData && <AppDataSummary data={appData} />}

          <UploadDropzone onFileSelected={handleFileSelected} disabled={loading} />

          {error && (
            <p className="mt-3 text-fail" role="alert">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleTryAgain}
            className="mt-4 bg-primary text-white font-bold rounded px-4 min-h-touch"
          >
            Try again
          </button>

          <button
            type="button"
            onClick={handleBackToMode}
            className="mt-4 ml-3 min-h-touch inline-flex items-center text-base text-gray-600 underline"
          >
            Back
          </button>
        </>
      )}

      {displayStep === 'single-results' && result && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 4 of 4: Results</p>
          <ResultTable result={result} />
          <button
            type="button"
            onClick={handleStartOver}
            className="mt-5 bg-primary text-white font-bold rounded px-4 min-h-touch"
          >
            Verify another label
          </button>
        </>
      )}

      {displayStep === 'batch-select' && (
        <section aria-labelledby="batch-select-heading">
          <p className="text-base text-gray-600 mb-4">Step 3 of 4: Select label images</p>

          {appData && <AppDataSummary data={appData} />}

          <h2 id="batch-select-heading" className="text-xl font-bold text-primary mb-3">
            Batch labels
          </h2>

          <label htmlFor="batch-label-images" className="block text-base font-medium">
            Batch label images
          </label>
          <input
            id="batch-label-images"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleBatchFilesChange}
            className="mt-2 block w-full rounded border px-2 py-2 text-base file:mr-3 file:min-h-touch file:rounded file:border-0 file:bg-primary file:px-4 file:font-bold file:text-white"
          />

          <p className="mt-3 text-base text-gray-600" aria-live="polite">
            {batchFiles.length} {batchFiles.length === 1 ? 'file' : 'files'} selected
          </p>

          {batchFiles.length > 0 && (
            <ul
              aria-label="Selected batch files"
              className="mt-3 divide-y rounded border max-h-96 overflow-y-auto"
            >
              {batchFiles.map((file, index) => (
                <li key={`${file.name}-${file.size}-${index}`} className="px-3 py-2">
                  {file.name}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleStartBatch}
              disabled={batchFiles.length === 0}
              className="min-h-touch rounded bg-primary px-4 font-bold text-white disabled:opacity-50"
            >
              Start batch
            </button>
            <button
              type="button"
              onClick={handleBackToMode}
              className="min-h-touch inline-flex items-center text-base text-gray-600 underline"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleStartOver}
              className="min-h-touch inline-flex items-center text-base text-gray-600 underline"
            >
              Start over
            </button>
          </div>
        </section>
      )}

      {(displayStep === 'batch-progress' || displayStep === 'batch-complete') && (
        <section aria-labelledby="batch-step-heading">
          <p className="text-base text-gray-600 mb-4">Step 4 of 4: Batch progress</p>

          {appData && <AppDataSummary data={appData} />}

          <h2 id="batch-step-heading" className="sr-only">
            Batch verification
          </h2>

          <BatchProgress
            completed={batch.progress.completed}
            total={batch.progress.total}
            items={batchProgressItems}
            isPaused={batch.paused}
            onPause={batch.pause}
            onResume={batch.resume}
            onCancel={batch.cancel}
          />

          {displayStep === 'batch-complete' && (
            <section aria-labelledby="batch-complete-heading" className="mt-5 rounded border p-4">
              <h2 id="batch-complete-heading" className="text-xl font-bold text-primary">
                Batch complete
              </h2>
              <p className="mt-2 text-base text-gray-600">
                {batch.progress.completed} labels processed
              </p>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  disabled={completedBatchResults.length === 0}
                  className="min-h-touch rounded bg-primary px-4 font-bold text-white disabled:opacity-50"
                >
                  Download CSV
                </button>
                <button
                  type="button"
                  onClick={handleStartOver}
                  className="min-h-touch rounded border border-primary px-4 font-bold text-primary"
                >
                  Start over
                </button>
              </div>
            </section>
          )}
        </section>
      )}
    </main>
  )
}
