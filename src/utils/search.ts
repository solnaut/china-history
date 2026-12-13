import { eras } from '../data/eras'
import { events } from '../data/events'
import { figures, journeys } from '../data/figures'
import { places } from '../data/geography'

export type SearchKind = '朝代' | '事件' | '人物' | '地名' | '原典'
export interface SearchResult {
  kind:SearchKind; id:string; title:string; note:string
  journey?: { journeyId:string; journeyStop:number; figureId:string }
}
const index: (SearchResult & { extra:string })[] = [
  ...eras.map(era=>({kind:'朝代' as const,id:era.id,title:era.name,note:era.tagline,extra:era.capitals.map(capital=>capital.name).join(' ')+' '+era.color.name})),
  ...events.map(event=>({kind:'事件' as const,id:event.id,title:event.title,note:event.highlight,extra:[event.ancientPlace,event.modernPlace,event.year,event.category].join(' ')})),
  ...figures.map(figure=>({kind:'人物' as const,id:figure.id,title:figure.name,note:figure.highlight,extra:[figure.courtesy,figure.work,figure.life,figure.tags.join(' ')].join(' ')})),
  ...places.map(place=>({kind:'地名' as const,id:place.id,title:place.name,note:place.aliases.slice(0,4).join(' · '),extra:place.aliases.join(' ')})),
  ...events.map(event=>({kind:'原典' as const,id:event.id,title:event.quote.text,note:event.quote.source,extra:event.quote.meaning+' '+event.title})),
  ...eras.map(era=>({kind:'原典' as const,id:era.id,title:era.verse.text,note:era.verse.source,extra:era.verse.meaning+' '+era.name})),
  ...journeys.flatMap(route=>{
    // 多站共用的题句只列一次，定位到该路线第一个展示它的站点。
    const seen=new Set<string>()
    return route.stops.flatMap((stop,journeyStop)=>{
      if(seen.has(stop.verse)) return []
      seen.add(stop.verse)
      return [{
        kind:'原典' as const,id:'journey:'+route.id+':'+journeyStop,title:stop.verse,
        note:'行迹 · '+route.title+' · 第'+(journeyStop+1)+'站 '+stop.name,extra:'',
        journey:{journeyId:route.id,journeyStop,figureId:route.figureIds[0]},
      }]
    })
  }),
]
const traditional: Record<string,string> = {長:'长',漢:'汉',國:'国',關:'关',陽:'阳',蘇:'苏',軾:'轼',諸:'诸',張:'张',遷:'迁',臨:'临',淵:'渊',經:'经',戰:'战',發:'发',鄭:'郑',書:'书',詩:'诗',運:'运',寶:'宝',體:'体',萬:'万',黃:'黄',門:'门',東:'东',風:'风',雲:'云',龍:'龙',軍:'军',飛:'飞',夢:'梦',應:'应',兩:'两',晉:'晋',盡:'尽',嬌:'娇',懷:'怀'}
function norm(value: string) {
  return [...value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')].map(char=>traditional[char]??char).join('')
}
function score(query:string, field:string) {
  if (field===query) return 100
  if (field.startsWith(query)) return 80
  if (field.includes(query)) return 65
  if (query.length<2) return 0
  let index = 0
  let first = -1
  for (let position=0;position<field.length;position++) {
    if (field[position]!==query[index]) continue
    if (first===-1) first=position
    if (++index===query.length) return Math.max(0,43-(position-first-query.length+1)*3)
  }
  return 0
}
const searchable = index.map(item=>({item,title:norm(item.title),detail:norm(item.note+' '+item.extra)}))
export function searchHistory(value:string,kind?:SearchKind):SearchResult[] {
  const query=norm(value)
  if (!query) return []
  return searchable.filter(({item})=>!kind||item.kind===kind)
    .map(({item,title,detail})=>({item,score:Math.max(score(query,title),score(query,detail)*0.55)}))
    .filter(result=>result.score>15).sort((a,b)=>b.score-a.score).slice(0,30).map(result=>result.item)
}

