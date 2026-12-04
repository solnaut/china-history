import { useState } from 'react'
import { registerPlugin } from '@capacitor/core'
import { dailyLife } from '../../data/dailyLife'
import { eraById } from '../../data/eras'
import { eventById } from '../../data/events'
import { identities } from '../../data/interactive'
import type { Era, HistoryEvent, IdentityCard, LifeArchive } from '../../types/history'
import { showYear } from '../../utils/display'
import { playSound } from '../../utils/soundEngine'
import { getNativePlatform } from '../../utils/appUpdater'
import { eraPalette, type AtlasLinks } from '../common/Exhibition'
import { SealStamp } from '../common/SealStamp'

const milestones = ['east-move','zhangqian-first','jin-unify','tang-rise','movable-type','tonghui','ming-capital','humen','may-fourth','reform-1978']
const androidExporter = getNativePlatform() === 'android'
  ? registerPlugin<{ save: (options: { name: string; png: string }) => Promise<{ saved: boolean }> }>('IdentityExport')
  : null
type StampStyle = 'zhuwen' | 'baiwen'
const reconstructedMeals: Record<string, string> = {
  ming: '饭食取米饭与时蔬，当作窑工日常的一种情境。',
  qing: '饭食取粥饭、时蔬与鱼鲜，当作广州伙计日常的一种情境。',
}
const dailyClothesAndFood = (archive: LifeArchive) => (reconstructedMeals[archive.id] ?? archive.food) + ' ' + archive.dress

export function IdentityDesk({ onEra, onEvent }: AtlasLinks) {
  const [index, setIndex] = useState(3)
  const [name, setName] = useState('')
  const [style, setStyle] = useState<StampStyle>('zhuwen')
  const [status, setStatus] = useState('')
  const [exporting, setExporting] = useState(false)
  const identity = identities[index]
  const archive = dailyLife.find(item => item.id === identity.lifeId)!
  const event = eventById[milestones[index]]
  const era = eraById[event.eraId]
  const signature = name.trim() || '山河行客'
  async function exportCard() {
    setExporting(true)
    setStatus('')
    try {
      const saved = await downloadCard({ identity, archive, era, event, signature, style })
      setStatus(saved ? '宣纸身份卡已生成。' : '已取消保存。')
      if (saved) playSound('seal')
    } catch { setStatus('身份卡生成失败，请重试。') }
    finally { setExporting(false) }
  }
  return <section className="ruled-frame exhibit-sheet era-scope" style={eraPalette(era)}>
    <div className="exhibit-split">
      <div className="identity-controls">
        <h2>古人身份卡</h2>
        <label className="exhibit-field">选择时代<select value={index} onChange={event => setIndex(Number(event.target.value))}>
          {identities.map((item, i) => <option key={item.lifeId} value={i}>{dailyLife.find(archive => archive.id === item.lifeId)?.name}</option>)}
        </select></label>
        <div className="exhibit-controls"><button onClick={() => {
          setIndex(value => (value + 1 + Math.floor(Math.random() * (identities.length - 1))) % identities.length)
          playSound('pluck')
        }}>随机穿越</button></div>
        <label className="exhibit-field">雅号 / 落款名<input value={name} onChange={event => setName(event.target.value)} maxLength={18} placeholder="山河行客"/></label>
        <label className="exhibit-field">印章样式<select value={style} onChange={event => setStyle(event.target.value as StampStyle)}>
          <option value="zhuwen">朱文 · 红字白底</option><option value="baiwen">白文 · 白字红底</option>
        </select></label>
        <div className="exhibit-controls"><button className="primary-exhibit-action" disabled={exporting} onClick={() => void exportCard()}>
          {exporting ? '正在绘制…' : '导出宣纸身份卡 (PNG)'}</button></div>
        <p className="exhibit-note" role="status">{status}</p>
      </div>
      <article className="ruled-frame identity-card">
        <small>{archive.name} · {era.color.name}</small><h2>{identity.title}</h2>
        <dl>
          <div><dt>居所</dt><dd>{identity.home}</dd></div>
          <div><dt>拿手技艺</dt><dd>{identity.skill}</dd></div>
          <div><dt>每日衣食</dt><dd>{dailyClothesAndFood(archive)}</dd></div>
          <div><dt>时代纪事</dt><dd><button className="text-action" onClick={() => onEvent(event.id)}>{showYear(event.year)} · {event.title} ↗</button></dd></div>
          <div><dt>时代抉择</dt><dd>{identity.dilemma}</dd></div>
        </dl>
        <div className="identity-signature"><button className="text-action" onClick={() => onEra(era.id)}>游览{era.name}</button>
          <span>{signature}</span><SealStamp name={signature.replace(/\s/g, '')} variant={style}/></div>
      </article>
    </div>
  </section>
}

async function downloadCard({ identity, archive, era, event, signature, style }: {
  identity: IdentityCard; archive: LifeArchive; era: Era; event: HistoryEvent; signature: string; style: StampStyle
}) {
  await document.fonts.ready
  const width = 760
  const height = 850
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const drawing = canvas.getContext('2d')
  if (!drawing) throw new Error('Canvas unavailable')
  const context = drawing
  context.scale(2, 2)
  const paper = context.createLinearGradient(0,0,width,height)
  paper.addColorStop(0,'#fbf5e5')
  paper.addColorStop(.64,'#f1e6ce')
  paper.addColorStop(1,'#eee0c3')
  context.fillStyle = paper
  context.fillRect(0,0,width,height)
  for (let i = 0; i < 18000; i++) {
    const x = (i * 7919 % 104729) * width / 104729
    const y = (i * i * 239 % 104723) * height / 104723
    context.fillStyle = i % 2 ? '#7b5e310b' : '#ffffff31'
    context.fillRect(x,y,1 + i % 3 / 3,.55)
  }
  context.strokeStyle = '#786650'
  context.lineWidth = 1.5
  context.strokeRect(26,26,width-52,height-52)
  context.lineWidth = .6
  context.strokeRect(33,33,width-66,height-66)
  context.fillStyle = era.color.primary
  context.fillRect(63,79,9,76)
  const serif = '"Noto Serif SC", "Songti SC", SimSun, KaiTi, serif'
  const ink = '#272117'
  function text(value: string, x: number, y: number, size: number, color = ink, bold = false, maxWidth = 622) {
    context.font = (bold ? '700 ' : '') + size + 'px ' + serif
    context.fillStyle = color
    context.fillText(value,x,y,maxWidth)
  }
  text('山河纪 · 古人身份卡',90,101,20,'#79503b',true)
  text(archive.name + ' · ' + era.color.name,90,140,23)
  text(identity.title,63,215,44,ink,true)
  context.fillStyle = '#ab9778'
  context.fillRect(63,238,634,1)
  const rows = [
    ['居所',identity.home], ['拿手技艺',identity.skill], ['每日衣食',dailyClothesAndFood(archive)],
    ['时代纪事',showYear(event.year) + ' · ' + event.title], ['时代抉择',identity.dilemma],
  ]
  context.font = '23px ' + serif
  const layout = rows.map(([label, value]) => {
    const lines: string[] = []
    let line = ''
    for (const char of value) {
      if (line && context.measureText(line + char).width > 524) {
        if ('，。；：？！、）》”.'.includes(char) && line.length > 1) {
          lines.push(line.slice(0,-1).trimEnd())
          line = line.slice(-1)
        } else {
          lines.push(line.trimEnd())
          line = ''
        }
      }
      if (line || char.trim()) line += char
    }
    if (line) lines.push(line)
    return { label, lines }
  })
  const extraLines = layout.reduce((sum, row) => sum + row.lines.length - 1, 0)
  const lineHeight = 31
  const rowGap = Math.min(52, (675 - 281 - extraLines * lineHeight) / (layout.length - 1))
  let y = 281
  for (const { label, lines } of layout) {
    text(label,63,y,18,'#79503b',true)
    lines.forEach((line, index) => text(line,175,y + index * lineHeight,23))
    y += (lines.length - 1) * lineHeight + rowGap
  }
  context.strokeStyle = '#ab9778'
  context.strokeRect(63,698,634,.5)
  text('落款　' + signature,63,762,27,ink,true,528)
  context.save()
  context.translate(650,755)
  context.rotate(-.045)
  context.strokeStyle = '#963b30'
  context.lineWidth = 2.2
  context.strokeRect(-43,-43,86,86)
  if (style === 'baiwen') {
    context.fillStyle = '#963b30'
    context.fillRect(-40,-40,80,80)
    context.strokeStyle = '#f9efd8'
  }
  context.lineWidth = .8
  context.strokeRect(-37,-37,74,74)
  const marks = [...signature.replace(/\s/g, '')].slice(0,4)
  for (const [i, mark] of marks.entries()) {
    const x = marks.length <= 2 ? 0 : i < 2 ? 17 : -17
    const y = marks.length === 1 ? 12 : i % 2 ? 22 : -7
    context.textAlign = 'center'
    text(mark,x,y,marks.length === 1 ? 36 : 25,style === 'baiwen' ? '#f9efd8' : '#963b30',true)
  }
  context.restore()
  const name = 'shanheji-identity-' + archive.id + '.png'
  if (androidExporter) {
    const result = await androidExporter.save({ name, png: canvas.toDataURL('image/png').split(',')[1] })
    return result.saved
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    value => value ? resolve(value) : reject(new Error('PNG unavailable')), 'image/png'))
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  return true
}
