import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const componentRoot = fileURLToPath(new URL('.', import.meta.url))
const sourceRoot = resolve(dirname(componentRoot))
const mojibakePattern =
  /姘|娴|闆|椋|鍥|鐡|鍔犺|璺|癈|閸|掳|棰|绮|绛|宸|鍏|鏆|妯|楂|灞|褰|鐘|闈|畼|洿|杩|閫|瀹|堜|涔|浣|钃|姗|闄|浜|噺|帇|満|鐐|嚮/

describe('component Chinese copy', () => {
  it('does not contain common mojibake remnants in component files', () => {
    const offenders = [
      ...collectComponentFiles(componentRoot),
      resolve(sourceRoot, 'App.vue'),
      resolve(sourceRoot, 'style.css'),
    ]
      .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
      .filter(({ text }) => mojibakePattern.test(text))
      .map(({ file }) => file.replace(sourceRoot, 'src'))

    expect(offenders).toEqual([])
  })
})

function collectComponentFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name)
    if (entry.isDirectory()) return collectComponentFiles(fullPath)
    if (entry.name === 'noMojibake.test.ts') return []
    if (entry.isFile() && /\.(vue|test\.ts)$/.test(entry.name)) return [fullPath]
    return []
  })
}
