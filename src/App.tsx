import { useState } from 'react'
import type { ApplicationData } from './types/label'
import { useVerify } from './hooks/use-verify'
import ApplicationForm from './components/application-form'
import UploadDropzone from './components/upload-dropzone'
import ResultTable from './components/result-table'

type Step = 'form' | 'upload' | 'results' | 'error'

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
  const { verify, result, error, loading, reset } = useVerify()

  function handleFormSubmit(data: ApplicationData) {
    setAppData(data)
    setStep('upload')
  }

  async function handleFileSelected(file: File) {
    if (!appData) return
    await verify(appData, file)
  }

  function handleVerifyAnother() {
    reset()
    setAppData(null)
    setStep('form')
  }

  function handleBack() {
    reset()
    setStep('form')
  }

  function handleTryAgain() {
    reset()
    setStep('upload')
  }

  // Derive current display step from state
  const displayStep: Step = (() => {
    if (step === 'upload' && !loading && error !== null) return 'error'
    if (step === 'upload' && !loading && result !== null) return 'results'
    return step
  })()

  return (
    <main className="mx-auto max-w-3xl px-2 py-5">
      <h1 className="text-3xl font-bold text-primary mb-1">LabelCheck</h1>

      {displayStep === 'form' && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 1 of 3: Enter application data</p>
          <ApplicationForm onSubmit={handleFormSubmit} />
        </>
      )}

      {displayStep === 'upload' && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 2 of 3: Upload label image</p>

          {appData && <AppDataSummary data={appData} />}

          <UploadDropzone onFileSelected={handleFileSelected} disabled={loading} />

          {loading && (
            <p className="mt-3 text-base text-gray-600" aria-live="polite">
              Verifying label...
            </p>
          )}

          <button
            type="button"
            onClick={handleBack}
            disabled={loading}
            className="mt-4 min-h-touch inline-flex items-center text-base text-gray-600 underline disabled:opacity-50"
          >
            Back
          </button>
        </>
      )}

      {displayStep === 'error' && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 2 of 3: Upload label image</p>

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
            onClick={handleBack}
            className="mt-4 ml-3 min-h-touch inline-flex items-center text-base text-gray-600 underline"
          >
            Back
          </button>
        </>
      )}

      {displayStep === 'results' && result && (
        <>
          <p className="text-base text-gray-600 mb-4">Step 3 of 3: Results</p>
          <ResultTable result={result} />
          <button
            type="button"
            onClick={handleVerifyAnother}
            className="mt-5 bg-primary text-white font-bold rounded px-4 min-h-touch"
          >
            Verify another label
          </button>
        </>
      )}
    </main>
  )
}
