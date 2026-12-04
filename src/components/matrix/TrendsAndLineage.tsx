import { useId, useMemo, useState } from 'react'
import { area, curveMonotoneX, line } from 'd3-shape'
import { eraById, eras } from '../../data/eras'
import { inventions, schools } from '../../data/topics'
import type { Era, EraId, TopicNode } from '../../types/history'
import { showSpan } from '../../utils/display'
import { Choices, eraPalette } from '../common/Exhibition'

const series = [
  { key: 'territory', label: '疆域', color: 'var(--river)', dash: '' },
  { key: 'population', label: '人口', color: 'var(--rust)', dash: '7 4' },
  { key: 'culture', label: '文化', color: 'var(--polity-6)', dash: '' },
  { key: 'technology', label: '科技', color: 'var(--polity-2)', dash: '2 4' },
] as const
const chartX = (index: number) => 42 + index * 43
const chartY = (index: number) => 249 - index * 2.2
const maxPopulation = Math.max(...eras.map(era => era.strength.population))
const trendLine = line<[number,number]>().curve(curveMonotoneX)
const trendArea = area<[number,number]>().x(point=>point[0]).y0(249).y1(point=>point[1]).curve(curveMonotoneX)

export function TrendsAndLineage({ onEra }: { onEra: (id: EraId) => void }) {
  return <>
    <div className="ruled-frame exhibit-sheet"><TrendChart onEra={onEra}/></div>
    <div className="ruled-frame exhibit-sheet"><Lineage onEra={onEra}/></div>
  </>
}

function TrendChart({ onEra }: { onEra: (id: EraId) => void }) {
  const [selected, setSelected] = useState(12)
  const [hovered, setHovered] = useState<number>()
  const [linear, setLinear] = useState(false)
  const wash = useId()
  const era = eras[hovered ?? selected]
  const values = (item: Era, metric: typeof series[number]['key']) => metric !== 'population' ? item.strength[metric] : linear ?
    100 * item.strength.population / maxPopulation : 100 * Math.log10(item.strength.population + 1) / Math.log10(maxPopulation + 1)
  return <section>
    <div className="exhibit-toolbar"><h2>国运四维</h2>
      <Choices label="人口纵轴" items={['人口对数', '人口线性']} active={Number(linear)} onChange={index => setLinear(Boolean(index))}/>
    </div>
    <div className="exhibit-controls trend-legend">{series.map(item => <span key={item.key}>
      <svg viewBox="0 0 25 8" aria-hidden="true"><path d="M0 4H25" stroke={item.color} strokeWidth="3" strokeDasharray={item.dash}/></svg>{item.label}
    </span>)}</div>
    <div className="chart-scroll"><div className="trend-chart"><svg viewBox="0 0 900 327" aria-label="二十时期疆域、人口、文化和科技折线">
      <defs>{series.map(item=><linearGradient key={item.key} id={wash+item.key} x2="0" y2="1">
        <stop stopColor={item.color} stopOpacity=".19"/><stop offset="1" stopColor={item.color} stopOpacity=".01"/>
      </linearGradient>)}</defs>
      {[0,25,50,75,100].map(value => <g key={value}><path d={`M36 ${chartY(value)}H880`} stroke="var(--line-dark)" strokeOpacity=".45"/>
        <text x="28" y={chartY(value) + 4} textAnchor="end">{value}</text></g>)}
      {series.map(item => {
        const points=eras.map((period,i):[number,number]=>[chartX(i),chartY(values(period,item.key))])
        return <g key={item.key}><path d={trendArea(points)??undefined} fill={`url(#${wash+item.key})`}/>
          <path d={trendLine(points)??undefined} fill="none" stroke={item.color} strokeWidth="2.6" strokeDasharray={item.dash} strokeLinecap="round"/></g>
      })}
      {eras.map((period, index) => <g key={period.id} className="svg-action" role="button" tabIndex={0} aria-label={period.name}
        aria-pressed={index === selected} onPointerEnter={() => setHovered(index)} onPointerLeave={() => setHovered(undefined)}
        onFocus={()=>setHovered(index)} onBlur={()=>setHovered(undefined)}
        onClick={() => setSelected(index)} onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(index) }
        }}>
        {era === period && <><path d={`M${chartX(index)} 26V249`} stroke="var(--rust)" strokeOpacity=".55"/>
          {series.map(item => <circle key={item.key} cx={chartX(index)} cy={chartY(values(period,item.key))} r="4" fill={item.color} stroke="var(--surface)"/>)}</>}
        <text transform={`translate(${chartX(index)} 265) rotate(48)`}>{period.name}</text>
        <rect x={chartX(index)-17} y="20" width="34" height="300" fill="transparent"/>
      </g>)}
    </svg>{hovered!==undefined&&<div className="trend-tooltip" style={{left:`clamp(90px,${chartX(hovered)/9}%,calc(100% - 90px))`}} aria-hidden="true">
      <strong>{era.name}</strong>{series.map(item=><span key={item.key}>{item.label} {era.strength[item.key]}{item.key==='population'?' 百万':''}</span>)}
    </div>}</div></div>
    <p className="exhibit-note">横轴依展陈顺序等距排列；人口按最大值归一后绘于同轴，读数见下方。</p>
    <div className="exhibit-annotation era-scope trend-readout" style={eraPalette(era)}>
      <label className="exhibit-field">读取时期<select value={eras[selected].id} onChange={event => {
        setSelected(eras.findIndex(item => item.id === event.target.value)); setHovered(undefined)
      }}>{eras.map(period => <option key={period.id} value={period.id}>{period.name}</option>)}</select></label>
      <h3>{era.name} · {showSpan(era)}</h3>
      <dl className="numbers-strip">{series.map(item => <div key={item.key}><dt>{item.label}</dt><dd>{era.strength[item.key]}<small>{item.key === 'population' ? ' 百万（约）' : ' / 100'}</small></dd></div>)}</dl>
      <p>{era.strength.basis}</p><button className="text-action" onClick={() => onEra(era.id)}>进入{era.name}舆图</button>
    </div>
  </section>
}

function lineageLayout(nodes: TopicNode[]) {
  const levels = new Map<string, number>()
  function level(node: TopicNode): number {
    const cached = levels.get(node.id)
    if (cached !== undefined) return cached
    const depth = Math.max(0, ...node.previous.map(id => level(nodes.find(item => item.id === id)!) + 1))
    levels.set(node.id, depth)
    return depth
  }
  const rows = Array.from({ length: Math.max(...nodes.map(level)) + 1 }, (_, depth) => nodes.filter(node => level(node) === depth))
  return rows.flatMap((row, i) => row.map((node, j) => ({ node, x: (j + .5) * 880 / row.length, y: 27 + i * 72 })))
}

function connected(nodes: TopicNode[], selected: TopicNode) {
  const trace = (next: (id: string) => string[]) => {
    const seen = new Set<string>()
    const pending = [...next(selected.id)]
    while (pending.length) {
      const id = pending.pop()!
      if (seen.has(id)) continue
      seen.add(id)
      pending.push(...next(id))
    }
    return seen
  }
  return {
    ancestors: trace(id => nodes.find(node => node.id === id)?.previous ?? []),
    descendants: trace(id => nodes.filter(node => node.previous.includes(id)).map(node => node.id)),
  }
}

function Lineage({ onEra }: { onEra: (id: EraId) => void }) {
  const [ideas, setIdeas] = useState(false)
  const [id, setId] = useState(inventions[0].id)
  const nodes = ideas ? schools : inventions
  const selected = nodes.find(node => node.id === id) ?? nodes[0]
  const label = useId()
  const graph = useMemo(() => lineageLayout(nodes), [nodes])
  const { ancestors, descendants } = connected(nodes, selected)
  const active = (nodeId: string) => nodeId === selected.id || ancestors.has(nodeId) || descendants.has(nodeId)
  return <section>
    <div className="exhibit-toolbar"><h2>技艺与思想传承</h2>
      <Choices label="传承图谱" items={['科技发明', '思想脉络']} active={Number(ideas)} onChange={index => {
        setIdeas(Boolean(index)); setId(index ? schools[0].id : inventions[0].id)
      }}/>
    </div>
    <p className="exhibit-note">箭头由上游指向下游。线索包括工艺承接、概念影响与历史对读。</p>
    <div className="chart-scroll"><svg className="lineage-svg" viewBox={`0 0 880 ${graph.at(-1)!.y + 35}`} aria-label="有向传承图谱">
      <defs><marker id={label} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z" fill="var(--era-fill)"/></marker></defs>
      {graph.flatMap(({ node, x, y }) => node.previous.map(parent => {
        const prev = graph.find(item => item.node.id === parent)!
        const lit = (ancestors.has(parent) && (ancestors.has(node.id) || node.id === id)) ||
          (parent === id || descendants.has(parent)) && descendants.has(node.id)
        return <path key={parent + node.id} d={`M${prev.x} ${prev.y + 16} C${prev.x} ${y - 27},${x} ${prev.y + 29},${x} ${y - 17}`}
          stroke={lit ? 'var(--era-fill)' : 'var(--line-dark)'} strokeWidth={lit ? 2.7 : 1} opacity={lit ? 1 : .55}
          fill="none" markerEnd={`url(#${label})`}/>
      }))}
      {graph.map(({ node, x, y }) => {
        const rowSize = graph.filter(item => item.y === y).length
        const box = Math.min(151, 880 / rowSize - 6)
        return <g key={node.id} className={'svg-action lineage-node ' + (active(node.id) ? 'lineage-lit' : '')}
          role="button" tabIndex={0} aria-label={node.title} aria-pressed={node.id === id} onClick={() => setId(node.id)}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setId(node.id) } }}>
          <rect x={x - box / 2} y={y - 16} width={box} height="32" rx="13" fill={active(node.id) ? 'var(--era-pale)' : 'var(--surface)'}
            stroke={node.id === id ? 'var(--rust)' : active(node.id) ? 'var(--era-fill)' : 'var(--line)'}/>
          <text x={x} y={y + 4} textAnchor="middle" textLength={node.title.length * 12 > box - 6 ? box - 6 : undefined} lengthAdjust="spacingAndGlyphs">{node.title}</text>
        </g>
      })}
    </svg></div>
    <div className="exhibit-annotation trend-readout">
      <label className="exhibit-field">选择条目<select value={selected.id} onChange={event => setId(event.target.value)}>
        {nodes.map(node => <option value={node.id} key={node.id}>{node.title}</option>)}
      </select></label>
      <h3>{selected.title}</h3><p>{selected.note}</p>
      {[['上游渊源',ancestors],['下游衍生',descendants]].map(([title, ids]) =>
        <div className="exhibit-controls" key={String(title)}><b>{String(title)}</b>{nodes.filter(node => (ids as Set<string>).has(node.id)).map(node =>
          <button key={node.id} onClick={() => setId(node.id)}>{node.title}</button>)}</div>)}
      <button className="text-action" onClick={() => onEra(selected.eraId)}>进入{eraById[selected.eraId].name}舆图</button>
    </div>
  </section>
}
