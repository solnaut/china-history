import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { geoConicEqualArea, geoGraticule10, geoPath } from 'd3-geo'
import { curveCatmullRomClosed, line } from 'd3-shape'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import atlas from 'world-atlas/countries-110m.json'
import { Layers3, LocateFixed, Minus, Plus } from 'lucide-react'
import { places, rivers, routes, yellowRivers } from '../../data/geography'
import type { Coordinates, Era, HistoryEvent, RiverId } from '../../types/history'
import { placeLabel, type LabelBox } from '../../utils/mapLabels'

const W=900
const H=528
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
const outline=line<Coordinates>().x(point=>projected(point)[0]).y(point=>projected(point)[1])
  .curve(curveCatmullRomClosed.alpha(.5))
const routePaths=routes.map(route=>({...route,path:geographicLine(route.coords)}))
const riverPaths=rivers.map(river=>({...river,path:geographicLine(river.coords)}))
const yellowPaths=Object.fromEntries(Object.entries(yellowRivers).map(([id,river])=>[id,geographicLine(river.coords)]))
const colors=['var(--era-fill)','var(--polity-2)','var(--polity-3)','var(--polity-4)','var(--polity-5)','var(--polity-6)','var(--polity-7)']
const layerNames={ghost:'疆域残影',river:'水系改道',route:'丝路、运河、长城',places:'全显名城地名',events:'事件点'}
const terrain: [string, Coordinates][]=[['东海',[126,29]],['黄海',[124.2,35.5]],['南海',[115,18]],['青藏高原',[87,32]],['河西走廊',[99.8,38.5]]]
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
  placard:ReactNode
}
export function HistoricalMap({era,previous,year,river,events,selectedEvent,selectedPlace,locationPin,focus,onEvent,onPlace,placard}:Props) {
  const [layers,setLayers]=useState({ghost:true,river:true,route:false,places:false,events:true})
  const [layersOpen,setLayersOpen]=useState(false)
  const [camera,setCamera]=useState(initialCamera)
  const [dragging,setDragging]=useState(false)
  const [hovered,setHovered]=useState<string>()
  const [viewport,setViewport]=useState({width:W,height:H,offset:0,placardWidth:262,placardHeight:155})
  const svgRef=useRef<SVGSVGElement>(null)
  const placardRef=useRef<HTMLDivElement>(null)
  const drag=useRef<{id:number; x:number; y:number; didMove:boolean}|null>(null)
  const viewHeight=viewport.height/viewport.width*W
  const top=(H-viewHeight)/2
  const unit=W/viewport.width

  function zoom(next:number,cx=W/2,cy=H/2) {
    setCamera(current=>{
      const scale=limit(current.scale*next,0.9,4.4)
      return {x:cx-(cx-current.x)*scale/current.scale,y:cy-(cy-current.y)*scale/current.scale,scale}
    })
  }
  useEffect(()=>{
    const svg=svgRef.current
    if(!svg) return
    const card=placardRef.current
    const measure=()=>{
      const {width,height}=svg.getBoundingClientRect()
      const bounds=card?.getBoundingClientRect()
      if(width&&height) setViewport({width,height,offset:svg.getBoundingClientRect().top-(svg.parentElement?.getBoundingClientRect().top??0),
        placardWidth:bounds?.width??0,placardHeight:bounds?.height??0})
    }
    const observer=new ResizeObserver(measure)
    observer.observe(svg)
    if(card) observer.observe(card)
    measure()
    const wheel=(event:WheelEvent)=>{
      event.preventDefault()
      const screen=svg.getScreenCTM()?.inverse()
      if(!screen) return
      const cursor=new DOMPoint(event.clientX,event.clientY).matrixTransform(screen)
      zoom(Math.pow(1.0014,-event.deltaY),cursor.x,cursor.y)
    }
    svg.addEventListener('wheel',wheel,{passive:false})
    return ()=>{observer.disconnect();svg.removeEventListener('wheel',wheel)}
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
  const screen=(coords:Coordinates)=>{
    const [x,y]=projected(coords)
    return [x*camera.scale+camera.x,y*camera.scale+camera.y]
  }
  const eraRoutes=routePaths.filter(route=>route.eraIds.includes(era.id))
  const capitals=era.capitals.map(capital=>({...capital,point:screen(capital.coords),place:places.find(place=>
    Math.abs(place.coords[0]-capital.coords[0])<.35&&Math.abs(place.coords[1]-capital.coords[1])<.32)}))
  const dots=places.filter(place=>!capitals.some(capital=>capital.place?.id===place.id))
  const needles=layers.events?events.map((event,index)=>{
    const [x,y]=screen(event.coords)
    const nearby=events.slice(0,index).filter(other=>Math.hypot(other.coords[0]-event.coords[0],other.coords[1]-event.coords[1])<.17).length
    return {event,x:x+(-7+nearby*11)*unit,y:y+(-8-nearby*5)*unit}
  }):[]
  const frame={x:8*unit,y:top+8*unit,width:W-16*unit,height:viewHeight-16*unit}
  const compassY=viewport.width>560?176:40
  const occupied:LabelBox[]=[...capitals.map(({point:[x,y]})=>({x:x-8*unit,y:y-8*unit,width:16*unit,height:16*unit})),
    ...needles.map(({x,y})=>({x:x-6*unit,y:y-6*unit,width:12*unit,height:12*unit}))]
  if(viewport.width>560) occupied.push({x:0,y:top,width:(viewport.placardWidth+22)*unit,height:(viewport.placardHeight+22)*unit})
  occupied.push({x:W-70*unit,y:top+(compassY-33)*unit,width:60*unit,height:60*unit})
  occupied.push(viewport.width>560?{x:W-53*unit,y:top,width:53*unit,height:122*unit}:
    {x:W-52*unit,y:top+viewHeight-135*unit,width:52*unit,height:135*unit})
  function labelAt(name:string,x:number,y:number,fontSize:number,gap=0) {
    const box=placeLabel(x/unit,y/unit,(name.length*fontSize+12),fontSize+8,
      occupied.map(box=>({x:box.x/unit,y:box.y/unit,width:box.width/unit,height:box.height/unit})),
      {x:frame.x/unit,y:frame.y/unit,width:frame.width/unit,height:frame.height/unit},gap)
    if(!box) return
    const placed={x:box.x*unit,y:box.y*unit,width:box.width*unit,height:box.height*unit}
    occupied.push(placed)
    return {...placed,cx:placed.x+placed.width/2,cy:placed.y+placed.height/2}
  }
  const capitalLabels=capitals.map(capital=>({...capital,label:labelAt(capital.name,capital.point[0],capital.point[1],13,18)}))
  const pin=locationPin?screen(locationPin.coords):undefined
  const pinLabel=pin&&locationPin?labelAt(locationPin.name,pin[0],pin[1],12,18):undefined
  const siteLabels=dots.map(place=>{
    const [x,y]=screen(place.coords)
    return {place,x,y,label:layers.places||camera.scale>1.6||selectedPlace===place.id?labelAt(place.name,x,y,11,18):undefined}
  })
  const polityLabels=era.territories.map(territory=>{
    const [x,y]=screen(territory.label)
    return {name:territory.name,label:labelAt(territory.name,x,y,25,capitals.some(capital=>
      Math.hypot(capital.point[0]-x,capital.point[1]-y)<48*unit)?48:0)}
  })
  const terrainLabels=terrain.map(([name,coords])=>{
    const [x,y]=screen(coords)
    return {name,label:labelAt(name,x,y,12)}
  })
  const pinPosition=locationPin?projected(locationPin.coords):undefined
  const wide=Boolean(pinPosition&&(pinPosition[0]<0||pinPosition[0]>W||pinPosition[1]<0||pinPosition[1]>H))
  const otherRivers=layers.river ? riverPaths : []
  return <section className="map-frame ruled-frame" aria-label="交互式古舆图">
    <div className="map-canvas">
      <div className="map-placard-slot" ref={placardRef}>{placard}</div>
      <svg ref={svgRef} className={dragging?'historical-map dragging':'historical-map'} viewBox={`0 ${top} ${W} ${viewHeight}`}
        role="group" aria-label={era.name+'地图，可拖动或滚轮缩放'}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
        <defs>
          <radialGradient id="water-wash" cx=".49" cy=".48" r=".76"><stop className="water-center"/><stop offset="1" className="water-edge"/></radialGradient>
          <linearGradient id="land-wash" x2=".85" y2="1"><stop stopColor="var(--land-light)"/><stop offset="1" stopColor="var(--land)"/></linearGradient>
          {colors.map((color,i)=><radialGradient id={'polity-wash-'+i} key={color} r=".7">
            <stop stopColor={color} stopOpacity=".31"/><stop offset="1" stopColor={color} stopOpacity=".67"/>
          </radialGradient>)}
          <pattern id="map-grain" width="160" height="160" patternUnits="userSpaceOnUse">
            <rect width="160" height="160" filter="url(#map-turbulence)" opacity=".19"/>
          </pattern>
          <filter id="map-turbulence"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" stitchTiles="stitch"/></filter>
        </defs>
        <rect y={top} width={W} height={viewHeight} fill="url(#water-wash)"/>
        <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}>
          <path className="map-land" d={wide?wideLand:land}/>
          <path className="map-grid" d={wide?wideGrid:graticule}/>
          <path className="map-coast" d={wide?wideLand:land}/>
          {era.territories.map(territory=><path className="map-territory" key={territory.name} d={outline(territory.outline)??undefined}
            style={{fill:'url(#polity-wash-'+territory.tone%colors.length+')',stroke:colors[territory.tone%colors.length]}}><title>{territory.name} · 代表范围示意</title></path>)}
          {layers.ghost&&previous?.territories.map(territory=><path key={territory.name} className="map-ghost" d={outline(territory.outline)??undefined}><title>{previous.name} · {territory.name}旧界</title></path>)}
          {otherRivers.map(item=><path key={item.name} className="map-river" d={item.path}><title>{item.name}</title></path>)}
          {layers.river&&<path className="map-river yellow-river" d={yellowPaths[river]}><title>黄河 · {yellowRivers[river].name}</title></path>}
          {layers.route&&eraRoutes.map(route=><path className={'map-route '+route.kind} key={route.id} d={route.path}><title>{route.name}</title></path>)}
        </g>
        <rect y={top} width={W} height={viewHeight} fill="url(#map-grain)" className="map-paper"/>
        {terrainLabels.map(({name,label})=>label&&<text key={name} className="map-annotations" x={label.cx} y={label.cy} style={{fontSize:12*unit}}>{name}</text>)}
        {polityLabels.map(({name,label})=>label&&<text key={name} className="polity-text" x={label.cx} y={label.cy} style={{fontSize:25*unit}}>{name}</text>)}
        {siteLabels.map(({place,x,y,label})=><g className={'map-place minor '+(selectedPlace===place.id?'picked':'')} key={place.id}
          role="button" tabIndex={0} aria-label={'溯源'+place.name} onClick={()=>onPlace(place.id)} onKeyDown={event=>activate(event,()=>onPlace(place.id))}>
          <g transform={`translate(${x} ${y}) scale(${unit})`}><circle className="map-hit" r="7"/><circle className="place-mark" r="2"/></g>
          {label&&<text x={label.cx} y={label.cy} style={{fontSize:11*unit}}>{place.name}</text>}
          <title>{place.name} · {place.aliases.slice(0,3).join('／')}</title>
        </g>)}
        {capitalLabels.map(({name,point:[x,y],place,label})=><g className="map-place capital" key={name}
          role={place?'button':undefined} tabIndex={place?0:undefined} aria-label={'都城 '+name}
          onClick={place?()=>onPlace(place.id):undefined} onKeyDown={place?event=>activate(event,()=>onPlace(place.id)):undefined}>
          {label&&<><path className="capital-guide" d={`M${x},${y} L${label.cx},${label.cy}`}/>
            <rect className="capital-tag" x={label.x} y={label.y} width={label.width} height={label.height} rx={7*unit}/>
            <text x={label.cx} y={label.cy} style={{fontSize:13*unit}}>{name}</text></>}
          <g transform={`translate(${x} ${y}) scale(${unit})`}>
            <circle className="map-hit" r="9"/><path className="place-mark" d="M0 -7 2 -2 7 0 2 2 0 7 -2 2 -7 0 -2 -2Z"/>
          </g><title>{name}</title>
        </g>)}
        {needles.map(({event,x,y})=>{
          const selected=selectedEvent===event.id
          return <g className={'map-event '+(selected?'picked':'')} key={event.id} transform={`translate(${x} ${y}) scale(${unit})`}
            role="button" tabIndex={0} aria-label={event.title} onClick={()=>onEvent(event.id)} onKeyDown={key=>activate(key,()=>onEvent(event.id))}
            onMouseEnter={()=>setHovered(event.id)} onMouseLeave={()=>setHovered(undefined)} onFocus={()=>setHovered(event.id)} onBlur={()=>setHovered(undefined)}>
            <circle className="map-hit" r="7"/><circle className="event-mark" r={selected?5:3.7}/>
            <circle className="event-halo" r={selected?11:7}/>
          </g>
        })}
        {pin&&locationPin&&<g className="map-place picked location-pin" aria-label={locationPin.name}>
          <path className="place-mark" d="M0 -11 8 -3 0 7 -8 -3Z" transform={`translate(${pin.join(' ')}) scale(${unit})`}/>
          {pinLabel&&<text x={pinLabel.cx} y={pinLabel.cy} style={{fontSize:12*unit}}>{locationPin.name}</text>}
        </g>}
        <g className="compass-mark" transform={`translate(${W-41*unit} ${top+compassY*unit}) scale(${unit})`} aria-label={compassTitle}>
          <circle r="22"/><path d="M0-19 4-2 17 0 4 2 0 18 -4 2 -17 0 -4-2Z"/><path className="north-arrow" d="M0-19 4-2 0 0Z"/>
          <text y="-28">北</text>
        </g>
      </svg>
      {needles.filter(item=>item.event.id===hovered).map(({event,x,y})=><output className="map-tooltip" key={event.id} aria-hidden="true"
        style={{left:`clamp(74px, ${x/W*100}%, calc(100% - 74px))`,top:viewport.offset+limit((y-top)/unit,40,viewport.height-6)}}>{event.title}</output>)}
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

