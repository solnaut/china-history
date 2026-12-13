import { useState } from 'react'
import { journeys } from '../../data/journeys'
import { Choices, Exhibition, type AtlasLinks, type JourneyStop } from '../common/Exhibition'
import { FigureConstellation } from './FigureConstellation'
import { JourneyMapView } from './JourneyMapView'
import type { EraId } from '../../types/history'

export function FiguresGallery({ figureId, journeyId, journeyStop, onAsk, onStop, ...links }: AtlasLinks & {
  figureId?: string; journeyId?: string; journeyStop?: number; onAsk: (id: string) => void; onStop: (era: EraId, stop: JourneyStop) => void
}) {
  const [view, setView] = useState(journeyId ? 1 : 0)
  const [route, setRoute] = useState(journeyId ?? journeys[0].id)
  const [person, setPerson] = useState(figureId ?? 'su-shi')
  return <Exhibition title="人物星图" subtitle="循着交往与行迹，认识青史中的人"
    navigation={<Choices label="人物展厅视图" items={['人物关系星图', '青史万里行迹']} active={view} onChange={setView}/>}>
    {view === 0 ? <FigureConstellation selectedId={person} onSelect={setPerson} onAsk={onAsk} {...links}
      onJourney={id => { setRoute(id); setView(1) }}/> :
      <JourneyMapView routeId={route} initialStop={route === journeyId ? journeyStop : undefined}
        onRoute={setRoute} onStop={onStop} onEra={links.onEra}/>}
  </Exhibition>
}
