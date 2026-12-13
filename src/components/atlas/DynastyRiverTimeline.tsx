import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { scaleLinear } from 'd3-scale'
import { eras } from '../../data/eras'
import type { Era, EraId, HistoryEvent } from '../../types/history'
import { showYear } from '../../utils/display'
import { playbackLabels, type TimelinePlayback } from './timelinePlayback'

const views=['长河总览','断代细览','大事年表'] as const
const W=1200
const eraShort=['夏','商','西周','春秋','战国','秦','西汉','东汉','三国','两晋','南北朝','隋','唐','五代','北宋','南宋','元','明','清','近现代']
const domain=[...eras.map(era=>era.start),2026]
const weights=domain.slice(1).map((year,i)=>Math.max(47,Math.sqrt(year-domain[i])*3.3))
const total=weights.reduce((sum,value)=>sum+value,0)
const range=[22,...weights.map((_,i)=>22+weights.slice(0,i+1).reduce((sum,value)=>sum+value,0)/total*(W-44))]
const horizontal=scaleLinear(domain,range)
const y=(lane:number)=>38+Math.sign(lane)*18
const curve=(x1:number,y1:number,x2:number,y2:number)=>{
  const mid=(x1+x2)/2
  return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`
}
const flows=eras.map((era,i)=>{
  const left=range[i]+3,right=range[i+1]-3
  const channels=[-1,0,1].flatMap(lane=>{
    const branches=era.branches.filter(branch=>Math.sign(branch.lane)===lane)
    return branches.length?[{lane,branches}]:[]
  })
  return {era,left,right,channels}
})

interface Props {
  era:Era; events:HistoryEvent[]; year:number; focused?:string; initialPeriod?:boolean
  onEra:(id:EraId)=>void; onEvent:(id:string)=>void; onYear:(year:number)=>void; step:(delta:number)=>void
  playback:TimelinePlayback; changePlaying:()=>void; speed:number; onSpeed:(speed:number)=>void
}
export function DynastyRiverTimeline({era,events,year,focused,initialPeriod,onEra,onEvent,onYear,step,playback,changePlaying,speed,onSpeed}:Props) {
  const playing=playback==='playing'
  const [view,setView]=useState<(typeof views)[number]>(initialPeriod?'断代细览':'长河总览')
  const scrollRef=useRef<HTMLDivElement>(null)
  const macroRef=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const container=view==='长河总览'?macroRef.current:scrollRef.current
    const active=container?.querySelector(view==='长河总览'?'.era-label.active':'[aria-current=true],.event-tick.active')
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
  const sortedEvents=[...events].sort((a,b)=>a.year-b.year)
  const tickRows=[-100,-100,-100]
  const ticks=sortedEvents.map(item=>{
    const px=localX(item.year)
    const free=tickRows.findIndex(x=>px-x>=58)
    const row=free===-1?tickRows.indexOf(Math.min(...tickRows)):free
    const x=Math.min(970,Math.max(px,tickRows[row]+58))
    tickRows[row]=x
    return {item,px,x,labelY:40+row*16,showLabel:free!==-1||x<970||focused===item.id}
  })
  return <section className="timeline-frame ruled-frame" aria-label="朝代河流谱系">
    <div className="timeline-header">
      <div className="timeline-title"><h2>五千年长河</h2></div>
      <div className="segmented timeline-views" aria-label="时间轴视图">
        {views.map(item=><button key={item} aria-pressed={view===item} onClick={()=>setView(item)}>{item}</button>)}
      </div>
      <div className="play-controls">
        <button className="icon-button" onClick={()=>step(-1)} disabled={periodIndex===0} aria-label="上一时期" title="上一时期"><ChevronLeft size={17}/></button>
        <button className="play-button" aria-pressed={playing} onClick={changePlaying}>{playing?<Pause size={14}/>:<Play size={14}/>}<span>{playbackLabels[playback]}</span></button>
        <button className="icon-button" onClick={()=>step(1)} disabled={periodIndex===eras.length-1} aria-label="下一时期" title="下一时期"><ChevronRight size={17}/></button>
        <div className="segmented speed-pills" role="group" aria-label="播放倍速">
          {[.5,1,2].map(value=><button key={value} aria-pressed={speed===value} onClick={()=>onSpeed(value)}>{value}×</button>)}
        </div>
      </div>
    </div>
    {view==='长河总览'&&<>
      <div className="river-scroll" ref={macroRef}>
        <svg viewBox={`0 0 ${W} 104`} role="group" aria-label="各朝代的政治支流、沿袭和合流">
          <defs>
            {eras.map((item,i)=><linearGradient key={item.id} id={'river-'+item.id} gradientUnits="userSpaceOnUse"
              x1={range[i]} x2={range[i+1]} y1="0" y2="0">
              <stop stopColor={item.color.secondary}/><stop offset="1" stopColor={item.color.primary}/>
            </linearGradient>)}
          </defs>
          {[20,38,56].map(lane=><line key={lane} className="river-guide" x1="22" x2={W-22} y1={lane} y2={lane}/>)}
          <line x1="22" x2={W-22} y1="73" y2="73" className="timeline-rule"/>
          <rect className="timeline-window" x={range[periodIndex]+1} width={range[periodIndex+1]-range[periodIndex]-2} y={8} height={59} rx={9}/>
          {flows.slice(1).flatMap((flow,index)=>{
            const previous=flows[index]
            const links=flow.channels.flatMap(target=>previous.channels.filter(source=>
              target.branches.some(branch=>branch.from.some(id=>source.branches.some(parent=>parent.id===id))))
              .map(source=>({source,target})))
            return links.filter(({source,target})=>source.lane===target.lane||previous.channels.length===1||flow.channels.length===1)
              .map(({source,target})=><path key={flow.era.id+source.lane+':'+target.lane}
                d={curve(previous.right-8,y(source.lane),flow.left+8,y(target.lane))}
                className="branch-link" stroke={`url(#river-${flow.era.id})`} strokeWidth={3}/>)
          })}
          {flows.flatMap(({era:item,left,right,channels})=>channels.flatMap(({lane,branches})=>branches.map((branch,i)=>{
            const factor=horizontal(branch.start)
            const x1=Math.max(left,Math.min(right-4,factor))
            const x2=Math.min(right,Math.max(x1+4,horizontal(branch.end)))
            const yy=y(lane)+(i-(branches.length-1)/2)*Math.min(3,8/branches.length)
            return <g key={branch.id} className={'branch-track '+(item.id===era.id?'active':'')} role="button" tabIndex={0}
              onClick={()=>onEra(item.id)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onEra(item.id)}}}
              aria-label={branch.name+' '+showYear(branch.start)+'至'+showYear(branch.end)}>
              <path className="branch-hit" d={curve(x1,yy,x2,yy)}/>
              <path d={curve(x1,yy,x2,yy)} stroke={`url(#river-${item.id})`} strokeWidth={branches.length>1?2.3:Math.min(10,3+branch.strength/16)}/>
              <title>{branch.name} · {showYear(branch.start)}–{showYear(branch.end)}</title>
            </g>
          })))}
          {eras.map((item,i)=>{
            const mid=(range[i]+range[i+1])/2
            return <g key={item.id} className={'era-label '+(item.id===era.id?'active':'')}
              role="button" tabIndex={0} aria-label={item.name} aria-pressed={item.id===era.id} onClick={()=>onEra(item.id)}
              onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onEra(item.id)}}}>
              <rect x={range[i]+1} width={range[i+1]-range[i]-2} y="81" height="22" rx="7"/>
              <text x={mid} y="97">{eraShort[i]}</text>
            </g>
          })}
        </svg>
      </div>
      <div className="timeline-legend"><span>约前2070年</span><span>并立政权分道呈现 · 时距经压缩</span><span>2026年</span></div>
    </>}
    {view==='断代细览'&&<div className="period-view">
      <div className="period-ticks"><span>{showYear(eventsMin)}</span><label htmlFor="atlas-year">浏览年份 · {showYear(activeYear)}</label><span>{showYear(eventsMax)}</span></div>
      <input id="atlas-year" className="year-range" type="range" min={eventsMin} max={eventsMax} value={activeYear}
        onChange={event=>onYear(Number(event.target.value)===0?(year<0?1:-1):Number(event.target.value))}/>
      <div ref={scrollRef} className="river-scroll"><svg viewBox="0 0 1000 77" role="group" aria-label="断代事件节点">
        <line x1="30" x2="970" y1="16" y2="16" className="timeline-rule"/>
        <line className="selected-tick" x1={localX(activeYear)} x2={localX(activeYear)} y1="2" y2="27"/>
        {ticks.map(({item,px,x,labelY,showLabel})=>{
          return <g key={item.id} className={'event-tick '+(focused===item.id?'active':'')} role="button" tabIndex={0}
            aria-label={showYear(item.year)+' '+item.title} onClick={()=>onEvent(item.id)}
            onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onEvent(item.id)}}}>
            {showLabel&&<path d={`M ${px} 16 L ${x} ${labelY-13}`}/>}
            <circle className="tick-target" cx={x} cy={labelY-6} r="10"/><circle cx={px} cy="16" r={item.importance+2}/>
            {showLabel&&<text x={x} y={labelY}>{showYear(item.year)}</text>}<title>{item.title}</title>
          </g>
        })}
      </svg></div>
      <div className="period-events" aria-label="断代事件索引">{events.map(event=>
        <button key={event.id} aria-pressed={focused===event.id} onClick={()=>onEvent(event.id)}>{event.title}</button>)}</div>
    </div>}
    {view==='大事年表'&&<div ref={scrollRef} className="chronicle-list">{events.map(item=><button key={item.id}
      className="chronicle-card" aria-current={focused===item.id} onClick={()=>onEvent(item.id)}>
      <time>{item.approximate?'约':''}{showYear(item.year)}</time><b>{item.title}</b><span>{item.highlight}</span>
    </button>)}</div>}
  </section>
}

