export const GEMINI_KEY_LS = 'var_odasi_gemini_key'
export const DEFAULT_GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY ?? ''
export const PRIMARY_GEMINI_MODEL = 'gemini-3.8-flash'
export const FALLBACK_GEMINI_MODELS = [
  'gemini-3.8-flash-lite',
  'gemini-3.8-pro',
] as const

const RETRYABLE_STATUSES = new Set([404, 429, 503])
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function getGeminiKey(): string {
  const stored = localStorage.getItem(GEMINI_KEY_LS)
  if (stored === null) {
    localStorage.setItem(GEMINI_KEY_LS, DEFAULT_GEMINI_KEY)
    return DEFAULT_GEMINI_KEY.trim()
  }
  return stored.trim()
}

interface GeminiErrorPayload {
  error?: {
    code?: number
    message?: string
    status?: string
  }
}

async function parseApiError(res: Response): Promise<string> {
  const raw = await res.text()
  try {
    const parsed = JSON.parse(raw) as GeminiErrorPayload
    if (parsed?.error?.message) {
      return `HTTP ${res.status} (${parsed.error.status ?? 'HATA'}): ${parsed.error.message}`
    }
  } catch {
    // JSON değilse ham metni kullan
  }
  return `HTTP ${res.status}: ${raw || res.statusText || 'Bilinmeyen API hatası'}`
}

interface GeminiModelsResponse {
  models?: {
    name?: string
    supportedGenerationMethods?: string[]
  }[]
}

async function discoverFlashModels(trimmedKey: string): Promise<{ models: string[]; error?: string }> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmedKey)}`
    )
    if (!res.ok) {
      const errMsg = await parseApiError(res)
      console.error('Gemini model listesi alınamadı:', errMsg)
      return { models: [], error: errMsg }
    }
    const data = (await res.json()) as GeminiModelsResponse
    const supported = (data.models ?? [])
      .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name!.replace(/^models\//, ''))

    const flashModels = supported.filter((name) => name.toLowerCase().includes('flash'))
    const otherGemini = supported.filter(
      (name) => !name.toLowerCase().includes('flash') && name.toLowerCase().includes('gemini')
    )
    return { models: [...flashModels, ...otherGemini] }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('Gemini model keşif ağ hatası:', err)
    return { models: [], error: msg }
  }
}

async function callGenerateContent(
  trimmedKey: string,
  model: string,
  body: object
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; errorMessage: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(trimmedKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (res.ok) {
    return { ok: true, data: await res.json() }
  }
  const errorMessage = await parseApiError(res)
  console.error(`Gemini API Hatası [${model}]:`, errorMessage)
  return { ok: false, status: res.status, errorMessage }
}

export async function geminiGenerateContent(
  key: string,
  model: string = PRIMARY_GEMINI_MODEL,
  body: object
): Promise<unknown> {
  const trimmedKey = key.trim()
  if (!trimmedKey) {
    throw new Error('Lütfen Ayarlar sekmesinden geçerli bir Gemini API anahtarı girin')
  }

  const tried = new Set<string>()
  const fastQueue = [model, ...FALLBACK_GEMINI_MODELS.filter((m) => m !== model)]
  let lastError = ''

  // 1. Birincil ve hızlı yedek modelleri dene (404 / 429 / 503 durumunda 1 sn bekleyip sıradakine geç)
  for (let i = 0; i < fastQueue.length; i++) {
    const candidate = fastQueue[i]
    tried.add(candidate)

    const attempt = await callGenerateContent(trimmedKey, candidate, body)
    if (attempt.ok) return attempt.data

    lastError = attempt.errorMessage
    if (!RETRYABLE_STATUSES.has(attempt.status)) {
      throw new Error(attempt.errorMessage)
    }

    await delay(1000)
  }

  // 2. Dinamik model keşfi: /v1beta/models üzerinden henüz denenmemiş aktif flash/gemini modellerini dene
  const discovered = await discoverFlashModels(trimmedKey)
  if (discovered.error && discovered.models.length === 0) {
    throw new Error(`${lastError} | Model listesi hatası: ${discovered.error}`)
  }

  for (const candidate of discovered.models) {
    if (tried.has(candidate)) continue
    tried.add(candidate)

    const attempt = await callGenerateContent(trimmedKey, candidate, body)
    if (attempt.ok) return attempt.data

    lastError = attempt.errorMessage
    if (!RETRYABLE_STATUSES.has(attempt.status)) {
      throw new Error(attempt.errorMessage)
    }

    await delay(1000)
  }

  throw new Error(lastError)
}

export function extractText(resp: unknown): string {
  const r = resp as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  return r?.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}
