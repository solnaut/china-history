import { useEffect, useLayoutEffect, useState } from 'react'
import { AtlasScrollView } from './components/atlas/AtlasScrollView'
import { togglePlayback, type TimelinePlayback } from './components/atlas/timelinePlayback'
import type { Detail } from './components/atlas/EventTheaterPanel'
import { FiguresGallery } from './components/figures/FiguresGallery'
import { PanoramicMatrixView } from './components/matrix/PanoramicMatrixView'
import { DailyLifeGallery } from './components/life/DailyLifeGallery'
import { PlayTheaterGallery } from './components/play/PlayTheaterGallery'
import { HistorianChatDrawer } from './components/chat/HistorianChatDrawer'
import { eraPalette, type JourneyStop } from './components/common/Exhibition'
import { journeyModernName } from './components/figures/JourneyMapView'
import { HeaderBar, type Mode } from './components/HeaderBar'
import { AppUpdater } from './components/AppUpdater'
import { SearchModal } from './components/SearchModal'
import { eraById, eras } from './data/eras'
import { eventById, events } from './data/events'
import { figureById, journeys } from './data/figures'
import { placeById, riverForYear } from './data/geography'
import { eraIds, type Coordinates, type EraId } from './types/history'
import { readStored, storeValue } from './utils/display'
import type { SearchResult } from './utils/search'
import { enableSound, playSound } from './utils/soundEngine'

const defaultEra=eraById.tang
const byEra=new Map(eras.map(era=>[era.id,events.filter(event=>event.eraId===era.id)]))
function readSeals() {
  try {
    const values: unknown=JSON.parse(readStored('seals')??'[]')
    return new Set<EraId>(Array.isArray(values)?eraIds.filter(id=>values.includes(id)):[])
  } catch {return new Set<EraId>()}
}
export function App() {
  const [mode,setMode]=useState<Mode>('山河总览')
  const [eraId,setEraId]=useState<EraId>(defaultEra.id)
  const [previousId,setPreviousId]=useState<EraId|undefined>(eraIds[eraIds.indexOf(defaultEra.id)-1])
  const [year,setYear]=useState(defaultEra.mapYear)
  const [detail,setDetail]=useState<Detail>()
  const [focus,setFocus]=useState<{coords:Coordinates;token:number}>()
  const [dialog,setDialog]=useState<'search'|'chat'>()
  const [speaker,setSpeaker]=useState('')
  const [entry,setEntry]=useState<{figureId?:string;journeyId?:string;journeyStop?:number;diagramId?:string;scenarioId?:string;seals?:boolean}>()
  const [entryVersion,setEntryVersion]=useState(0)
  const [dark,setDark]=useState(()=>readStored('theme')==='dark')
  const [sound,setSound]=useState(false)
  const [collected,setCollected]=useState(readSeals)
  const [playback,setPlayback]=useState<TimelinePlayback>('idle')
  const [speed,setSpeed]=useState(1)
  const [mobileOpen,setMobileOpen]=useState(false)
  const era=eraById[eraId]
  const selected=detail?.kind==='event'?detail.item:undefined
  const position=eraIds.indexOf(eraId)
  const eraEvents=byEra.get(eraId) ?? []

  useLayoutEffect(()=>{ window.scrollTo(0,0) },[mode,entryVersion])
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?'dark':'light'
    storeValue('theme',dark?'dark':'light')
  },[dark])
  useEffect(()=>{
    if(collected.has(eraId)) return
    const next=new Set(collected).add(eraId)
    setCollected(next)
    storeValue('seals',JSON.stringify([...next]))
    playSound('seal')
  },[eraId,collected])
  useEffect(()=>{
    const listener=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.isComposing||document.querySelector('dialog[open]')) return
      const target=event.target as HTMLElement|null
      if(((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k')||
        (event.key==='/'&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!target?.closest('input, textarea, select, [contenteditable]'))){
        event.preventDefault()
        setDialog('search')
      }
      if(event.key==='Escape'&&!document.querySelector('dialog[open]')) setMobileOpen(false)
    }
    window.addEventListener('keydown',listener)
    return ()=>window.removeEventListener('keydown',listener)
  },[])

  function goEra(id:EraId,manual=true) {
    if(manual) setPlayback('idle')
    if(id!==eraId) {
      setPreviousId(eraId)
      setEraId(id)
      playSound('pluck')
    }
    setMode('山河总览')
    setYear(eraById[id].mapYear)
    setDetail(undefined)
    setFocus(undefined)
    setMobileOpen(false)
  }
  useEffect(()=>{
    if(playback!=='playing') return
    const timeout=window.setTimeout(()=>{
      if(position>=eraIds.length-1){setPlayback('finished');return}
      goEra(eraIds[position+1],false)
    },2600/speed)
    return ()=>window.clearTimeout(timeout)
  },[playback,position,speed])
  function step(delta:number) {
    const next=eraIds[position+delta]
    if(next) goEra(next)
  }
  function togglePlay() {
    const next=togglePlayback(playback)
    if(next.restartAt) goEra(next.restartAt,false)
    setPlayback(next.state)
  }
  function lookAt(coords:Coordinates) {
    setFocus(current=>({coords,token:(current?.token??0)+1}))
  }
  function goEvent(id:string) {
    const event=eventById[id]
    goEra(event.eraId)
    setYear(event.year)
    setDetail({kind:'event',item:event})
    lookAt(event.coords)
    setMobileOpen(true)
    playSound('page')
  }
  function goPlace(id:string,chooseEra=false) {
    const event=id.startsWith('event:')?eventById[id.slice(6)]:undefined
    const place=event?{
      id,name:event.modernPlace,coords:event.coords,aliases:[event.ancientPlace],
      history:[{era:eraById[event.eraId].name,name:event.ancientPlace,level:'事件地点',note:event.highlight}],
    }:placeById[id]
    if(!place) return
    setPlayback('idle')
    const related=events.filter(event=>event.placeIds.includes(id))
    if(chooseEra&&related.length&&!related.some(event=>event.eraId===eraId)) {
      goEra([...related].sort((a,b)=>b.importance-a.importance||Math.abs(a.year-year)-Math.abs(b.year-year))[0].eraId)
    }
    setMode('山河总览')
    setDetail({kind:'place',item:place})
    lookAt(place.coords)
    setMobileOpen(true)
    playSound('page')
  }
  function goFigure(id:string) {
    const figure=figureById[id]
    const landmark=events.find(event=>event.figureIds.includes(id)&&event.eraId===figure.eraId)
    goEra(figure.eraId)
    setDetail({kind:'figure',item:figure})
    if(landmark){setYear(landmark.year);lookAt(landmark.coords)}
    setMobileOpen(true)
    playSound('page')
  }
  function selectResult(result:SearchResult) {
    setDialog(undefined)
    if(result.journey){changeMode('人物星图',result.journey);return}
    if(result.kind==='朝代'||(result.kind==='原典'&&eraIds.includes(result.id as EraId))){
      goEra(result.id as EraId)
      setMobileOpen(true)
    }else if(result.kind==='人物') goFigure(result.id)
    else if(result.kind==='地名') goPlace(result.id,true)
    else goEvent(result.id)
  }
  function goStop(routeEra:EraId,stop:JourneyStop) {
    const routePeriod=eraById[routeEra]
    const period=stop.year>=routePeriod.start&&stop.year<=routePeriod.end?routePeriod:
      [...eras].reverse().find(item=>stop.year>=item.start&&stop.year<=item.end)??routePeriod
    goEra(period.id)
    setYear(stop.year)
    setDetail({kind:'place',item:{id:'journey:'+stop.name,name:journeyModernName(stop.name),coords:stop.coords,aliases:[stop.name],
      history:[{era:period.name,name:stop.name,level:'行迹站点',note:stop.note}]}})
    lookAt(stop.coords)
    setMobileOpen(true)
    playSound('page')
  }
  function openChat(id='') {
    setSpeaker(id)
    setDialog('chat')
    playSound('page')
  }
  const related=detail?.kind==='place'?events.filter(event=>event.placeIds.includes(detail.item.id)||'event:'+event.id===detail.item.id):
    detail?.kind==='figure'?events.filter(event=>event.figureIds.includes(detail.item.id)):[]
  const changeMode=(next:Mode,target?:typeof entry)=>{
    if(next===mode&&!target) return
    setEntry(target)
    setEntryVersion(value=>value+1)
    setMode(next)
    setPlayback('idle')
    setMobileOpen(false)
    playSound('page')
  }
  const atlasLinks={onEra:goEra,onEvent:goEvent}
  return <div className="museum" style={eraPalette(era)}>
    <a className="skip-link" href="#main-content">跳至展览</a>
    <HeaderBar mode={mode} onMode={changeMode} dark={dark} onTheme={()=>setDark(!dark)} sound={sound}
      onSound={()=>{setSound(!sound);void enableSound(!sound)}} count={collected.size} onSeals={()=>changeMode('穿越剧场',{seals:true})} onSearch={()=>setDialog('search')} onAsk={()=>openChat()}/>
    {mode==='山河总览' ? <AtlasScrollView era={era} year={year} selected={selected} onOverview={()=>{setDetail(undefined);setMobileOpen(true)}}
      map={{era,previous:previousId?eraById[previousId]:undefined,year,river:year===era.mapYear?era.yellowRiver:riverForYear(year),
        events:eraEvents,selectedEvent:selected?.id,selectedPlace:detail?.kind==='place'?detail.item.id:undefined,
        locationPin:detail?.kind==='place'&&!placeById[detail.item.id]?{coords:detail.item.coords,name:detail.item.name}:undefined,
        focus,onEvent:goEvent,onPlace:goPlace}}
      timeline={{era,events:eraEvents,year,focused:selected?.id,initialPeriod:Boolean(selected||detail?.item.id.startsWith('journey:')),onEra:goEra,onEvent:goEvent,
        onYear:value=>{setPlayback('idle');setYear(value);setDetail(undefined);setFocus(undefined)},step,playback,changePlaying:togglePlay,speed,onSpeed:setSpeed}}
      theater={{era,events:eraEvents,related,detail,collected:collected.has(eraId),close:()=>{setDetail(undefined);setMobileOpen(false)},
        onEvent:goEvent,onPlace:goPlace,onFigure:goFigure,mobileOpen,onAsk:openChat,
        onDiagram:id=>changeMode('五线全景',{diagramId:id}),onScenario:id=>changeMode('穿越剧场',{scenarioId:id}),
        onConstellation:id=>changeMode('人物星图',{figureId:id}),
        onJourney:id=>changeMode('人物星图',{journeyId:journeys.find(item=>item.figureIds.includes(id))?.id,figureId:id})}}/>:
      mode==='人物星图'?<FiguresGallery key={entryVersion} {...atlasLinks} figureId={entry?.figureId} journeyId={entry?.journeyId} journeyStop={entry?.journeyStop}
        onAsk={openChat} onStop={goStop}/>:
      mode==='五线全景'?<PanoramicMatrixView key={entryVersion} {...atlasLinks} diagramId={entry?.diagramId}/>:
      mode==='烟火人间'?<DailyLifeGallery onEra={goEra} onEvent={goEvent}/>:
      <PlayTheaterGallery key={entryVersion} {...atlasLinks} scenarioId={entry?.scenarioId} seals={entry?.seals} collected={collected}/>}
    <footer className="museum-footer"><span>山河纪 · 中国通史交互长卷</span><span>本地舆图 · 地名及疆域按展陈尺度绘制</span><AppUpdater dialogOpen={!!dialog}/></footer>
    {dialog==='search'&&<SearchModal close={()=>setDialog(undefined)} select={selectResult}/>}
    {dialog==='chat'&&<HistorianChatDrawer speakerId={speaker} eraId={eraId} close={()=>setDialog(undefined)}
      onEvent={id=>{setDialog(undefined);goEvent(id)}}/>}
  </div>
}

