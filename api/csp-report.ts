import type { VercelRequest, VercelResponse } from '@vercel/node'

/**
 * POST /api/csp-report — Content-Security-Policy violation collector (logs only).
 * Referenced by the `report-uri` directive in vercel.json. Never trusts the body;
 * it only emits a structured log line and returns 204.
 */
export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).end()
    return
  }

  // The report body is untrusted; log it as inert data, never act on it.
  console.warn(
    JSON.stringify({
      kind: 'csp-violation',
      at: new Date().toISOString(),
      report: req.body ?? null,
    }),
  )

  res.status(204).end()
}
