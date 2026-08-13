// @vitest-environment jsdom
import { createApp, createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import LayerRail from './LayerRail.vue'

describe('LayerRail', () => {
  it('renders a Windy-like vertical rail with circular layer icons', async () => {
    const html = await renderToString(createSSRApp(LayerRail, { activeLayer: 'radar' }))

    expect(html).toContain('气象雷达图层，公开降水雷达瓦片')
    expect(html).toContain('卫星图层，近实时卫星云图瓦片')
    expect(html).toContain('风场颜色场，单位m/s')
    expect(html).toContain('降雨颜色场，单位mm/h')
    expect(html).toContain('lucide-cloud-rain')
    expect(html).toContain('温度冷暖色场，单位°C，低温冷色，高温暖色')
    expect(html).toContain('云量颜色场，单位%')
    expect(html).toContain('lucide-cloudy')
    expect(html).toContain('气压颜色场，单位hPa，可配合等压线')
    expect(html).toContain('波浪图层，公开海浪预报')
    expect(html).toContain('气象雷达</span>')
    expect(html).toContain('海浪</span>')
    expect(html).toContain('class="icon-disk"')
    expect(html).toContain('aria-pressed="true"')
    expect(html).not.toContain('雷达图层暂不可用')
    expect(html).not.toContain('卫星图层暂不可用')
  })

  it('does not render unimplemented screenshot layers', async () => {
    const html = await renderToString(createSSRApp(LayerRail, { activeLayer: 'waves' }))

    for (const label of ['雷暴', '飓风跟踪器', '降雨量', '更多图层', '海拔']) {
      expect(html).not.toContain(label)
    }
    expect(html).not.toContain('3D')
  })

  it('emits selected ids for implemented layer buttons', () => {
    const selected: string[] = []
    const host = document.createElement('div')
    document.body.appendChild(host)

    const app = createApp(LayerRail, {
      activeLayer: 'wind',
      onSelectLayer: (layer: string) => selected.push(layer),
    })

    app.mount(host)

    const wavesButton = findButton(host, '海浪')
    const satelliteButton = findButton(host, '卫星')
    const pressureButton = findButton(host, '气压')
    const radarButton = findButton(host, '气象雷达')

    wavesButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    satelliteButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    pressureButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    radarButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(selected).toEqual(['waves', 'satellite', 'pressure', 'radar'])

    app.unmount()
    host.remove()
  })
})

function findButton(host: HTMLElement, label: string): HTMLButtonElement | undefined {
  return Array.from(host.querySelectorAll('button')).find((button) => button.textContent?.includes(label))
}
