import { describe, expect, it } from 'vitest'
import { togglePlayback } from './timelinePlayback'

describe('五千年长河播放', () => {
  it('首次播放从夏开始', () => {
    expect(togglePlayback('idle')).toEqual({ state: 'playing', restartAt: 'xia' })
  })

  it('暂停和继续都不跳转朝代', () => {
    const paused = togglePlayback('playing')
    expect(paused).toEqual({ state: 'paused' })
    expect(togglePlayback(paused.state)).toEqual({ state: 'playing' })
  })

  it('播完后重播才回到开头', () => {
    expect(togglePlayback('finished')).toEqual({ state: 'playing', restartAt: 'xia' })
  })
})
