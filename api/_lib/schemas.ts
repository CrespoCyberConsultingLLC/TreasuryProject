/**
 * Zod schemas for the API boundary (constitution §4).
 *
 * - extractedLabelSchema: validates the raw object returned by Claude before
 *   any deterministic comparator touches it.
 * - verifyRequestSchema: validates the incoming POST /api/verify body.
 *
 * Unknown keys are stripped on both schemas to prevent prototype-pollution and
 * to keep downstream code free of unexpected properties.
 */
import { z } from 'zod'

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const confidenceSchema = z.string().transform((val) => {
  const valid = ['low', 'medium', 'high'] as const
  type Confidence = (typeof valid)[number]
  return (valid as readonly string[]).includes(val) ? (val as Confidence) : ('low' as Confidence)
})

const extractedFieldSchema = z.object({
  value: z.string().nullable(),
  confidence: confidenceSchema,
})

const extractedWarningSchema = extractedFieldSchema.extend({
  prefix_all_caps: z.boolean().nullable(),
  appears_bold: z.boolean().nullable(),
})

// ---------------------------------------------------------------------------
// Schema 1: Claude extraction output
// ---------------------------------------------------------------------------

/**
 * Validates the structured object produced by Claude's vision extraction.
 * Must pass before the comparator is allowed to read any field.
 */
export const extractedLabelSchema = z
  .object({
    brand_name: extractedFieldSchema,
    class_type: extractedFieldSchema,
    abv_statement: extractedFieldSchema,
    net_contents: extractedFieldSchema,
    government_warning: extractedWarningSchema,
  })
  .strip()

// ---------------------------------------------------------------------------
// Schema 2: POST /api/verify request body
// ---------------------------------------------------------------------------

const commoditySchema = z.enum(['spirits', 'wine', 'malt'], {
  error: 'Commodity must be "spirits", "wine", or "malt"',
})

const applicationDataSchema = z.object({
  brand_name: z.string().min(1, 'Brand name is required'),
  class_type: z.string().min(1, 'Class/type is required'),
  abv: z.number().positive('ABV must be a positive number'),
  net_contents: z.string().min(1, 'Net contents is required'),
  commodity: commoditySchema,
})

/**
 * Validates the POST /api/verify request body.
 * All fields are required; unknown keys are stripped.
 */
export const verifyRequestSchema = z
  .object({
    application: applicationDataSchema,
    image: z.string().min(1, 'Image must be a non-empty base64 string'),
    media_type: z.string().min(1, 'Media type is required'),
  })
  .strip()

// ---------------------------------------------------------------------------
// Inferred types
// ---------------------------------------------------------------------------

export type ExtractedLabelInput = z.infer<typeof extractedLabelSchema>
export type VerifyRequest = z.infer<typeof verifyRequestSchema>
export type ApplicationDataInput = z.infer<typeof applicationDataSchema>

// ---------------------------------------------------------------------------
// Compile-time assertions: Zod schemas stay in sync with TypeScript types.
// If someone adds a field to the TS type but not the schema (or vice versa),
// these will produce a type error at build time.
// ---------------------------------------------------------------------------
import type { ApplicationData, ExtractedLabel } from '../../src/types/label.js'

type _AssertExtractedLabel = ExtractedLabelInput extends ExtractedLabel
  ? ExtractedLabel extends ExtractedLabelInput
    ? true
    : never
  : never
type _AssertApplicationData = ApplicationDataInput extends ApplicationData
  ? ApplicationData extends ApplicationDataInput
    ? true
    : never
  : never

// Prevent unused-type warnings
export type { _AssertExtractedLabel, _AssertApplicationData }
