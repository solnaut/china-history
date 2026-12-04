import { useState } from 'react'
import { eraById, eras } from '../../data/eras'
import { eventById } from '../../data/events'
import { scenarios } from '../../data/interactive'
import type { EraId } from '../../types/history'
import { readStored, showSpan, showYear, storeValue } from '../../utils/display'
import { playSound } from '../../utils/soundEngine'
import { Choices, eraPalette, Exhibition, Meter, type AtlasLinks } from '../common/Exhibition'
import { SealStamp } from '../common/SealStamp'
import { IdentityDesk } from './IdentityDesk'
import { CompassGame } from './CompassGame'

const views = ['抉择推演','古人身份卡','时空罗盘','九州印谱']
function readCompleted() {
  try {
    const stored: unknown = JSON.parse(readStored('scenarios') ?? '[]')
    return new Set(scenarios.filter(item => Array.isArray(stored) && stored.includes(item.id)).map(item => item.id))
  } catch { return new Set<string>() }
}
export function PlayTheaterGallery({ scenarioId, seals, collected, ...links }: AtlasLinks & {
  scenarioId?: string; seals?: boolean; collected: Set<EraId>
}) {
  const [view, setView] = useState(seals ? 3 : 0)
  return <Exhibition title="穿越剧场" subtitle="在史料旁做一次选择，也给这卷山河留一方印"
    navigation={<Choices label="穿越剧场视图" items={views} active={view} onChange={setView}/>}>
    {view === 0 ? <ScenarioDesk initialId={scenarioId} onEvent={links.onEvent}/> :
      view === 1 ? <IdentityDesk {...links}/> : view === 2 ? <CompassGame onEvent={links.onEvent}/> :
      <SealGallery collected={collected} onEra={links.onEra}/>}
  </Exhibition>
}

function ScenarioDesk({ initialId, onEvent }: { initialId?: string; onEvent: (id: string) => void }) {
  const [index, setIndex] = useState(Math.max(0, scenarios.findIndex(item => item.id === initialId)))
  const [completed, setCompleted] = useState(readCompleted)
  const [choice, setChoice] = useState<number>()
  const scenario = scenarios[index]
  const event = eventById[scenario.eventId]
  const era = eraById[scenario.eraId]
  const result = choice === undefined ? undefined : scenario.choices[choice]
  function selectScenario(next: number) {
    setIndex(next)
    setChoice(undefined)
    playSound('page')
  }
  function selectChoice(next: number) {
    setChoice(next)
    const updated = new Set(completed).add(scenario.id)
    setCompleted(updated)
    storeValue('scenarios', JSON.stringify([...updated]))
  }
  return <section className="scenario-exhibit era-scope" style={eraPalette(era)}>
    <nav className="ruled-frame scenario-directory" aria-label="历史抉择目录">
      <header><h2>十二卷历史抉择</h2><span>已推演 {completed.size} / {scenarios.length}</span></header>
      <Meter label="推演进度" value={completed.size} max={scenarios.length}/>
      <ol>{scenarios.map((item,i)=><li key={item.id}>
        <button aria-current={index===i?'true':undefined} onClick={()=>selectScenario(i)}>
          <i style={{background:eraById[item.eraId].color.secondary}}/><span>{item.title}<small>{eraById[item.eraId].name}</small></span>
          {completed.has(item.id)&&<small className="scenario-stamp">已演</small>}
        </button>
      </li>)}</ol>
    </nav>
    <article className="ruled-frame scenario-stage">
      <header><span className="section-eyebrow">如果当时…</span><small>{era.name} · {showYear(event.year)} · {event.ancientPlace}</small>
        <h2>{scenario.title}</h2><p>{event.highlight}</p></header>
      <blockquote className="original"><p>{scenario.premise}</p></blockquote>
      <div className="scenario-options" role="group" aria-label="选择当时决策">{scenario.choices.map((item,i)=>
        <button key={item.title} aria-pressed={choice===i} onClick={()=>selectChoice(i)}>
          <span aria-hidden="true">{i===0?'甲':'乙'}</span><strong>{item.title}</strong>
        </button>)}</div>
      {result && <div className="scenario-result exhibit-two" key={choice} aria-live="polite">
        <div><h3>你的推演</h3><p><b>眼前反响</b>　{result.immediate}</p><p><b>长远蝴蝶效应</b>　{result.longTerm}</p></div>
        <div><h3>真实史实对照</h3><p>{result.comparison}</p><p>{event.narrative}</p><cite>{event.quote.source}</cite></div>
      </div>}
      <footer className="scenario-footer">
        <button className="text-action" onClick={() => onEvent(event.id)}>查看事件剧场</button>
        <div className="exhibit-controls">
          <button disabled={index === 0} onClick={() => selectScenario(index - 1)}>上一剧本</button>
          <button disabled={index === scenarios.length - 1} onClick={() => selectScenario(index + 1)}>下一剧本</button>
        </div>
      </footer>
    </article>
  </section>
}
function SealGallery({ collected, onEra }: { collected: Set<EraId>; onEra: AtlasLinks['onEra'] }) {
  const [filter, setFilter] = useState(0)
  const visible = eras.filter(era => filter === 0 || collected.has(era.id) === (filter === 1))
  return <section className="ruled-frame exhibit-sheet">
    <div className="exhibit-toolbar"><h2>九州印谱</h2><p>已落印 {collected.size} / {eras.length} 枚 · 浏览山河即可收印</p></div>
    <Meter value={collected.size} max={eras.length} label="集印进度"/>
    <Choices label="印谱筛选" items={['全部印章','已收印','待收印']} active={filter} onChange={setFilter}/>
    <div className="seal-wall">{visible.map(era => {
      const earned = collected.has(era.id)
      return <button className="seal-exhibit era-scope" style={eraPalette(era)} key={era.id} onClick={() => onEra(era.id)}
        aria-label={era.name + (earned ? '，已收印，前往游览' : '，待收印，前往游览')}>
        <SealStamp name={era.name.replaceAll('·','')} active={earned} variant={earned ? 'baiwen' : 'zhuwen'}/>
        <div><strong>{era.name}</strong><small>{showSpan(era)}</small></div>
        <div className="era-swatches" title={era.color.name}>{[era.color.primary,era.color.secondary,era.color.accent].map((color,index) =>
          <i key={index} style={{ backgroundColor: color }}/>) }<small>{era.color.name}</small></div>
        <q>{era.verse.text}</q><cite>{era.verse.source}</cite>
      </button>
    })}</div>
    {!visible.length && <p className="exhibit-note">此筛选下暂无印章。</p>}
  </section>
}
