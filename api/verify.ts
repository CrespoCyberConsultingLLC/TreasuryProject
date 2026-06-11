import type { VercelRequest, VercelResponse } from '@vercel/node'
import { DEFAULT_MODEL } from './_lib/anthropic'

/**
 * POST /api/verify — extract one label + compare against application data.
 *
 * Sprint 0: health stub only. The extraction + comparison pipeline (guards -> Claude
 * vision -> comparator -> verdicts + timings) lands in Sprint 2. GET returns a health
 * payload so the deployed preview is verifiable today.
 */
export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method === 'GET') {
    res.status(200).json({
      status: 'ok',
      service: 'labelcheck',
      model: process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL,
    })
    return
  }

  if (req.method === 'POST') {
    res.status(501).json({
      error: 'not_implemented',
      message: 'Label verification arrives in Sprint 2.',
    })
    return
  }

  res.setHeader('Allow', 'GET, POST')
  res.status(405).json({ error: 'method_not_allowed' })
}
