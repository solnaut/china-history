import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FiguresGallery } from '../components/figures/FiguresGallery'
import { journeys } from '../data/journeys'
import { searchHistory } from './search'

const links = { onAsk() {}, onStop() {}, onEra() {}, onEvent() {} }

describe('从全卷检索直达人物行迹', () => {
  it('推荐词“大江东去”打开苏轼行迹的黄州站，而非第一站', () => {
    const hit = searchHistory('大江东去')[0]
    expect(hit?.kind).toBe('原典')
    expect(hit.journey?.figureId).toBe('su-shi')
    const page = renderToStaticMarkup(<FiguresGallery {...links} {...hit.journey}/>)
    expect(page).toContain('<h2>黄州</h2>')
    expect(page).toContain('大江东去，浪淘尽')
    expect(page).toContain('在山河总览查看此站')
  })

  it.each([
    ['朝辞白帝彩云间', '李白仗剑漫游', '白帝城'],
    ['月是故乡明', '杜甫漂泊西南', '秦州'],
  ])('从“%s”进入时，站点展签同时标示所在线路和地名', (query, route, stop) => {
    const hit = searchHistory(query, '原典')[0]
    const page = renderToStaticMarkup(<FiguresGallery {...links} {...hit.journey}/>)
    const annotation = page.match(/<article\b[^>]*>(.*?)<\/article>/s)?.[1]
    expect(annotation).toContain(route)
    expect(annotation).toContain(stop)
  })

  it('繁体、作品名与带标点的词句可找到同一站', () => {
    for (const query of ['大江東去，浪淘盡', '念奴嬌·赤壁懷古', '念奴娇·赤壁怀古']) {
      expect(searchHistory(query, '原典')[0]?.journey).toMatchObject({ journeyId: 'sushi-journey', journeyStop: 5 })
    }
  })

  it('每条路线相同题句只列一次，且能定位到展示该引文的站点', () => {
    for (const route of journeys) {
      for (const verse of new Set(route.stops.map(stop => stop.verse))) {
        const hits = searchHistory(verse, '原典').filter(hit => hit.journey?.journeyId === route.id && hit.title === verse)
        expect(hits, verse).toHaveLength(1)
        expect(route.stops[hits[0].journey!.journeyStop]?.verse).toBe(verse)
      }
    }
  })

  it('无指定站点的行迹仍从首站开始，普通原典和人物仍按原路径打开', () => {
    const page = renderToStaticMarkup(<FiguresGallery {...links} journeyId="sushi-journey"/>)
    expect(page).toContain('<h2>眉山</h2>')
    expect(searchHistory('寄蜉蝣', '原典')[0].id).toBe('su-huangzhou')
    expect(searchHistory('苏轼', '人物')[0].id).toBe('su-shi')
  })
})
