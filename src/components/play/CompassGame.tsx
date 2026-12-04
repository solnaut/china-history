import { useState } from 'react'
import { compass } from '../../data/interactive'
import type { CompassQuestion } from '../../types/history'
import { readStored, showYear, storeValue } from '../../utils/display'
import { scoreCompass, yearsBetween } from '../../utils/exhibitCalculations'
import { Choices, Meter } from '../common/Exhibition'

const answers = ['中国先','域外先','同年'] as const
type Records = { ten: number; practice: number; streak: number }
const emptyRecords = { ten: 0, practice: 0, streak: 0 }
function records(): Records {
  try {
    const value = JSON.parse(readStored('compass') ?? '{}')
    return {
      ten: Number.isInteger(value.ten) && value.ten >= 0 && value.ten <= 10 ? value.ten : 0,
      practice: Number.isInteger(value.practice) && value.practice >= 0 && value.practice <= compass.length ? value.practice : 0,
      streak: Number.isInteger(value.streak) && value.streak >= 0 && value.streak <= compass.length ? value.streak : 0,
    }
  } catch { return emptyRecords }
}
function challenge() {
  const questions = [...compass]
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[questions[i], questions[j]] = [questions[j], questions[i]]
  }
  return questions.slice(0, 10)
}

export function CompassGame({ onEvent }: { onEvent: (id: string) => void }) {
  const [practice, setPractice] = useState(false)
  const [run, setRun] = useState(0)
  const [best, setBest] = useState(records)
  return <section className="ruled-frame exhibit-sheet">
    <div className="exhibit-toolbar"><h2>时空罗盘</h2>
      <Choices label="时间感挑战模式" items={['十题挑战赛','全部题库练习']} active={Number(practice)} onChange={next => setPractice(Boolean(next))}/>
    </div>
    <p className="exhibit-note">挑战最高 {best.ten} / 10 · 练习最高 {best.practice} / {compass.length} · 最长连胜 {best.streak}</p>
    <Round key={Number(practice) + ':' + run} practice={practice} onEvent={onEvent} onRestart={() => setRun(value => value + 1)}
      onRecord={(correct, streak) => {
        const mode = practice ? 'practice' : 'ten'
        const updated = { ...best, [mode]: Math.max(best[mode], correct), streak: Math.max(best.streak, streak) }
        setBest(updated)
        storeValue('compass', JSON.stringify(updated))
      }}/>
  </section>
}

function Round({ practice, onEvent, onRecord, onRestart }: {
  practice: boolean; onEvent: (id: string) => void; onRecord: (correct: number, streak: number) => void; onRestart: () => void
}) {
  const [questions] = useState(() => practice ? compass : challenge())
  const [index, setIndex] = useState(0)
  const [guess, setGuess] = useState<CompassQuestion['answer']>()
  const [score, setScore] = useState({ correct:0, streak:0, bestStreak:0 })
  const item = questions[index]
  if (!item) {
    const ratio = score.correct / questions.length
    const title = ratio === 1 ? '史册通鉴' : ratio >= .7 ? '年轮掌卷人' : ratio >= .4 ? '江山纪年客' : '初入史馆'
    return <article className="exhibit-annotation"><h3>{title}</h3><p>答对 {score.correct} / {questions.length} · 本轮最长连胜 {score.bestStreak}</p>
      <button className="text-action" onClick={onRestart}>再走一轮</button></article>
  }
  function answer(value: CompassQuestion['answer']) {
    if (guess || !item) return
    setGuess(value)
    const next = scoreCompass(score, value, item)
    setScore(next)
    onRecord(next.correct, next.bestStreak)
  }
  return <div className="compass-card">
    <div className="exhibit-toolbar"><h3>第 {index + 1} / {questions.length} 题</h3><span>答对 {score.correct} · 连胜 {score.streak}</span></div>
    <Meter label="答题进度" value={index+Number(Boolean(guess))} max={questions.length}/>
    <div className="exhibit-two compass-versus">
      {[{label:'中国', ...item.china},{label:item.world.region, ...item.world}].map(side => <div className="exhibit-annotation" key={side.label}>
        <small>{side.label}</small><h3>{side.title}</h3>{guess && <time>{showYear(side.year)}</time>}
      </div>)}
    </div>
    <div className="exhibit-controls" aria-label="哪一件事先发生">{answers.map(value =>
      <button key={value} disabled={Boolean(guess)} aria-pressed={value === guess} onClick={() => answer(value)}>{value}</button>)}</div>
    {guess && <div className="diagram-readout" aria-live="polite">
      <b>{guess === item.answer ? '答对了' : '此题答案'} · {item.answer} · 相隔 {yearsBetween(item.china.year,item.world.year)} 年</b>
      <p>{item.note}</p>
      <div className="exhibit-controls"><button onClick={() => onEvent(item.id.replace(/^compass-/, ''))}>查看中国纪事</button>
        <button className="primary-exhibit-action" onClick={() => { setGuess(undefined); setIndex(index + 1) }}>{index + 1 === questions.length ? '查看雅号' : '下一题'}</button></div>
    </div>}
  </div>
}
