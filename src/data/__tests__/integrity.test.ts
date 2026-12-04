import { describe, expect, it } from 'vitest'
import { dailyLife, prices, ranks } from '../dailyLife'
import { eras, eraById } from '../eras'
import { eventById, events } from '../events'
import { figureById, figures, journeys } from '../figures'
import { placeById, places, riverForYear, routes, yellowRivers } from '../geography'
import { compass, identities, scenarios } from '../interactive'
import { diagrams, inventions, schools } from '../topics'
import { diagramExhibits } from '../../components/matrix/InteractiveDiagrams'
import { journeyProjection } from '../../components/figures/JourneyMapView'
import { priceMeasures } from '../../utils/exhibitCalculations'
import { eraIds, type Coordinates } from '../../types/history'
import { searchHistory } from '../../utils/search'

const distinct = (ids:string[]) => expect(new Set(ids).size).toBe(ids.length)
const location = ([lon,lat]:Coordinates, eastAsia=false) => {
  expect(Number.isFinite(lon)&&Number.isFinite(lat)).toBe(true)
  expect(lon).toBeGreaterThanOrEqual(eastAsia?73:-180)
  expect(lon).toBeLessThanOrEqual(eastAsia?135:180)
  expect(lat).toBeGreaterThanOrEqual(eastAsia?18:-90)
  expect(lat).toBeLessThanOrEqual(eastAsia?54:90)
}
describe('中国通史知识库',()=>{
  it('二十个时期依次贯通，边界闭合，河道前序可解析',()=>{
    expect(eras.map(era=>era.id)).toEqual([...eraIds])
    expect([eras[0].start,eras.at(-1)?.end]).toEqual([-2070,2026])
    const tracks=eras.flatMap(era=>era.branches)
    distinct(tracks.map(track=>track.id))
    const trackIds=new Set(tracks.map(track=>track.id))
    for (const [i,era] of eras.entries()) {
      if(i>0) expect(era.start).toBeGreaterThan(eras[i-1].start)
      expect(era.end).toBeGreaterThan(era.start)
      expect(era.mapYear).toBeGreaterThanOrEqual(era.start)
      expect(era.mapYear).toBeLessThanOrEqual(era.end)
      expect(era.territories.length).toBeGreaterThan(0)
      expect(era.branches.length).toBeGreaterThan(0)
      expect(era.capitals.length).toBeGreaterThan(0)
      expect(era.figureIds.every(id=>figureById[id])).toBe(true)
      expect(yellowRivers[era.yellowRiver]).toBeDefined()
      for (const territory of era.territories) {
        expect(territory.outline.length).toBeGreaterThanOrEqual(5)
        expect(territory.outline.at(-1)).toEqual(territory.outline[0])
        territory.outline.forEach(point=>location(point,true))
        location(territory.label,true)
      }
      for (const track of era.branches) {
        expect(track.start).toBeLessThan(track.end)
        expect(track.from.every(id=>id!==track.id&&trackIds.has(id))).toBe(true)
      }
    }
    expect(eraById['warring-states'].territories).toHaveLength(7)
    for (const id of ['spring-autumn','warring-states','three-kingdoms','jin-sixteen','northern-southern','five-dynasties','northern-song','southern-song'] as const) {
      expect(eraById[id].branches.length).toBeGreaterThanOrEqual(3)
      expect(eraById[id].territories.length).toBeGreaterThanOrEqual(2)
    }
  })
  it('纪事规模、叙事、原典、视角、坐标及双向因果引用完整',()=>{
    expect(events.length).toBeGreaterThanOrEqual(110)
    distinct(events.map(event=>event.id))
    const diagramIds=new Set(diagrams.map(diagram=>diagram.id))
    const lengthErrors=events.filter(event=>event.narrative.length<120||event.narrative.length>220)
      .map(event=>[event.id,event.narrative.length])
    expect(lengthErrors).toEqual([])
    for (const era of eras) expect(events.filter(event=>event.eraId===era.id).length).toBeGreaterThanOrEqual(5)
    for (const event of events) {
      expect(Number.isInteger(event.year)&&event.year!==0).toBe(true)
      expect(event.year, event.id).toBeGreaterThanOrEqual(eraById[event.eraId].start)
      expect(event.year, event.id).toBeLessThanOrEqual(eraById[event.eraId].end+1)
      expect([event.title,event.category,event.highlight,event.ancientPlace,event.modernPlace,...Object.values(event.quote)].every(Boolean),event.id).toBe(true)
      expect([1,2,3]).toContain(event.importance)
      expect(event.perspectives.length).toBeGreaterThanOrEqual(2)
      expect(event.perspectives.length).toBeLessThanOrEqual(3)
      expect(event.perspectives.every(voice=>voice.role&&voice.text),event.id).toBe(true)
      expect(event.world.year).toBeTypeOf('number')
      expect(event.world.title).toBeTruthy()
      location(event.coords)
      distinct(event.causes)
      distinct(event.effects)
      expect(event.causes.length+event.effects.length,event.id).toBeGreaterThan(0)
      expect(event.causes.every(id=>id!==event.id&&eventById[id]?.effects.includes(event.id)&&eventById[id].year<=event.year),event.id).toBe(true)
      expect(event.effects.every(id=>id!==event.id&&eventById[id]?.causes.includes(event.id)&&eventById[id].year>=event.year),event.id).toBe(true)
      expect(event.figureIds.every(id=>figureById[id]),event.id).toBe(true)
      expect(event.placeIds.every(id=>placeById[id]),event.id).toBe(true)
      if(event.diagramId) expect(diagramIds.has(event.diagramId)).toBe(true)
    }
  })
  it('人物、行迹、名城、河流与线路完整',()=>{
    expect(figures).toHaveLength(68)
    expect(new Set(figures.flatMap(figure=>figure.relations.map(edge=>edge.type)))).toEqual(new Set(['师承','政敌','君臣','知己','文脉','亲族']))
    expect(journeys).toHaveLength(12)
    expect(places.length).toBeGreaterThanOrEqual(28)
    distinct(figures.map(figure=>figure.id))
    distinct(journeys.map(journey=>journey.id))
    distinct(places.map(place=>place.id))
    for (const figure of figures) {
      expect(eraById[figure.eraId]).toBeDefined()
      expect([figure.life,figure.courtesy,figure.highlight,figure.work,...figure.tags].every(Boolean)).toBe(true)
      expect(figure.relations.length).toBeGreaterThan(0)
      expect(figure.relations.every(edge=>edge.targetId!==figure.id&&figureById[edge.targetId])).toBe(true)
    }
    for (const journey of journeys) {
      const project = journeyProjection(journey)
      expect(journey.stops.length).toBeGreaterThanOrEqual(5)
      expect(journey.stops.length).toBeLessThanOrEqual(8)
      expect(journey.figureIds.every(id=>figureById[id])).toBe(true)
      for (const [i,stop] of journey.stops.entries()) {
        location(stop.coords)
        const [x,y]=project(stop.coords)!
        expect(x,journey.id).toBeGreaterThan(30)
        expect(x,journey.id).toBeLessThan(750)
        expect(y,journey.id).toBeGreaterThan(30)
        expect(y,journey.id).toBeLessThan(410)
        expect([stop.name,stop.note,stop.verse].every(Boolean)).toBe(true)
        if(i>0) expect(stop.year).toBeGreaterThanOrEqual(journey.stops[i-1].year)
      }
    }
    for (const place of places) {
      location(place.coords,true)
      expect(place.history.length).toBeGreaterThanOrEqual(4)
      expect(place.history.length).toBeLessThanOrEqual(6)
      expect(place.history.every(entry=>entry.era&&entry.name&&entry.level&&entry.note)).toBe(true)
    }
    expect(routes.length).toBeGreaterThanOrEqual(6)
    routes.forEach(route=>{expect(route.coords.length).toBeGreaterThan(4);route.coords.forEach(point=>location(point))})
    expect([riverForYear(1127),riverForYear(1128),riverForYear(1855)]).toEqual(['north-ancient','south-huai','modern'])
  })
  it('生活档案、主题树、微图解、抉择与题库齐全',()=>{
    expect(dailyLife).toHaveLength(10)
    expect(prices).toHaveLength(priceMeasures.length)
    expect(ranks.length).toBeGreaterThan(0)
    expect(inventions).toHaveLength(21)
    expect(schools).toHaveLength(16)
    expect(diagrams).toHaveLength(8)
    expect(Object.keys(diagramExhibits).sort()).toEqual(diagrams.map(item=>item.id).sort())
    expect(new Set(Object.values(diagramExhibits).map(item=>item.view)).size).toBe(8)
    expect(Object.values(diagramExhibits).every(item=>item.source.includes('《'))).toBe(true)
    expect(scenarios).toHaveLength(12)
    expect(identities).toHaveLength(10)
    expect(compass).toHaveLength(36)
    for (const archive of dailyLife) {
      expect([archive.name,archive.food,archive.dress,archive.home,archive.travel,archive.custom].every(Boolean)).toBe(true)
      expect(archive.eraIds.every(id=>eraById[id])).toBe(true)
    }
    for (const tree of [inventions,schools]) {
      distinct(tree.map(node=>node.id))
      expect(tree.every(node=>node.note&&node.previous.every(id=>id!==node.id&&tree.some(other=>other.id===id)))).toBe(true)
    }
    expect(diagrams.every(diagram=>diagram.labels.length>2&&diagram.note)).toBe(true)
    expect(prices.every(price=>Object.values(price).every(Boolean))).toBe(true)
    expect(ranks.every(ladder=>ladder.offices.length>=3&&ladder.offices.every(office=>Object.values(office).every(Boolean)))).toBe(true)
    expect(identities.every(card=>dailyLife.some(archive=>archive.id===card.lifeId)&&Object.values(card).every(Boolean))).toBe(true)
    for (const scenario of scenarios) {
      expect(eventById[scenario.eventId].eraId).toBe(scenario.eraId)
      expect(scenario.choices.length).toBeGreaterThanOrEqual(2)
      expect(scenario.choices.length).toBeLessThanOrEqual(3)
      expect(scenario.choices.every(choice=>Object.values(choice).every(Boolean))).toBe(true)
    }
    distinct(compass.map(question=>question.id))
    for (const question of compass) {
      expect(question.answer).toBe(question.china.year===question.world.year?'同年':question.china.year<question.world.year?'中国先':'域外先')
    }
  })
  it('搜索覆盖繁简地名、模糊事件、原典、人物与朝代',()=>{
    expect(searchHistory('長安','地名')[0].id).toBe('xian')
    expect(searchHistory('安史乱','事件')[0].id).toBe('an-lushan')
    expect(searchHistory('寄蜉蝣','原典')[0].id).toBe('su-huangzhou')
    expect(searchHistory('蘇軾','人物')[0].id).toBe('su-shi')
    expect(searchHistory('兩晉','朝代')[0].id).toBe('jin-sixteen')
    expect(searchHistory('北宋','朝代')[0].id).toBe('northern-song')
  })
})

