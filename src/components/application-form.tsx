/**
 * COLA application data entry form.
 *
 * Uses an uncontrolled FormData pattern (no controlled inputs) so the entire
 * form can be disabled atomically via a single <fieldset disabled> wrapper
 * while a verification is in flight.
 */
import type { ApplicationData, Commodity } from '../types/label'

interface ApplicationFormProps {
  onSubmit: (data: ApplicationData) => void
  disabled?: boolean
}

export default function ApplicationForm({ onSubmit, disabled }: ApplicationFormProps) {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)

    const brandName = fd.get('brand_name')
    const classType = fd.get('class_type')
    const abvRaw = fd.get('abv')
    const netContents = fd.get('net_contents')
    const commodity = fd.get('commodity')

    // HTML validation covers these; runtime guards are defense-in-depth only.
    if (
      typeof brandName !== 'string' ||
      typeof classType !== 'string' ||
      typeof abvRaw !== 'string' ||
      typeof netContents !== 'string' ||
      typeof commodity !== 'string'
    ) {
      return
    }

    const abv = parseFloat(abvRaw)
    if (Number.isNaN(abv) || abv <= 0) return

    const validCommodities: Commodity[] = ['spirits', 'wine', 'malt']
    if (!validCommodities.includes(commodity as Commodity)) return

    onSubmit({
      brand_name: brandName,
      class_type: classType,
      abv,
      net_contents: netContents,
      commodity: commodity as Commodity,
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
              max={100}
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
