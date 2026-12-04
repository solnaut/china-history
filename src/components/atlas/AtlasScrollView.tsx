import { BookOpen, Globe2, MapPin } from 'lucide-react'
import type { ComponentProps } from 'react'
import type { Era, HistoryEvent } from '../../types/history'
import { showYear } from '../../utils/display'
import { worldNear } from '../../data/world'
import { HistoricalMap } from './HistoricalMap'
import { DynastyRiverTimeline } from './DynastyRiverTimeline'
import { EventTheaterPanel } from './EventTheaterPanel'

interface Props {
  era:Era; year:number; selected?:HistoryEvent; onOverview:()=>void
  map:ComponentProps<typeof HistoricalMap>; timeline:ComponentProps<typeof DynastyRiverTimeline>
  theater:ComponentProps<typeof EventTheaterPanel>
}
export function AtlasScrollView({era,year,selected,onOverview,map,timeline,theater}:Props) {
  const world=selected?.world??worldNear(year)
  return <main id="main-content" className="museum-main">
    <div className="page-intro">
      <div><p className="section-eyebrow"><i/>中国通史 · 地图长卷</p><h1>山河总览</h1><p className="page-subtitle">循一卷舆图，读山河易色、人事兴替。</p></div>
      <div className="current-era"><small>此刻在卷</small><strong>{era.name}</strong><span>{selected?.approximate?'约':''}{showYear(year)}</span></div>
    </div>
    <div className="exhibition-grid">
      <div className="atlas-main">
        <HistoricalMap {...map}/>
        <div className="world-ribbon" aria-label="中西同频">
          <div className="world-ribbon-title"><Globe2 size={18}/><b>中西同频</b></div>
          <div className="china-coordinate"><MapPin size={14}/><span><time>{showYear(year)}</time> {selected?.title??era.name}</span></div>
          <div className="world-coordinate"><span>{world.region}</span><time>{showYear(world.year)}</time><b>{world.title}</b></div>
        </div>
        <DynastyRiverTimeline {...timeline}/>
      </div>
      <button className="mobile-theater-trigger" onClick={onOverview}><BookOpen size={17}/>阅读{era.name}展签</button>
      {theater.mobileOpen&&<button className="mobile-shade" onClick={theater.close} aria-label="关闭剧场抽屉"/>}
      <EventTheaterPanel {...theater}/>
    </div>
  </main>
}

