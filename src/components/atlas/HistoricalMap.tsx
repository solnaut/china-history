import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { geoConicEqualArea, geoGraticule10, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import atlas from 'world-atlas/countries-110m.json'
import { Layers3, LocateFixed, Minus, Plus } from 'lucide-react'
import { places, rivers, routes, yellowRivers } from '../../data/geography'
import type { Coordinates, Era, HistoryEvent, RiverId } from '../../types/history'

const W=900
const H=458
const makeProjection=()=>geoConicEqualArea().center([0,35.5]).rotate([-104.5,0]).parallels([25,47])
  .scale(805).translate([W/2-6,H/2+5])
const projection=makeProjection().clipExtent([[-220,-170],[W+220,H+170]])
const path=geoPath(projection)
const topology=atlas as unknown as Topology<{land:GeometryCollection}>
const landGeometry=feature(topology,topology.objects.land)
const land=path(landGeometry) ?? ''
const widePath=geoPath(makeProjection())
const wideLand=widePath(landGeometry) ?? ''
const wideGrid=widePath(geoGraticule10()) ?? ''
const graticule=path(geoGraticule10()) ?? ''
const projected=(point:Coordinates)=>projection(point) ?? [0,0]
const geographicLine=(coords:Coordinates[])=>path({type:'LineString',coordinates:coords}) ?? ''
const outline=(coords:Coordinates[])=>coords.map((point,i)=>projected(point).map(value=>value.toFixed(1)).join(',')).reduce((result,point,i)=>result+(i===0?'M':'L')+point,'')+'Z'
const routePaths=routes.map(route=>({...route,path:geographicLine(route.coords)}))
const riverPaths=rivers.map(river=>({...river,path:geographicLine(river.coords)}))
const yellowPaths=Object.fromEntries(Object.entries(yellowRivers).map(([id,river])=>[id,geographicLine(river.coords)]))
const colors=['var(--era-fill)','var(--polity-2)','var(--polity-3)','var(--polity-4)','var(--polity-5)','var(--polity-6)','var(--polity-7)']
const layerNames={ghost:'疆域残影',river:'水系改道',route:'丝路运河长城',places:'名城地名',events:'事件点'}
const initialCamera={x:0,y:0,scale:1}
type Camera=typeof initialCamera
const limit=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value))
const activate=(event:KeyboardEvent<SVGGElement>,action:()=>void)=>{
  if(event.key==='Enter'||event.key===' '){event.preventDefault();action()}
}
const compassTitle='指北'

interface Props {
  era:Era; previous?:Era; year:number; river:RiverId; events:HistoryEvent[]; selectedEvent?:string; selectedPlace?:string
  locationPin?:{coords:Coordinates;name:string}; focus?:{coords:Coordinates; token:number}; onEvent:(id:string)=>void; onPlace:(id:string)=>void
}
export function HistoricalMap({era,previous,year,river,events,selectedEvent,selectedPlace,locationPin,focus,onEvent,onPlace}:Props) {
  const [layers,setLayers]=useState({ghost:true,river:true,route:false,places:true,events:true})
  const [layersOpen,setLayersOpen]=useState(false)
  const [camera,setCamera]=useState(initialCamera)
  const [dragging,setDragging]=useState(false)
  const svgRef=useRef<SVGSVGElement>(null)
  const drag=useRef<{id:number; x:number; y:number; didMove:boolean}|null>(null)

  function zoom(next:number,cx=W/2,cy=H/2) {
    setCamera(current=>{
      const scale=limit(current.scale*next,0.9,4.4)
      return {x:cx-(cx-current.x)*scale/current.scale,y:cy-(cy-current.y)*scale/current.scale,scale}
    })
  }
  useEffect(()=>{
    const svg=svgRef.current
    if(!svg) return
    const wheel=(event:WheelEvent)=>{
      event.preventDefault()
      const screen=svg.getScreenCTM()?.inverse()
      if(!screen) return
      const cursor=new DOMPoint(event.clientX,event.clientY).matrixTransform(screen)
      zoom(Math.pow(1.0014,-event.deltaY),cursor.x,cursor.y)
    }
    svg.addEventListener('wheel',wheel,{passive:false})
    return ()=>svg.removeEventListener('wheel',wheel)
  },[])
  useEffect(()=>{
    if(!focus){setCamera(initialCamera);return}
    const [x,y]=projected(focus.coords)
    const scale=1.43
    setCamera({x:W/2-x*scale,y:H/2-y*scale,scale})
  },[era.id,focus])

  const point=(event:PointerEvent<SVGSVGElement>)=>{
    const screen=event.currentTarget.getScreenCTM()?.inverse()
    return screen ? new DOMPoint(event.clientX,event.clientY).matrixTransform(screen) : new DOMPoint()
  }
  const startDrag=(event:PointerEvent<SVGSVGElement>)=>{
    if(event.button!==0 || (event.target as Element).closest('[role=button]')) return
    const position=point(event)
    drag.current={id:event.pointerId,x:position.x,y:position.y,didMove:false}
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const moveDrag=(event:PointerEvent<SVGSVGElement>)=>{
    const session=drag.current
    if(!session||session.id!==event.pointerId) return
    const position=point(event)
    const dx=position.x-session.x,dy=position.y-session.y
    if(!session.didMove&&Math.hypot(dx,dy)<2) return
    session.didMove=true
    session.x=position.x
    session.y=position.y
    setDragging(true)
    setCamera(current=>({x:current.x+dx,y:current.y+dy,scale:current.scale}))
  }
  function endDrag() { drag.current=null;setDragging(false) }
  const unscale=1/camera.scale
  const eraRoutes=routePaths.filter(route=>route.eraIds.includes(era.id))
  const detailedPlaces=new Set(era.capitals.flatMap(capital=>places
    .filter(place=>Math.abs(place.coords[0]-capital.coords[0])<0.35&&Math.abs(place.coords[1]-capital.coords[1])<0.32)
    .map(place=>place.id)))
  const featuredPlaces=new Set(['xian','luoyang','dunhuang','beijing','chengdu','lhasa','guangzhou','hangzhou','shenyang','kashgar'])
  const pinPosition=locationPin?projected(locationPin.coords):undefined
  const wide=Boolean(pinPosition&&(pinPosition[0]<0||pinPosition[0]>W||pinPosition[1]<0||pinPosition[1]>H))
  const otherRivers=layers.river ? riverPaths : []
  return <section className="map-frame ruled-frame" aria-label="交互式古舆图">
    <div className="map-heading">
      <span className="section-eyebrow">古舆图</span><span className="map-divider"/><span>{era.name}舆图</span>
      <small>约 {era.mapYear<0?'前'+Math.abs(era.mapYear):era.mapYear} 年政区</small>
    </div>
    <div className="map-canvas">
      <svg ref={svgRef} className={dragging?'historical-map dragging':'historical-map'} viewBox={`0 0 ${W} ${H}`}
        role="group" aria-label={era.name+'地图，可拖动或滚轮缩放'}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
        <defs>
          <radialGradient id="water-wash" cx=".49" cy=".48" r=".76"><stop className="water-center"/><stop offset="1" className="water-edge"/></radialGradient>
          <pattern id="map-grain" width="160" height="160" patternUnits="userSpaceOnUse">
            <rect width="160" height="160" filter="url(#map-turbulence)" opacity=".19"/>
          </pattern>
          <filter id="map-turbulence"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" stitchTiles="stitch"/></filter>
        </defs>
        <rect width={W} height={H} fill="url(#water-wash)"/>
        <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}>
          <path className="map-land" d={wide?wideLand:land}/>
          <path className="map-grid" d={wide?wideGrid:graticule}/>
          <path className="map-coast" d={wide?wideLand:land}/>
          {era.territories.map(territory=><path className="map-territory" key={territory.name} d={outline(territory.outline)}
            style={{fill:colors[territory.tone%colors.length],stroke:colors[territory.tone%colors.length]}}><title>{territory.name} · 代表范围示意</title></path>)}
          {layers.ghost&&previous?.territories.map(territory=><path key={territory.name} className="map-ghost" d={outline(territory.outline)}><title>{previous.name} · {territory.name}旧界</title></path>)}
          {otherRivers.map(item=><path key={item.name} className="map-river" d={item.path}><title>{item.name}</title></path>)}
          {layers.river&&<path className="map-river yellow-river" d={yellowPaths[river]}><title>黄河 · {yellowRivers[river].name}</title></path>}
          {layers.route&&eraRoutes.map(route=><path className={'map-route '+route.kind} key={route.id} d={route.path}><title>{route.name}</title></path>)}
          <g className="map-annotations">
            {([['东海',[125,30]],['黄海',[124.2,35.5]],['南海',[115,18]],['青藏高原',[87,32]],['河西走廊',[99.8,38.5]]] as [string,Coordinates][]).map(([name,coord])=>{
              const [x,y]=projected(coord)
              return <text key={name} x={x} y={y}>{name}</text>
            })}
          </g>
          {era.territories.map(territory=>{
            const [x,y]=projected(territory.label)
            return <g key={territory.name} transform={`translate(${x} ${y}) scale(${unscale})`} className="polity-text"><text>{territory.name}</text></g>
          })}
          {layers.places&&places.map(place=>{
            const [x,y]=projected(place.coords)
            const isCapital=detailedPlaces.has(place.id)
            const selected=selectedPlace===place.id
            const annotated=isCapital||selected||camera.scale>1.85||featuredPlaces.has(place.id)
            return <g className={'map-place '+(selected?'picked ':'')+(isCapital?'capital':'')} key={place.id}
              transform={`translate(${x} ${y}) scale(${unscale})`} role="button" tabIndex={0} aria-label={'溯源'+place.name}
              onClick={()=>onPlace(place.id)} onKeyDown={event=>activate(event,()=>onPlace(place.id))}>
              <circle className="map-hit" r="10"/>
              {isCapital?<path className="place-mark" d="M0 -5 5 0 0 5 -5 0Z"/>:<circle className="place-mark" r="3"/>}
              {annotated&&<text x="8" y={isCapital?-6:3}>{isCapital ? era.capitals.find(capital=>Math.abs(capital.coords[0]-place.coords[0])<0.35&&Math.abs(capital.coords[1]-place.coords[1])<0.32)?.name : place.name}</text>}
              <title>{place.name} · {place.aliases.slice(0,3).join('／')}</title>
            </g>
          })}
          {layers.events&&events.map((event,index)=>{
            const [x,y]=projected(event.coords)
            const nearby=events.slice(0,index).filter(other=>Math.hypot(other.coords[0]-event.coords[0],other.coords[1]-event.coords[1])<0.17).length
            const selected=selectedEvent===event.id
            return <g className={'map-event '+(selected?'picked':'')} key={event.id}
              transform={`translate(${x-7*unscale+nearby*8*unscale} ${y-9*unscale-nearby*4*unscale}) scale(${unscale})`}
              role="button" tabIndex={0} aria-label={event.title} onClick={()=>onEvent(event.id)} onKeyDown={key=>activate(key,()=>onEvent(event.id))}>
              <circle className="map-hit" r="9"/><circle className="event-mark" r={selected?6:event.importance===3?4.1:3.2}/>
              {selected&&<circle className="event-halo" r="10"/>}<title>{event.title}</title>
            </g>
          })}
          {pinPosition&&locationPin&&<g className="map-place picked location-pin" aria-label={locationPin.name} transform={`translate(${pinPosition[0]} ${pinPosition[1]}) scale(${unscale})`}>
            <path className="place-mark" d="M0 -11 8 -3 0 7 -8 -3Z"/><text x="11" y="-8">{locationPin.name}</text>
          </g>}
        </g>
        <rect width={W} height={H} fill="url(#map-grain)" className="map-paper"/>
        <g className="compass-mark" transform="translate(52 66)" aria-label={compassTitle}>
          <circle r="22"/><path d="M0-19 4-2 17 0 4 2 0 18 -4 2 -17 0 -4-2Z"/><path className="north-arrow" d="M0-19 4-2 0 0Z"/>
          <text y="-28">北</text>
        </g>
      </svg>
      <div className="map-zoom" aria-label="缩放地图">
        <button className="icon-button" onClick={()=>zoom(1.25)} aria-label="放大地图" title="放大"><Plus size={18}/></button>
        <button className="icon-button" onClick={()=>zoom(0.8)} aria-label="缩小地图" title="缩小"><Minus size={18}/></button>
        <button className="icon-button" onClick={()=>setCamera(initialCamera)} aria-label="复位地图" title="复位"><LocateFixed size={17}/></button>
      </div>
      <div className="map-layer">
        {layersOpen&&<fieldset><legend>展卷图层</legend>
          {Object.entries(layerNames).map(([key,label])=>{
            const layer=key as keyof typeof layers
            return <label key={key}><input type="checkbox" checked={layers[layer]} onChange={()=>setLayers(current=>({...current,[layer]:!current[layer]}))}/>{label}</label>
          })}
          {layers.route&&<small>{eraRoutes.map(route=>route.name).join('、')||'此时期暂无专题路线'}</small>}
        </fieldset>}
        <button className="map-layer-toggle" aria-expanded={layersOpen} onClick={()=>setLayersOpen(!layersOpen)}><Layers3 size={16}/>图层</button>
      </div>
    </div>
    <div className="map-caption">
      <span><i className="dot-current"/>政权范围</span>
      <span><i className="dot-ghost"/>上一时期</span>
      <span><i className="dot-river"/>黄河 · {layers.river?yellowRivers[river].name:'已隐藏'}</span>
      <small title={era.mapNote}>{year!==era.mapYear ? '事件年与疆域断面分读' : '疆域为历史地理示意'}</small>
    </div>
  </section>
}

