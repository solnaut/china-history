import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Duet759 } from './Duet759'
import { cards, duetStart, playTurn, stations, type Turn } from './duet759Model'
import { JourneyMapView } from './JourneyMapView'

const links = { onRoute() {}, onStop() {}, onEra() {} }
function journey(routeId: string, initialStop = 0) {
  return renderToStaticMarkup(<JourneyMapView {...links} routeId={routeId} initialStop={initialStop}/>)
}

describe('759 年小展入口', () => {
  it.each([['libai-journey', 5, '白帝城'], ['dufu-journey', 1, '秦州']] as const)(
    '%s 可从检索直达的站点开启小展，也保留总览和回放路径', (routeId, index, place) => {
      const html = journey(routeId, index)
      expect(html).toContain('<h2>' + place + '</h2>')
      expect(html).toContain('同看 759 年')
      expect(html).toContain('在山河总览查看此站')
      expect(html).toContain('播放行迹')
    })
  it('苏轼行迹不会出现李杜配对入口', () => {
    const html = journey('sushi-journey', 5)
    expect(html).toContain('<h2>黄州</h2>')
    expect(html).not.toContain('同看 759 年')
  })
})

function play(...turns: Turn[]) {
  return turns.reduce(playTurn, duetStart)
}
const li = { type: 'poem', id: 'libai' } as const
const du = { type: 'poem', id: 'dufu' } as const
const baidi = { type: 'place', name: '白帝城' } as const
const qin = { type: 'place', name: '秦州' } as const
const tonggu = { type: 'place', name: '同谷' } as const

describe('759 年展签配对', () => {
  it('两句诗来自对应站点，同谷保留为第三站而非第三道题', () => {
    expect(cards.map(card => [card.name, card.stop.name, card.stop.verse])).toEqual([
      ['李白', '白帝城', '朝辞白帝彩云间（《早发白帝城》）'],
      ['杜甫', '秦州', '露从今夜白，月是故乡明（《月夜忆舍弟》）'],
    ])
    expect(stations.map(stop => stop.name).sort()).toEqual(['白帝城','秦州','同谷'].sort())
    expect(stations.every(stop => stop.year === 759)).toBe(true)
  })
  it('地图上的站点和诗笺使用原生按钮，明确这是展签而非写作地点判断', () => {
    const html = renderToStaticMarkup(<Duet759 close={() => {}} onStop={() => {}}/>)
    expect(html).toContain('展签配对')
    expect(html).toContain('写作时间或地点')
    expect(html).toContain('查看全部')
    expect(html).toContain('返回原站')
    expect(html.match(/<button[^>]*aria-label="地名 · /g)).toHaveLength(3)
    expect(html.match(/<button[^>]*aria-label="诗笺 · /g)).toHaveLength(2)
  })
  it('两种顺序都能完成；一张配好后另一张自动选中', () => {
    expect(play(li, baidi)).toMatchObject({ matched: ['libai'], selected: 'dufu', reading: false })
    expect(play(li, baidi, qin)).toMatchObject({ matched: ['libai','dufu'], reading: true })
    expect(play(du, qin, baidi)).toMatchObject({ matched: ['dufu','libai'], reading: true })
  })
  it('可撤销选中，误点、重复点和同谷不增加配对数', () => {
    expect(play(li, li, baidi).matched).toHaveLength(0)
    expect(play(du, baidi, tonggu)).toMatchObject({ matched: [], selected: 'dufu', reading: false })
    expect(play(du, tonggu).message).toContain('同谷')
    expect(play(li, baidi, li, baidi)).toMatchObject({ matched: ['libai'], reading: false })
    expect(play(du, baidi, qin, baidi).reading).toBe(true)
  })
  it('查看全部不算答对，重玩清空选择和提示', () => {
    expect(play({type:'read'})).toMatchObject({ matched: [], reading: true })
    expect(play(li, baidi, {type:'read'}, qin).matched).toEqual(['libai'])
    expect(play(li, baidi, qin, {type:'restart'})).toEqual(duetStart)
  })
})
