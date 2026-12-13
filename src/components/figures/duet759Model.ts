import { figureById, journeys } from '../../data/figures'

export const duetRoutes = ['libai-journey', 'dufu-journey'] as const
const li = journeys.find(route => route.id === duetRoutes[0])!
const du = journeys.find(route => route.id === duetRoutes[1])!

// Pair exhibition labels, not composition dates. 同谷 has the route's shared epigraph.
export const meeting = li.stops.find(stop => stop.year === 744 && stop.name === '洛阳')!
export const tonggu = du.stops.find(stop => stop.year === 759 && stop.name === '同谷')!
export const cards = [
  { id: 'libai', name: figureById.libai.name, stop: li.stops.find(stop => stop.year === 759 && stop.name === '白帝城')! },
  { id: 'dufu', name: figureById.dufu.name, stop: du.stops.find(stop => stop.year === 759 && stop.name === '秦州')! },
] as const
export const stations = [cards[1].stop, tonggu, cards[0].stop]

type Poet = typeof cards[number]['id']
export type Turn =
  | { type: 'poem'; id: Poet }
  | { type: 'place'; name: string }
  | { type: 'read' }
  | { type: 'restart' }
interface Pairing {
  selected?: Poet
  matched: Poet[]
  reading: boolean
  message: string
}

export const duetStart: Pairing = {
  matched: [], reading: false, message: '选一张诗笺，再点图上的地名。点回诗笺可以取消选择。',
}

export function playTurn(state: Pairing, turn: Turn): Pairing {
  if (turn.type === 'restart') return duetStart
  if (state.reading) return state
  if (turn.type === 'read') return { ...state, reading: true }
  if (turn.type === 'poem') {
    if (state.matched.includes(turn.id)) return state
    const selected = turn.id === state.selected ? undefined : turn.id
    const card = cards.find(item => item.id === selected)
    return { ...state, selected, message: card ? '已选' + card.name + '，请选择地名。' : '已取消，重新选一张诗笺吧。' }
  }
  const site = stations.find(stop => stop.name === turn.name)
  if (!site) return state
  if (site === tonggu) return { ...state, message: '同谷是杜甫同年的另一站，不用配诗。' + site.note }
  const card = cards.find(item => item.id === state.selected)
  if (!card) return { ...state, message: '请先选一张诗笺。' }
  if (site !== card.stop) return { ...state, message: site.name + '站记：' + site.note + ' 再试一个地名。' }
  const matched = [...state.matched, card.id]
  const next = cards.find(item => !matched.includes(item.id))
  return {
    matched, selected: next?.id, reading: !next,
    message: next ? card.name + ' · ' + site.name + '，配对成功。已选' + next.name + '，请继续点地名。' : '两张诗笺都已归位。',
  }
}
