import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchJson } from './http'

describe('fetchJson', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('does not call fetch when the caller signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const fetchSpy = vi.fn()

    vi.stubGlobal('fetch', fetchSpy)

    await expect(fetchJson('https://example.test/weather.json', { signal: controller.signal })).rejects.toThrow(
      'Request aborted',
    )
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('retries transient fetch failures before returning JSON', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('temporary network failure'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true }),
      })

    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchJson('https://example.test/weather.json', { retries: 1 })).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
