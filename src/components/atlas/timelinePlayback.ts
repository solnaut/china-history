import { eraIds, type EraId } from '../../types/history'

export const playbackLabels = {
  idle: '播放五千年',
  playing: '暂停',
  paused: '继续播放',
  finished: '重新播放',
} as const
export type TimelinePlayback = keyof typeof playbackLabels

export function togglePlayback(current: TimelinePlayback): { state: 'playing' | 'paused'; restartAt?: EraId } {
  if (current === 'playing') return { state: 'paused' }
  if (current === 'paused') return { state: 'playing' }
  return { state: 'playing', restartAt: eraIds[0] }
}
