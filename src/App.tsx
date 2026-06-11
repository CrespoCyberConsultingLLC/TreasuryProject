/**
 * App shell. The single-label and batch verification UIs land in S3/S4
 * (PROJECT-SPEC §5). This placeholder establishes the accessible baseline:
 * 18px type, large heading, one primary action, plain language.
 */
export default function App() {
  return (
    <main className="mx-auto max-w-3xl px-2 py-5">
      <h1 className="text-3xl font-bold text-primary">LabelCheck</h1>
      <p className="mt-2 text-lg">
        Verify alcohol beverage label images against COLA application data.
      </p>
      <p className="mt-3 text-base text-warn-text">
        Setup in progress — the verification screens arrive in Sprint 3.
      </p>
    </main>
  )
}
