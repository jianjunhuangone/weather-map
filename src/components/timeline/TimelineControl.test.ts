import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import TimelineControl from './TimelineControl.vue'

describe('TimelineControl', () => {
  it('shows a compact Chinese status for discrete hourly frames', async () => {
    const frames = [
      '2026-08-10T00:00:00.000Z',
      '2026-08-10T03:00:00.000Z',
      '2026-08-10T06:00:00.000Z',
    ]

    const html = await renderToString(createSSRApp(TimelineControl, {
      frames,
      activeTime: frames[1],
      isPlaying: false,
      speed: 'normal',
    }))

    expect(html).toContain('预报时间轴')
    expect(html).toContain('3个离散小时帧')
    expect(html).toContain('播放速度：正常')
  })
})
