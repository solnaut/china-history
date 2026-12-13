import { useEffect, useReducer, useRef, useState } from 'react'
import { eventById } from '../../data/events'
import { figureById } from '../../data/figures'
import type { EraId } from '../../types/history'
import { showYear } from '../../utils/display'
import type { JourneyStop } from '../common/Exhibition'
import { Modal } from '../common/Modal'
import { DuetMap } from './DuetMap'
import { cards, duetStart, meeting, playTurn, tonggu } from './duet759Model'
import '../../styles/duet759.css'

type StopLink = (era: EraId, stop: JourneyStop) => void
const years = [meeting.year, eventById['an-lushan'].year, 759, eventById['dufu-chengdu'].year]

export function Duet759({ close, onStop }: { close: () => void; onStop: StopLink }) {
  const [state, dispatch] = useReducer(playTurn, duetStart)
  const first = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (state.reading) heading.current?.focus()
    else first.current?.focus()
  }, [state.reading])
  const paired = cards.filter(card => state.matched.includes(card.id)).map(card => card.stop.name)
  return <Modal className="duet-dialog" name="同一年，两条路：759" close={close}>
    <div className="duet-body">
      <div className="duet-kicker">
        <span>唐 · 李白与杜甫</span>
        <span>{state.reading ? (paired.length === cards.length ? '配对完成' : '自由阅览') : '展签配对 ' + paired.length + ' / ' + cards.length}</span>
      </div>
      {state.reading ? <>
        <h3 tabIndex={-1} ref={heading} className="duet-heading">双人同年卷</h3>
        <DuetScroll onStop={onStop}/>
      </> : <>
        <div className="duet-board">
          <div className="duet-cards" role="group" aria-label="选择诗笺">
            {cards.map((card, index) => {
              const matched = state.matched.includes(card.id)
              const verse = card.stop.verse.split('（')[0]
              return <button type="button" className="duet-card" key={card.id} ref={index === 0 ? first : undefined}
                aria-label={'诗笺 · ' + card.name + ' · ' + verse + (matched ? '，已配' + card.stop.name : '')}
                aria-pressed={state.selected === card.id} disabled={matched} onClick={() => dispatch({ type: 'poem', id: card.id })}>
                <span>{card.name}<small>{matched ? '✓ ' + card.stop.name : state.selected === card.id ? '已选' : '选这张'}</small></span>
                <strong>{verse}</strong>
              </button>
            })}
          </div>
          <DuetMap matched={paired} choose={name => dispatch({ type: 'place', name })}/>
        </div>
        <p className="duet-message" role="status">{state.message}</p>
      </>}
      <p className="duet-note">本题只配对行迹展签，不据此推断诗作的写作时间或地点。</p>
    </div>
    <div className="duet-footer">
      <button type="button" onClick={close}>返回原站</button>
      {state.reading ? <button type="button" onClick={() => dispatch({ type: 'restart' })}>重新配对</button>
        : <button type="button" onClick={() => dispatch({ type: 'read' })}>查看全部</button>}
    </div>
  </Modal>
}

function DuetScroll({ onStop }: { onStop: StopLink }) {
  const [year, setYear] = useState(759)
  const event = year === 755 ? eventById['an-lushan'] : eventById['dufu-chengdu']
  const friendship = figureById.libai.relations.find(edge => edge.targetId === 'dufu')
  return <>
    <div role="group" aria-label="选读年份" className="duet-years">
      {years.map(value => <button type="button" key={value} aria-pressed={year === value} onClick={() => setYear(value)}>
        {showYear(value)}
      </button>)}
    </div>
    <div className="duet-chapter" aria-live="polite">
      {year === 759 ? <>
        {cards.map(card => <article key={card.id}>
          <h4>{card.name} · {card.stop.name}</h4>
          <blockquote>{card.stop.verse}</blockquote>
          <p>{card.stop.note}</p>
          <button type="button" className="text-action" onClick={() => onStop('tang', card.stop)}>
            在总览查看{card.stop.name}
          </button>
        </article>)}
        <p className="duet-aside"><b>杜甫同年另一站 · {tonggu.name}</b>　{tonggu.note}</p>
      </> : year === meeting.year ? <article>
        <h4>李白行迹 · {meeting.name}</h4>
        <p>{meeting.note}</p>
        {friendship && <p>人物星图 · {friendship.type}：{friendship.note}</p>}
        <button type="button" className="text-action" onClick={() => onStop('tang', meeting)}>在总览查看{meeting.name}</button>
      </article> : <article>
        <h4>{event.title}</h4>
        <p>{event.highlight}</p>
        <blockquote>{event.quote.text}</blockquote>
        <cite>{event.quote.source}</cite>
      </article>}
    </div>
  </>
}
