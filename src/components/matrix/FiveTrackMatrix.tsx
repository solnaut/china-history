import { useState } from 'react'
import { eras } from '../../data/eras'
import { events } from '../../data/events'
import { inventions, schools } from '../../data/topics'
import { worldEvents } from '../../data/world'
import { showSpan, showYear } from '../../utils/display'
import { Choices, eraPalette, type AtlasLinks } from '../common/Exhibition'

const periods = ['全部', '先秦', '秦汉魏晋', '隋唐五代', '宋元明清', '近现代']
const cuts = [0, 5, 11, 14, 19, 20]
const tracks = ['朝代与都城', '关键大事', '思想脉络', '格物技艺', '中西同频']

export function FiveTrackMatrix({ onEra, onEvent }: AtlasLinks) {
  const [period, setPeriod] = useState(0)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const visible = period ? eras.slice(cuts[period - 1], cuts[period]) : eras
  return <section className="ruled-frame exhibit-sheet">
    <Choices label="时代大段" items={periods} active={period} onChange={setPeriod}/>
    <div className="five-tracks">
      <div className="matrix-columns matrix-head" aria-hidden="true">{tracks.map(track => <b key={track}>{track}</b>)}</div>
      {visible.map((era, index) => {
        const selected = events.filter(event => event.eraId === era.id)
        const highlights = selected.some(event => event.importance === 3) ? selected.filter(event => event.importance === 3) :
          [...selected].sort((a, b) => b.importance - a.importance).slice(0, 2).sort((a, b) => a.year - b.year)
        const alongside = worldEvents.filter(event => event.year >= era.start && event.year <= era.end)
        const world = alongside.length ? alongside : [...new Map(highlights.map(event => [event.world.title, event.world])).values()]
        const open = expanded[era.id] ?? index === 0
        return <section className="matrix-era era-scope" key={era.id} style={eraPalette(era)} data-open={open}>
          <button className="matrix-toggle" aria-expanded={open} aria-controls={'tracks-' + era.id}
            onClick={() => setExpanded(value => ({ ...value, [era.id]: !open }))}>
            <span>{era.name} <small>{showSpan(era)}</small></span><span aria-hidden="true">{open ? '−' : '+'}</span>
          </button>
          <div className="matrix-columns" id={'tracks-' + era.id}>
            <div>
              <button className="text-action matrix-era-link" onClick={() => onEra(era.id)}>{era.name} <span aria-hidden="true">↗</span></button>
              <p>{showSpan(era)}</p><p>都城 · {era.capitals.map(capital => capital.name).join('、')}</p>
            </div>
            <div><h3>{tracks[1]}</h3><div className="exhibit-controls">
              {highlights.map(event => <button key={event.id} onClick={() => onEvent(event.id)}><time>{showYear(event.year)}</time> {event.title}</button>)}
            </div></div>
            {[schools, inventions].map((nodes, i) => {
              const topics = nodes.filter(node => node.eraId === era.id)
              return <div key={tracks[i + 2]}><h3>{tracks[i + 2]}</h3>{topics.length ? topics.map(node => <p key={node.id}><b>{node.title}</b><br/>{node.note}</p>) : <small>本卷暂无专题条目</small>}</div>
            })}
            <div><h3>{tracks[4]}</h3>{!alongside.length && <small>相邻纪年对照</small>}{world.map(item =>
              <p key={item.title}><time>{showYear(item.year)}</time> · {item.region}<br/>{item.title}</p>)}</div>
          </div>
        </section>
      })}
    </div>
  </section>
}
