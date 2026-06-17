/**
 * LLM client configuration. Pinned, env-driven model selection (ADR-0003).
 *
 * Supports OpenAI-compatible providers. temperature is always 0
 * (constitution §4); the API key is read server-side only (constitution §6).
 */

/** Default extraction model — fast and cheap for vision extraction. */
export const DEFAULT_MODEL = 'gpt-4o-mini'

/** Default retry model — single env-flagged escalation on aggregate-low confidence. */
export const DEFAULT_RETRY_MODEL = 'gpt-4o'

export interface AnthropicConfig {
  apiKey: string
  model: string
  retryModel: string
  /** Whether the low-confidence retry is enabled. */
  retryEnabled: boolean
  /** Hard cap on output tokens — keeps generation inside the latency budget. */
  maxTokens: number
}

/** Parse and validate MAX_TOKENS from the environment. */
function validateMaxTokens(raw: string | undefined): number {
  const n = Number(raw ?? 1024)
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error('LLM_MAX_TOKENS must be a positive number')
  }
  return n
}

/**
 * Resolve runtime config from the environment. Throws if the API key is missing,
 * so a misconfigured deploy fails loudly rather than calling the model unauthenticated.
 */
export function resolveConfig(env: NodeJS.ProcessEnv = process.env): AnthropicConfig {
  const apiKey = env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set')
  }
  return {
    apiKey,
    model: env.LLM_MODEL ?? DEFAULT_MODEL,
    retryModel: env.LLM_RETRY_MODEL ?? DEFAULT_RETRY_MODEL,
    retryEnabled: env.LLM_RETRY_ENABLED === 'true',
    maxTokens: validateMaxTokens(env.LLM_MAX_TOKENS),
  }
}
