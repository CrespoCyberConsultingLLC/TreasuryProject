import type { ApplicationData, Commodity } from '../types/label'

interface ApplicationFormProps {
  onSubmit: (data: ApplicationData) => void
  disabled?: boolean
}

export default function ApplicationForm({ onSubmit, disabled }: ApplicationFormProps) {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    onSubmit({
      brand_name: data.get('brand_name') as string,
      class_type: data.get('class_type') as string,
      abv: parseFloat(data.get('abv') as string),
      net_contents: data.get('net_contents') as string,
      commodity: data.get('commodity') as Commodity,
    })
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={disabled}>
        <legend className="text-xl font-bold text-primary mb-3">COLA Application Data</legend>

        <div className="space-y-3">
          <div>
            <label htmlFor="brand_name" className="block text-base font-medium">
              Brand Name
            </label>
            <input
              id="brand_name"
              name="brand_name"
              type="text"
              required
              placeholder="e.g., Blackwood Reserve"
              className="mt-2 w-full border rounded px-2 py-1 min-h-touch text-base"
            />
          </div>

          <div>
            <label htmlFor="class_type" className="block text-base font-medium">
              Class/Type
            </label>
            <input
              id="class_type"
              name="class_type"
              type="text"
              required
              placeholder="e.g., Straight Bourbon Whiskey"
              className="mt-2 w-full border rounded px-2 py-1 min-h-touch text-base"
            />
          </div>

          <div>
            <label htmlFor="abv" className="block text-base font-medium">
              ABV (%)
            </label>
            <input
              id="abv"
              name="abv"
              type="number"
              required
              min={0.1}
              step={0.1}
              placeholder="e.g., 45"
              className="mt-2 w-full border rounded px-2 py-1 min-h-touch text-base"
            />
          </div>

          <div>
            <label htmlFor="net_contents" className="block text-base font-medium">
              Net Contents
            </label>
            <input
              id="net_contents"
              name="net_contents"
              type="text"
              required
              placeholder="e.g., 750 mL"
              className="mt-2 w-full border rounded px-2 py-1 min-h-touch text-base"
            />
          </div>

          <div>
            <label htmlFor="commodity" className="block text-base font-medium">
              Commodity
            </label>
            <select
              id="commodity"
              name="commodity"
              required
              className="mt-2 w-full border rounded px-2 py-1 min-h-touch text-base"
            >
              <option value="spirits">spirits</option>
              <option value="wine">wine</option>
              <option value="malt">malt</option>
            </select>
          </div>

          <button
            type="submit"
            className="bg-primary text-white font-bold rounded px-4 min-h-touch w-full text-base"
          >
            Verify Label
          </button>
        </div>
      </fieldset>
    </form>
  )
}
