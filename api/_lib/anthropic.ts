/**
 * Claude client configuration. Pinned, env-driven model selection (ADR-0003).
 *
 * The real vision extraction call lands in Sprint 2. This module centralizes the
 * model/config contract so nothing else hardcodes a model id. temperature is always 0
 * (constitution §4); the API key is read server-side only (constitution §6).
 */

/** Default extraction model — pinned snapshot for reproducible results (ADR-0003). */
export const DEFAULT_MODEL = 'claude-haiku-4-5-20251001'

/** Default retry model — single env-flagged escalation on aggregate-low confidence. */
export const DEFAULT_RETRY_MODEL = 'claude-sonnet-4-6'

export interface AnthropicConfig {
  apiKey: string
  model: string
  retryModel: string
  /** Whether the low-confidence Sonnet retry is enabled. */
  retryEnabled: boolean
  /** Hard cap on output tokens — keeps generation inside the latency budget. */
  maxTokens: number
}

/** Parse and validate ANTHROPIC_MAX_TOKENS from the environment. */
function validateMaxTokens(raw: string | undefined): number {
  const n = Number(raw ?? 512)
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error('ANTHROPIC_MAX_TOKENS must be a positive number')
  }
  return n
}

/**
 * Resolve runtime config from the environment. Throws if the API key is missing,
 * so a misconfigured deploy fails loudly rather than calling the model unauthenticated.
 */
export function resolveConfig(env: NodeJS.ProcessEnv = process.env): AnthropicConfig {
  const apiKey = env.ANTHROPIC_API_KEY
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not set')
  }
  return {
    apiKey,
    model: env.ANTHROPIC_MODEL ?? DEFAULT_MODEL,
    retryModel: env.ANTHROPIC_RETRY_MODEL ?? DEFAULT_RETRY_MODEL,
    retryEnabled: env.ANTHROPIC_RETRY_ENABLED === 'true',
    maxTokens: validateMaxTokens(env.ANTHROPIC_MAX_TOKENS),
  }
}
