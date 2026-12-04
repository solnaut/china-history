import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { ChevronDown, Minus, Plus, RotateCcw, Search } from 'lucide-react'
import { eraById, eras } from '../../data/eras'
import { events } from '../../data/events'
import { figureById, figures, journeys } from '../../data/figures'
import type { Figure, Relation } from '../../types/history'
import { showYear } from '../../utils/display'
import { playSound } from '../../utils/soundEngine'
import { allRelations, constellationHeight as height, constellationWidth as width, simulateConstellation, type ConstellationNode as Node } from './constellationLayout'
import { Choices, eraPalette, type AtlasLinks } from '../common/Exhibition'

const relationStyle: Record<Relation, [string, string]> = {
  师承: ['var(--river)', ''], 政敌: ['var(--rust)', '5 4'], 君臣: ['var(--polity-2)', ''],
  知己: ['var(--polity-3)', '2 4'], 文脉: ['var(--polity-6)', '9 4'], 亲族: ['var(--polity-4)', ''],
}
const presets: Record<string, (person: Figure) => boolean> = {
  全部星河: () => true,
  先秦诸子: person => ['spring-autumn', 'warring-states'].includes(person.eraId),
  楚汉风云: person => ['qin', 'western-han'].includes(person.eraId),
  三国群英: person => person.eraId === 'three-kingdoms' || person.id === 'caocao',
  魏晋风骨: person => ['jin-sixteen', 'northern-southern'].includes(person.eraId),
  盛唐风华: person => person.eraId === 'tang',
  两宋文武: person => ['northern-song', 'southern-song'].includes(person.eraId),
  明清风云: person => ['ming', 'qing'].includes(person.eraId),
  近代觉醒: person => person.eraId === 'modern' || ['lin-zexu', 'zeng-guofan'].includes(person.id),
}
const presetNames = Object.keys(presets)
const defaultCamera = { x: 0, y: 0, scale: 1 }

export function FigureConstellation({ selectedId, onSelect, onAsk, onJourney, onEvent, onEra }: AtlasLinks & {
  selectedId?: string; onSelect: (id: string) => void; onAsk: (id: string) => void; onJourney: (id: string) => void
}) {
  const [filter, setFilter] = useState('全部星河')
  const [query, setQuery] = useState('')
  const [relation, setRelation] = useState<Relation>()
  const [highlight, setHighlight] = useState(Boolean(selectedId && selectedId !== 'su-shi'))
  const show = useMemo(() => {
    const text = query.trim().toLowerCase()
    return figures.filter(person => (presets[filter]?.(person) ?? person.eraId === filter) &&
      (!text || [person.name, person.courtesy, person.id].some(value => value.toLowerCase().includes(text))))
  }, [filter, query])
  const selected = show.find(person => person.id === selectedId) ?? show[0]
  const focus = (id: string) => {
    if (!show.some(person => person.id === id)) { setFilter('全部星河'); setQuery('') }
    setHighlight(id !== selected?.id || !highlight)
    onSelect(id)
    playSound('pluck')
  }
  const changeFilter = (next: string) => {
    setFilter(next)
    setHighlight(false)
    setQuery('')
  }
  const connections = selected ? allRelations.filter(edge => edge.from === selected.id || edge.to === selected.id) : []
  const related = selected ? events.filter(event => event.figureIds.includes(selected.id)) : []
  const journey = journeys.find(item => selected && item.figureIds.includes(selected.id))
  return <section className="constellation-exhibit">
    <div className="constellation-filters">
      <Choices label="人物群像" items={presetNames} active={presetNames.indexOf(filter)} onChange={index=>changeFilter(presetNames[index])}/>
      <details className="era-filter">
        <summary>{eraById[filter as keyof typeof eraById]?.name ?? '按朝代'}<ChevronDown size={14}/></summary>
        <div className="era-filter-menu" aria-label="按朝代筛选">
          {eras.map(era=><button key={era.id} aria-pressed={filter===era.id} onClick={event=>{
            changeFilter(era.id)
            event.currentTarget.closest('details')?.removeAttribute('open')
          }}>{era.name}</button>)}
        </div>
      </details>
      <label className="figure-search"><Search size={15}/><input value={query} type="search" placeholder="查找人物" aria-label="人物快搜"
        onChange={event=>{setQuery(event.target.value);setHighlight(false)}}/></label>
    </div>
    <div className="exhibit-split constellation-split">
      {show.length ? <ConstellationCanvas key={filter} people={show} selected={selected?.id} highlight={highlight}
        relation={relation} onSelect={focus} onRelation={setRelation}/> : <p className="constellation-empty">此范围内未找到人物。可清除姓名或改选群像。</p>}
      <aside className="exhibit-annotation era-scope" style={selected ? eraPalette(eraById[selected.eraId]) : undefined}>
        {selected ? <>
          <button className="text-action" onClick={() => onEra(selected.eraId)}>{eraById[selected.eraId].name}</button>
          <h2>{selected.name}</h2>
          <p>{selected.life} · {selected.courtesy}</p><p>{selected.highlight}</p><p><b>代表作与文物</b>　{selected.work}</p>
          <div className="exhibit-controls">
            <button onClick={() => onAsk(selected.id)}>向 TA 请教</button>
            {journey && <button onClick={() => onJourney(journey.id)}>追踪万里行迹</button>}
          </div>
          <h3>一跳关系</h3>
          {connections.map(edge => {
            const other = figureById[edge.from === selected.id ? edge.to : edge.from]
            return <div className="person-relation" key={edge.from + ':' + edge.to + ':' + edge.type}>
              <button onClick={() => focus(other.id)}>{edge.type} · {other.name}</button><p>{edge.note}</p>
            </div>
          })}
          <h3>相关历史事件</h3>
          {related.length ? related.map(event => <button key={event.id} className="event-index" onClick={() => onEvent(event.id)}>
            <time>{showYear(event.year)}</time><span>{event.title}</span><span aria-hidden="true">›</span>
          </button>) : <p className="exhibit-note">本卷暂无直接关联纪事。</p>}
        </> : <><h2>人物档案</h2><p>点选星图中的人物，展开与其直接相连的关系。</p></>}
      </aside>
    </div>
  </section>
}

function ConstellationCanvas({ people, selected, highlight, relation, onSelect, onRelation }: {
  people: Figure[]; selected?: string; highlight: boolean; relation?: Relation; onSelect: (id: string) => void
  onRelation: (relation?: Relation) => void
}) {
  const [camera, setCamera] = useState(defaultCamera)
  const [, paint] = useState(0)
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ node?: Node; id: number; x: number; y: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const { nodes, links, simulation } = useMemo(() => simulateConstellation(people), [people])
  useEffect(() => {
    simulation.on('tick', () => paint(count => count + 1))
    return () => { simulation.on('tick', null).stop() }
  }, [simulation])
  useEffect(() => {
    const node = nodes.find(item => item.person.id === selected)
    if (!node) return
    setCamera(current => {
      const x = node.x! * current.scale + current.x
      const y = node.y! * current.scale + current.y
      if (x >= 25 && x <= width - 25 && y >= 25 && y <= height - 25) return current
      return { ...current, x: width / 2 - node.x! * current.scale, y: height / 2 - node.y! * current.scale }
    })
  }, [nodes, selected])
  function zoom(factor: number, x = width / 2, y = height / 2) {
    setCamera(current => {
      const scale = Math.max(.65, Math.min(4, current.scale * factor))
      const ratio = scale / current.scale
      return { scale, x: x - (x - current.x) * ratio, y: y - (y - current.y) * ratio }
    })
  }
  function localPoint(clientX: number, clientY: number) {
    const point = new DOMPoint(clientX, clientY)
    const matrix = svg.current?.getScreenCTM()
    return matrix ? point.matrixTransform(matrix.inverse()) : point
  }
  useEffect(() => {
    const surface = svg.current
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const { x, y } = localPoint(event.clientX, event.clientY)
      zoom(event.deltaY < 0 ? 1.13 : 1 / 1.13, x, y)
    }
    surface?.addEventListener('wheel', wheel, { passive: false })
    return () => surface?.removeEventListener('wheel', wheel)
  }, [])
  function start(event: PointerEvent<SVGSVGElement | SVGGElement>, node?: Node) {
    if (event.button !== 0) return
    event.stopPropagation()
    const { x, y } = localPoint(event.clientX, event.clientY)
    suppressClick.current = false
    drag.current = { node, id: event.pointerId, x, y, moved: false }
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const current = drag.current
    if (!current || event.pointerId !== current.id) return
    const { x, y } = localPoint(event.clientX, event.clientY)
    const dx = x - current.x
    const dy = y - current.y
    if (!current.moved && Math.hypot(dx, dy) < 4) return
    if (!current.moved) {
      event.currentTarget.setPointerCapture(event.pointerId)
      current.moved = true
    }
    current.x = x
    current.y = y
    if (current.node) {
      current.node.fx = Math.max(42,Math.min(width-42,(x - camera.x) / camera.scale))
      current.node.fy = Math.max(38,Math.min(height-62,(y - camera.y) / camera.scale))
      simulation.alphaTarget(.12).restart()
    } else setCamera(value => ({ ...value, x: value.x + dx, y: value.y + dy }))
  }
  function stop() {
    const current = drag.current
    if (!current) return
    if (current.node) {
      current.node.fx = null
      current.node.fy = null
      simulation.alphaTarget(0)
    }
    suppressClick.current = current.moved
    drag.current = null
  }
  const neighbors = new Set(allRelations.filter(edge => (!relation || relation === edge.type) && (edge.from === selected || edge.to === selected))
    .flatMap(edge => [edge.from, edge.to]))
  const relationPeople = new Set(links.filter(edge => edge.type === relation)
    .flatMap(edge => [(edge.source as Node).person.id, (edge.target as Node).person.id]))
  return <div className="constellation ruled-frame">
    <div className="exhibit-controls constellation-tools" aria-label="星图视野">
      <button aria-label="放大星图" onClick={() => zoom(1.25)}><Plus size={15}/></button>
      <button aria-label="缩小星图" onClick={() => zoom(.8)}><Minus size={15}/></button>
      <button aria-label="复位星图视野" onClick={() => { setCamera(defaultCamera); suppressClick.current = false }}><RotateCcw size={15}/></button>
    </div>
    <svg ref={svg} className="constellation-map" viewBox={`0 0 ${width} ${height}`} aria-label="可拖拽与缩放的人物关系星图"
      onPointerDown={event => start(event)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
      onPointerLeave={() => { if (!drag.current?.moved) stop() }}>
      <defs><linearGradient id="constellation-band"><stop stopColor="var(--era-secondary)" stopOpacity="0"/>
        <stop offset=".46" stopColor="var(--era-secondary)" stopOpacity=".32"/><stop offset="1" stopColor="var(--era-secondary)" stopOpacity="0"/>
      </linearGradient></defs>
      <rect width={width} height={height} fill="transparent"/>
      <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}>
        <path className="constellation-band" d={`M12 ${height/2}H${width-12}`} stroke="url(#constellation-band)"/>
        {['先秦','秦汉','魏晋','隋唐','宋元','明清','近现代'].map((label,i)=>
          <text className="constellation-era" x={74+i*169} y={height-12} key={label}>{label}</text>)}
        {links.map(edge => {
          const a = edge.source as Node
          const b = edge.target as Node
          const [color, dash] = relationStyle[edge.type]
          const connected = a.person.id === selected || b.person.id === selected
          const active = (!highlight || connected) && (!relation || relation === edge.type)
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
          const bend = Math.min(38, Math.hypot(a.x-b.x,a.y-b.y) * .14)
          const direction = a.x < b.x ? 1 : -1
          return <g key={edge.key} opacity={active ? highlight || relation ? .88 : .44 : .13}>
            <path d={`M${a.x},${a.y} Q${mx},${my-bend*direction} ${b.x},${b.y}`} fill="none"
              stroke={color} strokeDasharray={dash} strokeWidth={active && (highlight || relation) ? 2.25 : 1.4}/>
            {highlight && connected && active && <text className="constellation-relation-label" x={mx} y={my-bend*direction/2}>{edge.type}</text>}
          </g>
        })}
        {nodes.map(node => {
          const person = node.person
          const active = person.id === selected
          const faded = !active && (highlight && !neighbors.has(person.id) || relation && !relationPeople.has(person.id))
          return <g key={person.id} className="svg-action constellation-node era-scope" style={eraPalette(eraById[person.eraId])}
            transform={`translate(${node.x} ${node.y})`} opacity={faded ? .16 : 1}
            role="button" tabIndex={0} aria-label={person.name} aria-pressed={active} onPointerDown={event => start(event, node)}
            onClick={() => { if (!suppressClick.current) onSelect(person.id) }} onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(person.id) }
            }}>
            <circle className="constellation-medallion" r="20"/>
            <circle className="constellation-medallion-ring" r="16"/>
            <text className="constellation-surname" y="1">{person.name[0]}</text>
            <rect className="constellation-nameplate" width={Math.min(76,person.name.length*15+13)} x={-Math.min(76,person.name.length*15+13)/2} y="22" height="21" rx="10.5"/>
            <text className="constellation-name" y="33">{person.name}</text>
          </g>
        })}
      </g>
    </svg>
    <div className="exhibit-controls relation-legend" aria-label="关系高亮">
      {(Object.entries(relationStyle) as [Relation, [string, string]][]).map(([name,[color,dash]])=>
        <button key={name} aria-pressed={name===relation} onClick={()=>onRelation(name===relation?undefined:name)}>
          <svg viewBox="0 0 25 8" aria-hidden="true"><path d="M0 4H25" stroke={color} strokeWidth="2.5" strokeDasharray={dash}/></svg>{name}
        </button>)}
    </div>
  </div>
}
