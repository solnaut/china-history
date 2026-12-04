import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, ChevronRight, Globe2, MapPin, X } from 'lucide-react'
import { eventById } from '../../data/events'
import { figureById, journeys } from '../../data/figures'
import { scenarios } from '../../data/interactive'
import { diagrams } from '../../data/topics'
import type { Era, Figure, HistoryEvent, Place, Quotation } from '../../types/history'
import { playSound } from '../../utils/soundEngine'
import { showSpan, showYear } from '../../utils/display'
import { SealStamp } from '../common/SealStamp'

export type Detail = {kind:'event';item:HistoryEvent}|{kind:'place';item:Place}|{kind:'figure';item:Figure}
interface Props {
  era:Era; events:HistoryEvent[]; related:HistoryEvent[]; detail?:Detail; collected:boolean; close:()=>void
  onEvent:(id:string)=>void; onPlace:(id:string)=>void; onFigure:(id:string)=>void; mobileOpen:boolean
  onDiagram:(id:string)=>void; onScenario:(id:string)=>void
  onConstellation:(id:string)=>void; onJourney:(id:string)=>void; onAsk:(id:string)=>void
}
function Original({quote}:{quote:Quotation}) {
  return <blockquote className="original">
    <BookOpen size={16} aria-hidden="true"/><p>{quote.text}</p><cite>— {quote.source}</cite><small>{quote.meaning}</small>
  </blockquote>
}
function EventScene({item,onEvent,onPlace,onFigure,onDiagram,onScenario}:Pick<Props,'onEvent'|'onPlace'|'onFigure'|'onDiagram'|'onScenario'>&{item:HistoryEvent}) {
  const [tab,setTab]=useState(0)
  const diagram=diagrams.find(entry=>entry.id===item.diagramId)
  const scenario=scenarios.find(entry=>entry.eventId===item.id)
  return <>
    <div className="exhibit-label"><span>{item.category}</span><time>{item.approximate?'约':''}{showYear(item.year)}</time></div>
    <h2>{item.title}</h2>
    <button className="location-link" onClick={()=>onPlace(item.placeIds[0]??'event:'+item.id)}><MapPin size={14}/>{item.ancientPlace} · 今{item.modernPlace}<ArrowUpRight size={13}/></button>
    <p className="body-copy">{item.narrative}</p>
    <Original quote={item.quote}/>
    <section className="panel-section">
      <h3>在场的人</h3><p className="perspective-note">根据史实写成的情境视角</p>
      <div className="segmented perspectives" aria-label="历史角色视角">
        {item.perspectives.map((perspective,i)=><button key={perspective.role} aria-pressed={tab===i} onClick={()=>{setTab(i);playSound('page')}}>{perspective.role}</button>)}
      </div>
      <p className="body-copy">{item.perspectives[tab].text}</p>
    </section>
    <section className="panel-section"><h3>来龙去脉</h3>
      {([['前因',item.causes],['后续',item.effects]] as const).map(([label,ids])=><div className="causal-row" key={label}>
        <span>{label}</span>{ids.length?ids.map(id=><button key={id} onClick={()=>onEvent(id)}>{eventById[id].title}<ChevronRight size={12}/></button>):<small>本卷未列关联条目</small>}
      </div>)}
    </section>
    <section className="panel-section"><h3><Globe2 size={15}/>中西同频</h3><p className="body-copy">{showYear(item.world.year)} · {item.world.region} · {item.world.title}</p></section>
    {item.figureIds.length>0&&<section className="panel-section"><h3>相关人物</h3><div className="figure-links">{item.figureIds.map(id=><button key={id} onClick={()=>onFigure(id)}>{figureById[id].name}<ArrowUpRight size={12}/></button>)}</div></section>}
    {diagram&&<section className="panel-section"><h3>{diagram.title}</h3><p className="body-copy">{diagram.note}</p><div className="exhibit-controls"><button onClick={()=>onDiagram(diagram.id)}>查看交互微图解</button></div></section>}
    {scenario&&<div className="exhibit-controls"><button onClick={()=>onScenario(scenario.id)}>进入当时抉择</button></div>}
  </>
}
export function EventTheaterPanel({era,events,related,detail,collected,close,onEvent,onPlace,onFigure,mobileOpen,onDiagram,onScenario,onConstellation,onJourney,onAsk}:Props) {
  const panel=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(!mobileOpen||!window.matchMedia('(max-width:760px)').matches) return
    const previous=document.activeElement
    panel.current?.querySelector<HTMLButtonElement>('.close-detail')?.focus()
    return ()=>{
      if(previous instanceof HTMLButtonElement||previous instanceof SVGElement) previous.focus()
    }
  },[mobileOpen])
  return <aside ref={panel} className={'theater ruled-frame '+(mobileOpen?'mobile-open':'')} aria-label="历史微观剧场"
    onKeyDown={event=>{
      if(event.key!=='Tab'||!mobileOpen||!window.matchMedia('(max-width:760px)').matches) return
      const items=panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      if(!items?.length) return
      const first=items[0]
      const last=items[items.length-1]
      if(event.shiftKey&&event.target===first){event.preventDefault();last.focus()}
      if(!event.shiftKey&&event.target===last){event.preventDefault();first.focus()}
    }}>
    <div className="theater-heading"><span className="section-eyebrow">{detail?.kind==='place'?'点地溯源':detail?.kind==='figure'?'人物简谱':'微观剧场'}</span>
      <span className="panel-header-note">{detail?.kind==='place'?'地名基因谱':detail?.kind==='figure'?'行迹与文脉':detail?.kind==='event'?'事件展签':'朝代展签'}</span>
      {(detail||mobileOpen)&&<button className="icon-button close-detail" onClick={close} aria-label="关闭详情"><X size={16}/></button>}
    </div>
    <div className="theater-content" key={detail?.item.id??era.id}>
      {detail?.kind==='event'?<EventScene item={detail.item} onEvent={onEvent} onPlace={onPlace} onFigure={onFigure} onDiagram={onDiagram} onScenario={onScenario}/>:
      detail?.kind==='place'?<>
        <h2>{detail.item.name}</h2><p className="body-copy">{detail.item.aliases.slice(0,5).join(' · ')}</p>
        <ol className="place-history">{detail.item.history.map(entry=><li key={entry.era}>
          <small>{entry.era} · {entry.level}</small><b>{entry.name}</b><p>{entry.note}</p>
        </li>)}</ol>
        <section className="panel-section"><h3>此地事件</h3>
          {related.length?related.map(event=><button className="event-index" key={event.id} onClick={()=>onEvent(event.id)}><time>{showYear(event.year)}</time><span>{event.title}</span><ChevronRight size={14}/></button>):<p className="body-copy">本卷暂无直接关联纪事。</p>}
        </section>
      </>:detail?.kind==='figure'?<>
        <div className="exhibit-label"><span>{detail.item.tags.join(' · ')}</span></div>
        <div className="exhibit-controls">
          <button onClick={()=>onConstellation(detail.item.id)}>在人物星图查看</button>
          {journeys.some(item=>item.figureIds.includes(detail.item.id))&&<button onClick={()=>onJourney(detail.item.id)}>追踪万里行迹</button>}
          <button onClick={()=>onAsk(detail.item.id)}>向 TA 请教</button>
        </div>
        <h2>{detail.item.name}</h2><p className="body-copy">{detail.item.life} · {detail.item.courtesy}</p>
        <p className="body-copy">{detail.item.highlight}</p><p className="body-copy">{detail.item.work}</p>
        <section className="panel-section"><h3>人物关系</h3>{detail.item.relations.map(relation=><div key={relation.targetId+relation.type} className="person-relation">
          <button onClick={()=>onFigure(relation.targetId)}>{relation.type} · {figureById[relation.targetId].name}</button><p>{relation.note}</p>
        </div>)}</section>
        {journeys.filter(journey=>journey.figureIds.includes(detail.item.id)).map(journey=><section className="panel-section" key={journey.id}>
          <h3>{journey.title}</h3><ol className="place-history">{journey.stops.map((stop,i)=><li key={i}><small>{showYear(stop.year)}</small><b>{stop.name}</b><p>{stop.note}</p></li>)}</ol>
        </section>)}
        <section className="panel-section"><h3>相关事件</h3>{related.map(event=><button key={event.id} className="event-index" onClick={()=>onEvent(event.id)}><time>{showYear(event.year)}</time><span>{event.title}</span><ChevronRight size={14}/></button>)}</section>
      </>:<>
        <div className="era-overview-title"><div><div className="exhibit-label"><span>{showSpan(era)}</span></div><h2>{era.name}</h2><p>{era.tagline}</p></div>
          <SealStamp key={era.id} name={era.name.replaceAll('·','')} active={collected} landed variant="baiwen"/></div>
        <p className="body-copy">{era.summary}</p>
        <div className="era-swatches" title={era.color.name}>{[era.color.primary,era.color.secondary,era.color.accent,era.color.seal].map(color=><i key={color} style={{backgroundColor:color}}/>)}<small>{era.color.name}</small></div>
        <Original quote={era.verse}/>
        <section className="panel-section metrics"><h3>国力四维</h3>
          {([['疆域',era.strength.territory,era.strength.territory+' / 100'],['人口',Math.min(100,Math.log10(era.strength.population+1)*31),era.strength.population+' 百万（约）'],
            ['文化',era.strength.culture,era.strength.culture+' / 100'],['科技',era.strength.technology,era.strength.technology+' / 100']] as const).map(([label,value,caption])=>
            <div key={label} className="metric"><span>{label}</span><progress max="100" value={value} aria-label={label} aria-valuetext={caption}/><small>{caption}</small></div>)}
          <small>{era.strength.basis}</small>
        </section>
        <section className="panel-section"><h3>本朝事件</h3>
          {events.map(event=><button key={event.id} className="event-index" onClick={()=>onEvent(event.id)}><time>{event.approximate?'约':''}{showYear(event.year)}</time><span>{event.title}</span><ChevronRight size={14}/></button>)}
        </section>
        <section className="panel-section"><h3>都城与人物</h3><p className="body-copy">{era.capitals.map(capital=>capital.name).join(' · ')}</p>
          <div className="figure-links">{era.figureIds.map(id=><button key={id} onClick={()=>onFigure(id)}>{figureById[id].name}<ArrowUpRight size={12}/></button>)}</div>
        </section>
      </>}
    </div>
  </aside>
}

