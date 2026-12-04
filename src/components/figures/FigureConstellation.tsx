import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { eraById, eras } from '../../data/eras'
import { events } from '../../data/events'
import { figureById, figures, journeys } from '../../data/figures'
import type { Figure, Relation } from '../../types/history'
import { showYear } from '../../utils/display'
import { playSound } from '../../utils/soundEngine'
import { eraPalette, type AtlasLinks } from '../common/Exhibition'

const relationStyle: Record<Relation, [string, string]> = {
  师承: ['var(--river)', ''], 政敌: ['var(--rust)', '5 4'], 君臣: ['var(--polity-2)', ''],
  知己: ['var(--polity-3)', '2 4'], 文脉: ['var(--polity-6)', '9 4'], 亲族: ['var(--polity-4)', ''],
}
const presets: Record<string, (person: Figure) => boolean> = {
  全部人物: () => true,
  先秦诸子: person => ['laozi', 'kongzi', 'sunwu', 'shangyang'].includes(person.id),
  楚汉风云: person => ['xiangyu', 'liubang', 'qin-shi-huang', 'simaqian'].includes(person.id),
  三国群英: person => person.eraId === 'three-kingdoms' || person.id === 'caocao',
  魏晋风骨: person => ['jin-sixteen', 'northern-southern'].includes(person.eraId),
  盛唐诗坛: person => ['libai', 'dufu'].includes(person.id),
  两宋文武: person => ['northern-song', 'southern-song'].includes(person.eraId),
  明清转折: person => ['ming', 'qing'].includes(person.eraId),
  近代觉醒: person => person.eraId === 'modern' || ['lin-zexu', 'zeng-guofan'].includes(person.id),
}
const allRelations = figures.flatMap(person => person.relations.map(edge => ({ ...edge, from: person.id, to: edge.targetId })))
const edgeKey = (edge: typeof allRelations[number]) => [edge.from, edge.to].sort().join(':') + ':' + edge.type
const drawnRelations = [...new Map(allRelations.map(edge => [edgeKey(edge), edge])).values()]
interface Node extends SimulationNodeDatum { person: Figure }
interface Edge extends SimulationLinkDatum<Node> { type: Relation; key: string }
const width = 820
const height = 520
const defaultCamera = { x: 0, y: 0, scale: 1 }

export function FigureConstellation({ selectedId, onSelect, onAsk, onJourney, onEvent, onEra }: AtlasLinks & {
  selectedId?: string; onSelect: (id?: string) => void; onAsk: (id: string) => void; onJourney: (id: string) => void
}) {
  const [filter, setFilter] = useState('全部人物')
  const [relation, setRelation] = useState<Relation>()
  const show = useMemo(() => figures.filter(presets[filter] ?? (person => person.eraId === filter)), [filter])
  const selected = selectedId ? figureById[selectedId] : undefined
  const focus = (id: string) => {
    if (!show.some(person => person.id === id)) setFilter('全部人物')
    onSelect(id)
    playSound('pluck')
  }
  const connections = selected ? allRelations.filter(edge => edge.from === selected.id || edge.to === selected.id) : []
  const related = selected ? events.filter(event => event.figureIds.includes(selected.id)) : []
  const journey = journeys.find(item => selected && item.figureIds.includes(selected.id))
  return <section className="ruled-frame exhibit-sheet">
    <div className="exhibit-controls">
      <label className="exhibit-field">人物卷签<select value={filter} onChange={event => {
        const next = event.target.value
        setFilter(next)
        if (selected && !(presets[next] ?? ((person: Figure) => person.eraId === next))(selected)) onSelect(undefined)
        playSound('page')
      }}>
        <optgroup label="群像">{Object.keys(presets).map(name => <option key={name}>{name}</option>)}</optgroup>
        <optgroup label="朝代">{eras.map(era => <option key={era.id} value={era.id}>{era.name}</option>)}</optgroup>
      </select></label>
      <label className="exhibit-field">按姓名定位<select value={selectedId ?? ''} onChange={event => {
        if (event.target.value) focus(event.target.value)
        else onSelect(undefined)
      }}>
        <option value="">选择人物</option>
        {show.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <span className="exhibit-note">{show.length} 位人物</span>
    </div>
    <div className="exhibit-controls relation-legend" aria-label="关系高亮">
      {(Object.entries(relationStyle) as [Relation, [string, string]][]).map(([name, [color, dash]]) =>
        <button key={name} aria-pressed={name === relation} onClick={() => setRelation(name === relation ? undefined : name)}>
          <svg viewBox="0 0 25 8" aria-hidden="true"><path d="M0 4H25" stroke={color} strokeWidth="2.5" strokeDasharray={dash}/></svg>{name}
        </button>)}
    </div>
    <div className="exhibit-split">
      <ConstellationCanvas key={filter} people={show} selected={selectedId} relation={relation} onSelect={focus}/>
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

function ConstellationCanvas({ people, selected, relation, onSelect }: {
  people: Figure[]; selected?: string; relation?: Relation; onSelect: (id: string) => void
}) {
  const [camera, setCamera] = useState(defaultCamera)
  const [, paint] = useState(0)
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ node?: Node; id: number; x: number; y: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const { nodes, links, simulation } = useMemo(() => {
    const ids = new Set(people.map(person => person.id))
    const nodes: Node[] = people.map(person => ({ person }))
    const links: Edge[] = drawnRelations.filter(edge => ids.has(edge.from) && ids.has(edge.to))
      .map(edge => ({ source: edge.from, target: edge.to, type: edge.type, key: edgeKey(edge) }))
    const simulation = forceSimulation(nodes).stop()
      .force('link', forceLink<Node, Edge>(links).id(node => node.person.id).distance(people.length > 15 ? 55 : 95))
      .force('charge', forceManyBody<Node>().strength(people.length > 15 ? -48 : -95))
      .force('center', forceCenter(width / 2, height / 2))
      .force('collision', forceCollide<Node>(people.length > 15 ? 21 : 34))
    simulation.tick(250)
    const size = Math.max(...nodes.map(node => Math.max(Math.abs(node.x! - width / 2) / (width / 2 - 40), Math.abs(node.y! - height / 2) / (height / 2 - 36))), 1)
    for (const node of nodes) {
      node.x = (node.x! - width / 2) / size + width / 2
      node.y = (node.y! - height / 2) / size + height / 2
    }
    return { nodes, links, simulation }
  }, [people])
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
      current.node.fx = (x - camera.x) / camera.scale
      current.node.fy = (y - camera.y) / camera.scale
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
  const neighbors = new Set(allRelations.filter(edge => edge.from === selected || edge.to === selected)
    .flatMap(edge => [edge.from, edge.to]))
  const relationPeople = new Set(links.filter(edge => edge.type === relation)
    .flatMap(edge => [(edge.source as Node).person.id, (edge.target as Node).person.id]))
  return <div className="constellation">
    <div className="exhibit-controls constellation-tools" aria-label="星图视野">
      <button aria-label="放大星图" onClick={() => zoom(1.25)}><Plus size={15}/></button>
      <button aria-label="缩小星图" onClick={() => zoom(.8)}><Minus size={15}/></button>
      <button aria-label="复位星图视野" onClick={() => { setCamera(defaultCamera); suppressClick.current = false }}><RotateCcw size={15}/></button>
    </div>
    <svg ref={svg} className="constellation-map" viewBox={`0 0 ${width} ${height}`} aria-label="可拖拽与缩放的人物关系星图"
      onPointerDown={event => start(event)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
      onPointerLeave={() => { if (!drag.current?.moved) stop() }}>
      <rect width={width} height={height} fill="transparent"/>
      <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}>
        {links.map(edge => {
          const a = edge.source as Node
          const b = edge.target as Node
          const [color, dash] = relationStyle[edge.type]
          const active = (!selected || a.person.id === selected || b.person.id === selected) && (!relation || relation === edge.type)
          return <line key={edge.key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeDasharray={dash}
            strokeWidth={selected || relation ? 2.5 : 1.5} opacity={active ? 1 : .16}/>
        })}
        {nodes.map(node => {
          const person = node.person
          const active = person.id === selected
          const faded = !active && (selected && !neighbors.has(person.id) || relation && !relationPeople.has(person.id))
          return <g key={person.id} className="svg-action constellation-node era-scope" style={eraPalette(eraById[person.eraId])}
            transform={`translate(${node.x} ${node.y})`} opacity={faded ? .28 : 1}
            role="button" tabIndex={0} aria-label={person.name} aria-pressed={active} onPointerDown={event => start(event, node)}
            onClick={() => { if (!suppressClick.current) onSelect(person.id) }} onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(person.id) }
            }}>
            <circle r="18" fill="transparent"/><circle r={active ? 8 : 5} fill={active ? 'var(--rust)' : 'var(--era-fill)'} stroke="var(--surface)" strokeWidth="1.6"/>
            <text y="17">{person.name}</text>
          </g>
        })}
      </g>
    </svg>
    <p className="exhibit-note">拖动人物或空白处，滚轮缩放。跨时代连线表示文脉等关系，可从档案继续追查。</p>
  </div>
}
