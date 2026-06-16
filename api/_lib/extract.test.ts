import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Mock } from 'vitest'

// ---------------------------------------------------------------------------
// Mock @anthropic-ai/sdk before importing the module under test
// ---------------------------------------------------------------------------

const mockCreate = vi.fn()

vi.mock('@anthropic-ai/sdk', () => {
  const MockAnthropic = vi.fn(function () {
    return {
      messages: {
        create: mockCreate,
      },
    }
  })
  return { default: MockAnthropic }
})

// Import after mock is established
import { extractLabel } from './extract'
import { resolveConfig } from './anthropic'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const baseConfig = {
  apiKey: 'test-key',
  model: 'claude-haiku-test',
  retryModel: 'claude-sonnet-test',
  retryEnabled: false,
  maxTokens: 512,
}

const validLabelInput = {
  brand_name: { value: "Jack Daniel's", confidence: 'high' },
  class_type: { value: 'Tennessee Whiskey', confidence: 'high' },
  abv_statement: { value: '40% Alc. Vol.', confidence: 'medium' },
  net_contents: { value: '750 mL', confidence: 'high' },
  government_warning: {
    value: 'GOVERNMENT WARNING: (1) According to the Surgeon General...',
    confidence: 'high',
    prefix_all_caps: true,
    appears_bold: false,
  },
}

const validToolUseResponse = {
  content: [
    {
      type: 'tool_use',
      id: 'toolu_test123',
      name: 'extract_label',
      input: validLabelInput,
    },
  ],
  stop_reason: 'tool_use',
  id: 'msg_test123',
  model: 'claude-haiku-test',
  role: 'assistant',
  type: 'message',
  usage: { input_tokens: 100, output_tokens: 50 },
}

const testInput = {
  imageBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIABQ==',
  mediaType: 'image/jpeg',
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('extractLabel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // Test 1: Valid extraction with tool use response returns validated ExtractedLabel
  it('returns validated ExtractedLabel on successful tool use response', async () => {
    mockCreate.mockResolvedValueOnce(validToolUseResponse)

    const result = await extractLabel(testInput, baseConfig)

    expect(result.usedRetryModel).toBe(false)
    expect(result.label.brand_name.value).toBe("Jack Daniel's")
    expect(result.label.brand_name.confidence).toBe('high')
    expect(result.label.class_type.value).toBe('Tennessee Whiskey')
    expect(result.label.government_warning.prefix_all_caps).toBe(true)
    expect(result.label.government_warning.appears_bold).toBe(false)
  })

  // Test 2: Malformed tool response (no tool_use block) throws
  it('throws when response contains no tool_use block', async () => {
    mockCreate.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'Sorry, I cannot extract that.' }],
      stop_reason: 'end_turn',
    })

    await expect(extractLabel(testInput, baseConfig)).rejects.toThrow(
      'Claude did not return a tool_use block',
    )
  })

  // Test 3: Zod validation failure (invalid confidence value) throws
  it('throws when tool input has invalid confidence value', async () => {
    const badInput = {
      ...validLabelInput,
      brand_name: { value: 'Acme', confidence: 'very_high' }, // not a valid Confidence
    }

    mockCreate.mockResolvedValueOnce({
      ...validToolUseResponse,
      content: [
        {
          type: 'tool_use',
          id: 'toolu_test456',
          name: 'extract_label',
          input: badInput,
        },
      ],
    })

    await expect(extractLabel(testInput, baseConfig)).rejects.toThrow(
      'Zod validation failed on Claude extraction output',
    )
  })

  // Test 4: Null field values are preserved through validation
  it('preserves null values for unreadable fields', async () => {
    const labelWithNulls = {
      ...validLabelInput,
      abv_statement: { value: null, confidence: 'low' },
      government_warning: {
        value: null,
        confidence: 'low',
        prefix_all_caps: null,
        appears_bold: null,
      },
    }

    mockCreate.mockResolvedValueOnce({
      ...validToolUseResponse,
      content: [
        {
          type: 'tool_use',
          id: 'toolu_test789',
          name: 'extract_label',
          input: labelWithNulls,
        },
      ],
    })

    const result = await extractLabel(testInput, baseConfig)

    expect(result.label.abv_statement.value).toBeNull()
    expect(result.label.abv_statement.confidence).toBe('low')
    expect(result.label.government_warning.value).toBeNull()
    expect(result.label.government_warning.prefix_all_caps).toBeNull()
    expect(result.label.government_warning.appears_bold).toBeNull()
  })

  // Test 5: Retry logic — multiple low-confidence fields trigger retry when retryEnabled
  it('retries with retryModel when ≥2 fields are low confidence and retryEnabled is true', async () => {
    const lowConfidenceLabel = {
      brand_name: { value: 'Unknown', confidence: 'low' },
      class_type: { value: null, confidence: 'low' },
      abv_statement: { value: null, confidence: 'low' },
      net_contents: { value: '750 mL', confidence: 'medium' },
      government_warning: {
        value: 'WARNING...',
        confidence: 'medium',
        prefix_all_caps: null,
        appears_bold: null,
      },
    }

    const retryLabel = {
      ...validLabelInput,
      brand_name: { value: 'Better Brand', confidence: 'high' },
    }

    // First call returns low-confidence result, second (retry) returns better result
    mockCreate
      .mockResolvedValueOnce({
        ...validToolUseResponse,
        content: [
          { type: 'tool_use', id: 'toolu_1', name: 'extract_label', input: lowConfidenceLabel },
        ],
      })
      .mockResolvedValueOnce({
        ...validToolUseResponse,
        content: [{ type: 'tool_use', id: 'toolu_2', name: 'extract_label', input: retryLabel }],
      })

    const configWithRetry = { ...baseConfig, retryEnabled: true }
    const result = await extractLabel(testInput, configWithRetry)

    expect(result.usedRetryModel).toBe(true)
    expect(result.label.brand_name.value).toBe('Better Brand')
    // Verify the retry used retryModel
    expect(mockCreate).toHaveBeenCalledTimes(2)
    expect((mockCreate as Mock).mock.calls[1]?.[0]).toMatchObject({ model: 'claude-sonnet-test' })
  })

  // Test 6: No retry when retryEnabled is false, even with many low-confidence fields
  it('does not retry when retryEnabled is false, even with low-confidence fields', async () => {
    const lowConfidenceLabel = {
      brand_name: { value: null, confidence: 'low' },
      class_type: { value: null, confidence: 'low' },
      abv_statement: { value: null, confidence: 'low' },
      net_contents: { value: null, confidence: 'low' },
      government_warning: {
        value: null,
        confidence: 'low',
        prefix_all_caps: null,
        appears_bold: null,
      },
    }

    mockCreate.mockResolvedValueOnce({
      ...validToolUseResponse,
      content: [
        { type: 'tool_use', id: 'toolu_noretry', name: 'extract_label', input: lowConfidenceLabel },
      ],
    })

    const result = await extractLabel(testInput, { ...baseConfig, retryEnabled: false })

    expect(result.usedRetryModel).toBe(false)
    expect(mockCreate).toHaveBeenCalledTimes(1)
  })

  // Test 7: Unexpected tool name in response throws
  it('throws when tool_use block has unexpected tool name', async () => {
    mockCreate.mockResolvedValueOnce({
      content: [
        {
          type: 'tool_use',
          id: 'toolu_bad',
          name: 'wrong_tool',
          input: validLabelInput,
        },
      ],
      stop_reason: 'tool_use',
    })

    await expect(extractLabel(testInput, baseConfig)).rejects.toThrow(
      'Unexpected tool name in response: wrong_tool',
    )
  })

  // Test 8: First call uses config.model, not retryModel
  it('calls the API with config.model and temperature 0', async () => {
    mockCreate.mockResolvedValueOnce(validToolUseResponse)

    await extractLabel(testInput, baseConfig)

    expect(mockCreate).toHaveBeenCalledOnce()
    expect((mockCreate as Mock).mock.calls[0]?.[0]).toMatchObject({
      model: 'claude-haiku-test',
      temperature: 0,
      max_tokens: 512,
    })
  })
})

// ---------------------------------------------------------------------------
// Test 9: resolveConfig throws when API key missing
// ---------------------------------------------------------------------------

describe('resolveConfig', () => {
  it('throws when ANTHROPIC_API_KEY is not set', () => {
    expect(() => resolveConfig({})).toThrow('ANTHROPIC_API_KEY is not set')
  })

  it('returns config with provided API key', () => {
    const config = resolveConfig({ ANTHROPIC_API_KEY: 'my-key' })
    expect(config.apiKey).toBe('my-key')
    expect(config.retryEnabled).toBe(false)
  })
})
