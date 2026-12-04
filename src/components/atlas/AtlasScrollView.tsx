import { BookOpen, Globe2 } from 'lucide-react'
import type { ComponentProps } from 'react'
import type { Era, HistoryEvent } from '../../types/history'
import { showSpan, showYear } from '../../utils/display'
import { worldNear } from '../../data/world'
import { HistoricalMap } from './HistoricalMap'
import { DynastyRiverTimeline } from './DynastyRiverTimeline'
import { EventTheaterPanel } from './EventTheaterPanel'
import { SealStamp } from '../common/SealStamp'

interface Props {
  era:Era; year:number; selected?:HistoryEvent; onOverview:()=>void
  map:Omit<ComponentProps<typeof HistoricalMap>,'placard'>; timeline:ComponentProps<typeof DynastyRiverTimeline>
  theater:ComponentProps<typeof EventTheaterPanel>
}
export function AtlasScrollView({era,year,selected,onOverview,map,timeline,theater}:Props) {
  const world=selected?.world??worldNear(year)
  return <main id="main-content" className="museum-main atlas-stage">
    <div className="exhibition-grid">
      <div className="atlas-main">
        <HistoricalMap {...map} placard={<header className="map-placard">
          <div className="placard-title"><SealStamp name={era.name.replaceAll('·','')} variant="baiwen"/>
            <div><span className="section-eyebrow">山河总览 · 古舆图</span><h1>{era.name}</h1></div></div>
          <div className="placard-span">{showSpan(era)}<span title={era.mapNote}>{selected ? '所选 ' : '断面 '}{selected?.approximate ? '约' : ''}{showYear(year)}</span></div>
          <p>{era.tagline}</p>
          <div className="placard-world"><Globe2 size={14}/><b>中西同频</b>
            <span>{showYear(world.year)} · {world.region} · {world.title}</span></div>
        </header>}/>
        <DynastyRiverTimeline {...timeline}/>
      </div>
      <button className="mobile-theater-trigger" onClick={onOverview}><BookOpen size={17}/>阅读{era.name}展签</button>
      {theater.mobileOpen&&<button className="mobile-shade" onClick={theater.close} aria-label="关闭剧场抽屉"/>}
      <EventTheaterPanel {...theater}/>
    </div>
  </main>
}

