import { useState } from 'react'
import { Choices } from '../common/Exhibition'
import { DiagramNote, DiagramSvg, DiagramTarget } from './DiagramParts'
import { playSound } from '../../utils/soundEngine'

const steps = ['刻字', '烧硬', '排版', '刷墨拓印', '火烤回收']
const notes = [
  '把单字刻成凸形，同一个常用字备多枚字模。试着点击两枚字模调换位置。',
  '胶泥字经火烧硬后可反复使用。字模承墨的一面需要做成反字。',
  '沈括记铁板上敷药、置铁范，再密排字模。这里以可读的松散字模模拟拣字。',
  '按下「上墨拓印」，镜像印面转向宣纸，纸上留下正像。印迹保留拓印当时的次序。',
  '再加热使铁板上的药层松开，把字模卸下。纸上印好的字保留，字模可再次排版。',
]
const poems = ['山随平野尽江入大荒流', '大漠孤烟直长河落日圆', '星垂平野阔月涌大江流']

export function PrintingDiagram() {
  const [stage, setStage] = useState(0)
  const [preset, setPreset] = useState(0)
  const [letters, setLetters] = useState([...poems[0]])
  const [chosen, setChosen] = useState<number>()
  const [printed, setPrinted] = useState<string[]>([])
  const [press, setPress] = useState(0)
  const mirror = stage === 3
  function exchange(index: number) {
    if (mirror || stage === 4) setStage(2)
    if (chosen === undefined) { setChosen(index); return }
    const next = [...letters]
    ;[next[chosen], next[index]] = [next[index], next[chosen]]
    setLetters(next)
    setChosen(undefined)
    playSound('pluck')
  }
  function print() {
    setStage(3)
    setChosen(undefined)
    setPrinted([...letters])
    setPress(value => value + 1)
    playSound('seal')
  }
  return <>
    <Choices label="胶泥活字工艺" items={steps} active={stage} onChange={index => { setStage(index); setChosen(undefined) }}/>
    <DiagramNote><b>{steps[stage]}</b><p>{notes[stage]}</p></DiagramNote>
    <div className="exhibit-controls">
      <label className="exhibit-field">选一联诗<select value={preset} onChange={event => {
        const index = Number(event.target.value)
        setPreset(index); setLetters([...poems[index]]); setChosen(undefined); setStage(2)
      }}>{poems.map((poem, index) => <option key={poem} value={index}>{poem.slice(0,5)}，{poem.slice(5)}</option>)}</select></label>
      <button onClick={print}>上墨拓印</button><button onClick={() => { setStage(4); setChosen(undefined) }}>卸字回收</button>
    </div>
    <DiagramSvg label="胶泥字模排版与宣纸拓印台" box="0 0 640 248">
      <rect x="21" y="26" width="598" height="84" rx="2" fill="var(--land)" stroke="var(--coast)"/>
      <text x="30" y="20" className="svg-detail">{mirror ? '镜像印版' : stage === 4 ? '回收后的字模' : '活字排版台'}</text>
      <g key={'plate-' + press} className={mirror ? 'printing-plate' : undefined}>
        {letters.map((_, position) => {
          const index = mirror ? letters.length - 1 - position : position
          const x = 60 + position * 57.5
          return <g key={index} transform={`translate(${x} ${stage === 4 && position % 2 === 0 ? 74 : 66})`}>
            <DiagramTarget label={'字模 ' + (index + 1) + ' · ' + letters[index]} active={chosen === index} onSelect={() => exchange(index)}>
              <rect x="-23" y="-24" width="46" height="48" rx={stage === 0 ? 4 : 0} className="diagram-hit"/>
              <text transform={mirror ? 'scale(-1 1)' : undefined} y="8" textAnchor="middle" className="type-letter">{letters[index]}</text>
            </DiagramTarget>
          </g>
        })}
      </g>
      <path d="M320 119v22m-6-6 6 6 6-6" stroke="var(--line-dark)" fill="none"/>
      <rect x="21" y="158" width="598" height="73" rx="2" fill="var(--surface)" stroke="var(--line-dark)"/>
      <rect x="27" y="164" width="586" height="61" fill="none" stroke="var(--line)"/>
      <text x="30" y="152" className="svg-detail">宣纸 · 正像墨拓</text>
      {printed.length ? <g className="printed-ink" key={press}>{printed.map((letter,i) =>
        <text key={i} x={60+i*57.5} y="204" textAnchor="middle" className="type-letter">{letter}</text>)}</g> :
        <text x="320" y="203" textAnchor="middle" className="svg-detail">等待拓印</text>}
    </DiagramSvg>
    <p className="exhibit-note" aria-live="polite">{printed.length ? '纸上印迹：' + printed.join('') : '选中一枚字模，再选另一枚交换。'}</p>
  </>
}
