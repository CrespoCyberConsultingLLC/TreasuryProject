import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { VerifyResult } from '../src/types/label.js'
import { resolveConfig, DEFAULT_MODEL } from './_lib/anthropic.js'
import { extractLabel } from './_lib/extract.js'
import { isJsonContentType, sniffImageType, withinByteCap } from './_lib/guards.js'
import { verifyRequestSchema } from './_lib/schemas.js'
import { compareLabel } from '../src/lib/comparator/comparator.js'

/**
 * POST /api/verify — extract one label + compare against application data.
 *
 * Pipeline: guard -> parse -> decode -> sniff -> cap -> extract -> compare -> respond.
 * GET returns a health payload so the deployed preview is verifiable.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method === 'GET') {
    res.status(200).json({
      status: 'ok',
      service: 'labelcheck',
      model: process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL,
    })
    return
  }

  if (req.method === 'POST') {
    // Step 1: Content-Type must be JSON
    const contentType = req.headers['content-type']
    if (!isJsonContentType(contentType)) {
      res.status(415).json({
        error: 'unsupported_media_type',
        message: 'Request must be sent with Content-Type: application/json.',
      })
      return
    }

    // Step 2: Parse and validate request body
    const parseResult = verifyRequestSchema.safeParse(req.body)
    if (!parseResult.success) {
      const messages = parseResult.error.issues.map((i) => i.message).join('; ')
      res.status(400).json({
        error: 'bad_request',
        message: messages,
        details: parseResult.error.issues,
      })
      return
    }

    const { application, image } = parseResult.data

    // Step 3: Decode base64 image
    const bytes = new Uint8Array(Buffer.from(image, 'base64'))

    // Step 4: Sniff image type from magic bytes — do not trust declared media_type
    const sniffedType = sniffImageType(bytes)
    if (sniffedType === null) {
      res.status(415).json({
        error: 'unsupported_media_type',
        message: 'Image format is not supported. Please upload a JPEG, PNG, or WebP image.',
      })
      return
    }

    // Step 5: Enforce byte cap
    if (!withinByteCap(bytes.length)) {
      res.status(413).json({
        error: 'image_too_large',
        message: 'Image exceeds the 3 MB limit. Resize before uploading.',
      })
      return
    }

    // Step 6: Start total timer
    const totalStart = performance.now()

    let config
    try {
      config = resolveConfig(process.env)
    } catch (err) {
      console.error('resolveConfig failed:', err)
      res.status(500).json({
        error: 'internal_error',
        message: 'An unexpected error occurred.',
      })
      return
    }

    // Step 7: Extract label via Claude vision
    let extractResult
    const extractStart = performance.now()
    try {
      extractResult = await extractLabel({ imageBase64: image, mediaType: sniffedType }, config)
    } catch (err) {
      console.error('extractLabel failed:', err)
      res.status(422).json({
        error: 'extraction_failed',
        message: 'Could not extract label data. Try a clearer image.',
      })
      return
    }

    // Step 8: Record extract timing
    const extractMs = performance.now() - extractStart

    // Step 9: Compare label against application data
    const compareStart = performance.now()
    const verifyResult = compareLabel(application, extractResult.label)

    // Step 10: Record compare and total timings
    const compareMs = performance.now() - compareStart
    const totalMs = performance.now() - totalStart

    const response: VerifyResult = {
      verdicts: verifyResult.verdicts,
      overall: verifyResult.overall,
      timings: { extractMs, compareMs, totalMs },
      usedRetryModel: extractResult.usedRetryModel,
    }
    res.status(200).json(response)
    return
  }

  res.setHeader('Allow', 'GET, POST')
  res.status(405).json({ error: 'method_not_allowed' })
}
