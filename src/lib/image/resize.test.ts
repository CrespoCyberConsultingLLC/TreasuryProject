import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { resizeToJpeg, MAX_DIMENSION } from './resize'

// ---------------------------------------------------------------------------
// Browser API mocks — node environment has no Image, canvas, or URL.*
// ---------------------------------------------------------------------------

const FAKE_OBJECT_URL = 'blob:fake-url'
const FAKE_DATA_URL = 'data:image/jpeg;base64,/9j/FAKEBASE64DATA=='
const FAKE_BASE64 = '/9j/FAKEBASE64DATA=='

function makeFile(type: string, name = 'test.jpg'): File {
  return new File(['fake-image-content'], name, { type })
}

// Build a canvas mock object. We capture width/height via plain writable props.
function makeMockCanvas(dataUrl = FAKE_DATA_URL) {
  const ctx = { drawImage: vi.fn() }
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toDataURL: vi.fn(() => dataUrl),
    _ctx: ctx,
  }
  return canvas
}

// Install an Image constructor that fires onload after a microtask.
function installImageMock(naturalWidth: number, naturalHeight: number) {
  function ImageCtor(this: Record<string, unknown>) {
    this.naturalWidth = naturalWidth
    this.naturalHeight = naturalHeight
    this.onload = null
    this.onerror = null
    Object.defineProperty(this, 'src', {
      set: (_url: string) => {
        Promise.resolve().then(() => {
          if (typeof this.onload === 'function') {
            ;(this.onload as () => void)()
          }
        })
      },
      configurable: true,
    })
  }
  vi.stubGlobal('Image', ImageCtor)
}

// Install an Image constructor that fires onerror after a microtask.
function installImageErrorMock() {
  function ImageCtor(this: Record<string, unknown>) {
    this.naturalWidth = 0
    this.naturalHeight = 0
    this.onload = null
    this.onerror = null
    Object.defineProperty(this, 'src', {
      set: (_url: string) => {
        Promise.resolve().then(() => {
          if (typeof this.onerror === 'function') {
            ;(this.onerror as () => void)()
          }
        })
      },
      configurable: true,
    })
  }
  vi.stubGlobal('Image', ImageCtor)
}

// Install a document stub with createElement that returns our canvas mock.
function installDocumentMock(canvas: ReturnType<typeof makeMockCanvas>) {
  vi.stubGlobal('document', {
    createElement: (tag: string) => {
      if (tag === 'canvas') return canvas
      throw new Error(`Unexpected createElement('${tag}')`)
    },
  })
}

beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => FAKE_OBJECT_URL),
    revokeObjectURL: vi.fn(),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('resizeToJpeg', () => {
  it('rejects non-image MIME type (application/pdf)', async () => {
    const file = makeFile('application/pdf', 'doc.pdf')
    await expect(resizeToJpeg(file)).rejects.toThrow('Unsupported image type')
  })

  it('rejects SVG files', async () => {
    const file = makeFile('image/svg+xml', 'icon.svg')
    await expect(resizeToJpeg(file)).rejects.toThrow('Unsupported image type')
  })

  it('processes a valid JPEG and returns base64 + mediaType', async () => {
    installImageMock(800, 600)
    const canvas = makeMockCanvas()
    installDocumentMock(canvas)

    const file = makeFile('image/jpeg')
    const result = await resizeToJpeg(file)

    expect(result.mediaType).toBe('image/jpeg')
    expect(result.base64).toBe(FAKE_BASE64)
    expect(typeof result.byteLength).toBe('number')
    expect(result.byteLength).toBeGreaterThan(0)
  })

  it('scales down a large image so neither dimension exceeds MAX_DIMENSION', async () => {
    const W = 3136
    const H = 2352 // ratio 4:3, longer side W
    installImageMock(W, H)
    const canvas = makeMockCanvas()
    installDocumentMock(canvas)

    await resizeToJpeg(makeFile('image/jpeg'))

    const expectedW = MAX_DIMENSION
    const expectedH = Math.round(H * (MAX_DIMENSION / W))
    expect(canvas.width).toBe(expectedW)
    expect(canvas.height).toBe(expectedH)
    expect(canvas.width).toBeLessThanOrEqual(MAX_DIMENSION)
    expect(canvas.height).toBeLessThanOrEqual(MAX_DIMENSION)
  })

  it('does not upscale a small image', async () => {
    const W = 400
    const H = 300
    installImageMock(W, H)
    const canvas = makeMockCanvas()
    installDocumentMock(canvas)

    await resizeToJpeg(makeFile('image/png'))

    expect(canvas.width).toBe(W)
    expect(canvas.height).toBe(H)
  })

  it('calls URL.revokeObjectURL after processing', async () => {
    installImageMock(100, 100)
    installDocumentMock(makeMockCanvas())

    await resizeToJpeg(makeFile('image/webp'))

    expect(URL.revokeObjectURL as ReturnType<typeof vi.fn>).toHaveBeenCalledWith(FAKE_OBJECT_URL)
  })

  it('calls URL.revokeObjectURL even when image load fails', async () => {
    installImageErrorMock()
    // No canvas needed — error fires before canvas is used

    const file = makeFile('image/jpeg')
    await expect(resizeToJpeg(file)).rejects.toThrow('Failed to load image')
    expect(URL.revokeObjectURL as ReturnType<typeof vi.fn>).toHaveBeenCalledWith(FAKE_OBJECT_URL)
  })

  it('calculates byteLength from base64 padding correctly', async () => {
    // 'AAAA==' → length 6, floor(6*3/4)=4, 2 padding chars → byteLength = 4 - 2 = 2
    const dataUrlWith2Padding = 'data:image/jpeg;base64,AAAA=='
    installImageMock(100, 100)
    installDocumentMock(makeMockCanvas(dataUrlWith2Padding))

    const result = await resizeToJpeg(makeFile('image/jpeg'))
    expect(result.byteLength).toBe(2)
  })
})
