import type { Category, EraId, HistoryEvent } from '../../types/history'
import { placeById } from '../geography'
import { worldNear } from '../world'

const categories: Category[] = ['政治','军事','变法','科技','思想','文化','外交','民生']

// Rows keep the quotation, its plain-language gloss, and the two interpretive voices separate.
export function chapter(eraId: EraId, entries: string): HistoryEvent[] {
  return entries.trim().split('\n').map(row => {
    const [id,date,title,classification,location,ancientPlace,figures,highlight,account,quotation,source,meaning,voice1,voice2,diagramId] = row.trim().split('|')
    const year = Number(date.replace('~',''))
    const [category,importance] = classification.split('').map(Number)
    const place = placeById[location]
    const [lon,lat,modern] = location.split(',')
    const perspectives = [voice1,voice2].map(voice => {
      const [role,text] = voice.split('：')
      return {role,text}
    })
    const context = perspectives.map(({role,text}) => '从'+role+'的位置看，'+text).join('')
    return {
      id,year,approximate:date.startsWith('~'),title,eraId,category:categories[category],importance:importance as HistoryEvent['importance'],
      coords:place?.coords ?? [Number(lon),Number(lat)], ancientPlace,modernPlace:place?.name ?? modern,
      placeIds:place ? [place.id] : [],figureIds:figures.trim().split(/\s+/).filter(Boolean),highlight:highlight || account.split('。')[0]+'。',
      narrative:highlight+account+context, quote:{text:quotation,source,meaning}, perspectives,causes:[],effects:[],
      world:worldNear(year),diagramId:diagramId || undefined,
    }
  })
}

