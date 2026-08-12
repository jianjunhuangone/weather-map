import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const stylePath = resolve(__dirname, '../style.css')

describe('map moving UI chrome budget', () => {
  it('uses body.map-cloud-map-moving to reduce expensive floating chrome while panning', () => {
    const css = readFileSync(stylePath, 'utf8')

    expect(css).toContain('body.map-cloud-map-moving .floating-surface')
    expect(css).toContain('backdrop-filter: none !important')
    expect(css).toContain('box-shadow: none !important')
    expect(css).toContain('body.map-cloud-map-moving .timeline-control')
    expect(css).toContain('body.map-cloud-map-moving .legend-panel')
    expect(css).toContain('body.map-cloud-map-moving .settings-panel')
    expect(css).toContain('body.map-cloud-map-moving .search-zone')
    expect(css).toContain('body.map-cloud-map-moving .bottom-weather-detail')
    expect(css).toContain('visibility: hidden')
    expect(css).toContain('opacity: 0')
    expect(css).toContain('pointer-events: none')
    expect(css).toContain('transition: none !important')
    expect(css).toContain('animation: none !important')
  })

  it('keeps the desktop status chip wide enough for Chinese layer status text', () => {
    const css = readFileSync(stylePath, 'utf8')

    expect(css).toContain('.status-chip')
    expect(css).toContain('width: max-content')
    expect(css).toContain('max-width: min(560px, calc(100vw - 540px))')
    expect(css).toContain('white-space: nowrap')
    expect(css).toContain('text-overflow: ellipsis')
    expect(css).toContain('letter-spacing: 0')
  })

  it('fixes point forecast detail to the lower-left desktop map area above the timeline', () => {
    const css = readFileSync(stylePath, 'utf8')
    const bottomDetailBlock = css.match(/\.bottom-weather-detail\s*\{[^}]*\}/)?.[0] ?? ''
    const timelineBlock = css.match(/\.timeline-control\s*\{[^}]*\}/)?.[0] ?? ''
    const legendAvoidanceBlock = css.match(/\.app-shell:has\(\.bottom-weather-detail\) \.legend-panel\s*\{[^}]*\}/)?.[0] ?? ''

    expect(bottomDetailBlock).toContain('position: fixed')
    expect(bottomDetailBlock).toContain('bottom: 146px')
    expect(bottomDetailBlock).toContain('left: 24px')
    expect(bottomDetailBlock).toContain('transform: none')
    expect(bottomDetailBlock).not.toContain('translateX(-50%)')
    expect(timelineBlock).toContain('bottom: 0')
    expect(legendAvoidanceBlock).toContain('bottom: 478px')
  })

  it('slightly enlarges the desktop lower-left forecast detail without moving it into the timeline', () => {
    const css = readFileSync(stylePath, 'utf8')
    const bottomDetailBlock = css.match(/\.bottom-weather-detail\s*\{[^}]*\}/)?.[0] ?? ''

    expect(bottomDetailBlock).toContain('width: min(620px, calc(100vw - 760px))')
    expect(bottomDetailBlock).toContain('min-width: 500px')
    expect(bottomDetailBlock).toContain('bottom: 146px')
  })
})
