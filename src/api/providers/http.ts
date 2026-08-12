export interface FetchJsonOptions {
  signal?: AbortSignal
  timeoutMs?: number
  retries?: number
}

export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const retries = options.retries ?? 1
  let lastError: unknown

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController()
    let timedOut = false
    const timeoutId = globalThis.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, options.timeoutMs ?? 8000)
    const abortRelay = () => controller.abort()

    try {
      if (options.signal?.aborted) throw new Error('Request aborted')
      options.signal?.addEventListener('abort', abortRelay, { once: true })
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok) throw new Error(`HTTP ${response.status} while fetching ${url}`)
      return (await response.json()) as T
    } catch (error) {
      lastError = timedOut ? new Error(`Request timed out after ${options.timeoutMs ?? 8000}ms: ${url}`) : error
      if (options.signal?.aborted) break
    } finally {
      globalThis.clearTimeout(timeoutId)
      options.signal?.removeEventListener('abort', abortRelay)
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Network request failed')
}
