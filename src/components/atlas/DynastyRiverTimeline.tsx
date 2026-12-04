import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, GitBranch, List, Pause, Play } from 'lucide-react'
import { scaleLinear } from 'd3-scale'
import { eras } from '../../data/eras'
import type { Era, EraId, HistoryEvent } from '../../types/history'
import { showYear } from '../../utils/display'

const views=['宏观五千年','断代卷','年表细览'] as const
const viewIcons=[GitBranch,CalendarDays,List]
const W=1200
const eraShort=['夏','商','西周','春秋','战国','秦','西汉','东汉','三国','两晋','南北朝','隋','唐','五代','北宋','南宋','元','明','清','近现代']
const domain=[...eras.map(era=>era.start),2026]
const weights=domain.slice(1).map((year,i)=>Math.max(37,Math.sqrt(year-domain[i])*5.2))
const total=weights.reduce((sum,value)=>sum+value,0)
const range=[22,...weights.map((_,i)=>22+weights.slice(0,i+1).reduce((sum,value)=>sum+value,0)/total*(W-44))]
const horizontal=scaleLinear(domain,range)
const branches=eras.flatMap(era=>era.branches.map(branch=>({...branch,eraId:era.id,color:era.color.primary})))
const byBranch=new Map(branches.map(branch=>[branch.id,branch]))
const y=(lane:number)=>80+lane*10
const scalePoint=(year:number)=>horizontal(year)
const curve=(x1:number,y1:number,x2:number,y2:number)=>{
  const mid=(x1+x2)/2
  return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`
}

interface Props {
  era:Era; events:HistoryEvent[]; year:number; focused?:string; initialPeriod?:boolean
  onEra:(id:EraId)=>void; onEvent:(id:string)=>void; onYear:(year:number)=>void; step:(delta:number)=>void
  playing:boolean; changePlaying:()=>void; speed:number; onSpeed:(speed:number)=>void
}
export function DynastyRiverTimeline({era,events,year,focused,initialPeriod,onEra,onEvent,onYear,step,playing,changePlaying,speed,onSpeed}:Props) {
  const [view,setView]=useState<(typeof views)[number]>(initialPeriod?'断代卷':'宏观五千年')
  const scrollRef=useRef<HTMLDivElement>(null)
  const macroRef=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const container=view==='宏观五千年'?macroRef.current:scrollRef.current
    const active=container?.querySelector(view==='宏观五千年'?'.era-label.active':'[aria-current=true],.event-tick.active')
    if(!container||!active||container.scrollWidth<=container.clientWidth) return
    const bounds=container.getBoundingClientRect()
    const target=active.getBoundingClientRect()
    container.scrollLeft+=target.left-bounds.left+(target.width-container.clientWidth)/2
  },[era.id,focused,view])
  const periodIndex=eras.findIndex(item=>item.id===era.id)
  const eventsMin=Math.min(era.start,...events.map(event=>event.year))
  const eventsMax=Math.max(era.end,...events.map(event=>event.year))
  const localX=scaleLinear([eventsMin,eventsMax+0.1],[30,970])
  const activeYear=Math.max(eventsMin,Math.min(eventsMax,year))
  return <section className="timeline-frame ruled-frame" aria-label="朝代河流谱系">
    <div className="timeline-header">
      <div className="timeline-title"><span className="section-eyebrow">时序</span><h2>五千年河流谱系</h2></div>
      <div className="segmented timeline-views" aria-label="时间轴视图">
        {views.map((item,i)=>{const Icon=viewIcons[i];return <button key={item} aria-pressed={view===item} onClick={()=>setView(item)}><Icon size={14}/>{item}</button>})}
      </div>
      <div className="play-controls">
        <button className="icon-button" onClick={()=>step(-1)} disabled={periodIndex===0} aria-label="上一时期" title="上一时期"><ChevronLeft size={17}/></button>
        <button className="play-button" aria-pressed={playing} onClick={changePlaying}>{playing?<Pause size={14}/>:<Play size={14}/>}<span>{playing?'暂停':'播放五千年'}</span></button>
        <button className="icon-button" onClick={()=>step(1)} disabled={periodIndex===eras.length-1} aria-label="下一时期" title="下一时期"><ChevronRight size={17}/></button>
        <select aria-label="播放倍速" value={speed} onChange={event=>onSpeed(Number(event.target.value))}>
          <option value=".5">0.5×</option><option value="1">1×</option><option value="2">2×</option>
        </select>
      </div>
    </div>
    {view==='宏观五千年'&&<>
      <div className="river-scroll" ref={macroRef}>
        <svg viewBox={`0 0 ${W} 144`} role="group" aria-label="各朝代的政治支流、沿袭和合流">
          <line x1="17" x2={W-17} y1="108" y2="108" className="timeline-rule"/>
          <rect className="timeline-window" x={range[periodIndex]} width={range[periodIndex+1]-range[periodIndex]} y={7} height={126}/>
          {branches.flatMap(branch=>branch.from.map(sourceId=>{
            const source=byBranch.get(sourceId)
            if(!source) return null
            const x2=scalePoint(Math.min(branch.end,Math.max(branch.start,source.end)))
            const x1=Math.min(scalePoint(source.end),x2-Math.min(9,Math.abs(source.lane-branch.lane)*2+2))
            return <path key={sourceId+branch.id} d={curve(x1,y(source.lane),x2,y(branch.lane))}
              className={'branch-link '+(branch.eraId===era.id?'active':'')} stroke={branch.color} strokeWidth={Math.max(2,branch.strength/16)}/>
          }))}
          {branches.map(branch=>{
            const x1=scalePoint(branch.start)
            const x2=Math.max(x1+3,scalePoint(branch.end))
            const yy=y(branch.lane)
            return <g key={branch.id} className={'branch-track '+(branch.eraId===era.id?'active':'')} role="button" tabIndex={0}
              onClick={()=>onEra(branch.eraId)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onEra(branch.eraId)}}}
              aria-label={branch.name+' '+showYear(branch.start)+'至'+showYear(branch.end)}>
              <path className="branch-hit" d={curve(x1,yy,x2,yy)}/>
              <path d={curve(x1,yy,x2,yy)} stroke={branch.color} strokeWidth={Math.max(3,branch.strength/7)}/>
              <title>{branch.name} · {showYear(branch.start)}–{showYear(branch.end)}</title>
            </g>
          })}
          {eras.map((item,i)=>{
            const mid=(range[i]+range[i+1])/2
            return <g key={item.id} className={'era-label '+(item.id===era.id?'active':'')}
              role="button" tabIndex={0} aria-label={item.name} aria-pressed={item.id===era.id} onClick={()=>onEra(item.id)}
              onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onEra(item.id)}}}>
              <rect x={range[i]} width={range[i+1]-range[i]} y="111" height="31" fill="transparent"/>
              <path d={`M${range[i]} 111 v5`}/>
              <text x={mid} y="130">{eraShort[i]}</text>
            </g>
          })}
        </svg>
      </div>
      <div className="timeline-legend"><span>约前2070年</span><span>河道宽度表示相对体量，横向距离经压缩</span><span>2026年</span></div>
    </>}
    {view==='断代卷'&&<div className="period-view">
      <div className="period-ticks"><span>{showYear(eventsMin)}</span><label htmlFor="atlas-year">浏览年份 · {showYear(activeYear)}</label><span>{showYear(eventsMax)}</span></div>
      <input id="atlas-year" className="year-range" type="range" min={eventsMin} max={eventsMax} value={activeYear}
        onChange={event=>onYear(Number(event.target.value)===0?(year<0?1:-1):Number(event.target.value))}/>
      <div ref={scrollRef} className="river-scroll"><svg viewBox="0 0 1000 111" role="group" aria-label="断代事件节点">
        <line x1="30" x2="970" y1="47" y2="47" className="timeline-rule"/>
        <line className="selected-tick" x1={localX(activeYear)} x2={localX(activeYear)} y1="9" y2="57"/>
        {events.map((item,i)=>{
          const px=localX(item.year)
          const duplicate=events.slice(0,i).filter(event=>event.year===item.year).length
          const x=px+duplicate*16
          const labelY=i%2===0?83:103
          return <g key={item.id} className={'event-tick '+(focused===item.id?'active':'')} role="button" tabIndex={0}
            aria-label={showYear(item.year)+' '+item.title} onClick={()=>onEvent(item.id)}
            onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onEvent(item.id)}}}>
            <path d={`M ${px} 47 L ${x} ${labelY-13}`}/>
            <circle className="tick-target" cx={x} cy={labelY-13} r="12"/><circle cx={px} cy="47" r={item.importance+2}/>
            <text x={x} y={labelY}>{showYear(item.year)}</text><title>{item.title}</title>
          </g>
        })}
      </svg></div>
      <div className="period-events" aria-label="断代事件索引">{events.map(event=>
        <button key={event.id} aria-pressed={focused===event.id} onClick={()=>onEvent(event.id)}>{event.title}</button>)}</div>
    </div>}
    {view==='年表细览'&&<div ref={scrollRef} className="chronicle-list">{events.map(item=><button key={item.id}
      className="chronicle-card" aria-current={focused===item.id} onClick={()=>onEvent(item.id)}>
      <time>{item.approximate?'约':''}{showYear(item.year)}</time><b>{item.title}</b><span>{item.highlight}</span>
    </button>)}</div>}
  </section>
}

