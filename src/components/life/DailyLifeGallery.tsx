import { useState } from 'react'
import { House, MapPin, Route, Shirt, Sparkles, Utensils } from 'lucide-react'
import { dailyLife, prices, ranks } from '../../data/dailyLife'
import { eraById } from '../../data/eras'
import { grainPurchase, priceMeasures } from '../../utils/exhibitCalculations'
import { Choices, eraPalette, Exhibition, Meter, type AtlasLinks } from '../common/Exhibition'

const lifeFields = [['一饭','食','food',Utensils],['一衣','服','dress',Shirt],['一屋','住','home',House],
  ['一行','交通','travel',Route],['一俗','礼俗','custom',Sparkles]] as const
const lifeViews = ['百姓日常','作物传入','物价算例','官阶对照']
const cropTimeline = [
  { year:'西汉 · 西域交通', title:'葡萄、苜蓿', note:'张骞通西域后，汉使往来带回种子，史载汉廷在宫苑附近种植。', event:'zhangqian-first' },
  { year:'明代 · 海路与陆路', title:'番薯、玉米', note:'明代地方志已有玉米记录；16 世纪末番薯传入并在闽粤推广。', life:6 },
  { year:'清代 · 推广与栽培', title:'辣椒、马铃薯', note:'辣椒明末已有记载，清代陆续进入西南饮食；马铃薯传入路线有争议，清代渐见栽培。', life:7 },
  { year:'近代 · 城市食用', title:'番茄', note:'明末清初文献中的番茄常作观赏，近代逐渐进入城市菜市与餐桌。', life:8 },
] as const
const layers = ['中央执政', '郡、州、府长官', '县级亲民官', '县级佐贰官']
const rankSource = ['《汉书·百官公卿表》', '《唐六典·三府督护州县官吏》', '《明史·职官志》', '《清史稿·职官志》']
const rankRows = [
  [ranks[0].offices[0], ranks[0].offices[1], { ...ranks[0].offices[2], title:'县令、县长', rank:'约三百至一千石', duty:'县令、长同掌一县，秩次随县大小而异。' }, { title:'县丞', rank:'四百石至二百石', duty:'署文书、协理县务。' }],
  [ranks[1].offices[0], { title:'刺史（上州）', rank:'从三品', duty:'总理一州政务及所辖诸县。' }, ranks[1].offices[3], { title:'县丞（上县）', rank:'从八品下', duty:'为县令佐贰，协理县务。' }],
  ranks[2].offices,
  [{ title:'大学士', rank:'正一品（乾隆以后定制）', duty:'参与中枢政务，军机处设立后实际权力随兼任变化。' }, ...ranks[3].offices.slice(1)],
]
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
function range(values: readonly [number,number], round = false) {
  const [a,b] = values.map(value => number.format(round ? Math.round(value) : value))
  return a === b ? a : a + '–' + b
}

export function DailyLifeGallery({ onEra, onEvent }: AtlasLinks) {
  const [archiveIndex, setArchiveIndex] = useState(0)
  const [view, setView] = useState(0)
  const archive = dailyLife[archiveIndex]
  const modernEvent = archive.id === 'republic' ? 'republic-1912' : archive.id === 'contemporary' ? 'prc-founding' : undefined
  return <Exhibition title="烟火人间" subtitle="从饭食、衣裳到市价和县衙，读百姓的日子"
    navigation={<Choices label="烟火人间视图" items={lifeViews} active={view} onChange={setView}/>}>
    {view===0&&<section className="life-exhibit era-scope" style={eraPalette(eraById[archive.eraIds[0]])}>
      <Choices className="scrolling-tray" label="生活史卷签" items={dailyLife.map(item => item.name)} active={archiveIndex}
        colors={dailyLife.map(item=>eraById[item.eraIds[0]].color.primary)} onChange={setArchiveIndex}/>
      <div className="life-cards">{lifeFields.map(([label, topic, field, Icon]) => <article key={field} className={'life-card life-'+field}>
        <span className="life-icon"><Icon size={21} aria-hidden="true"/></span><small>{topic}</small><h2>{label}</h2><p>{archive[field]}</p>
      </article>)}</div>
      <div className="exhibit-controls life-links" aria-label="直达此时期山河地图">
        {archive.eraIds.map(id => <button key={id} onClick={() => modernEvent ? onEvent(modernEvent) : onEra(id)}>
          <MapPin size={14}/>{modernEvent?archive.name:eraById[id].name}舆图</button>)}
      </div>
    </section>}
    {view===1&&<section className="ruled-frame exhibit-sheet">
      <h2>跨洲作物传入时间标尺</h2>
      <ol className="crop-timeline">{cropTimeline.map(item => <li key={item.title}>
        <time>{item.year}</time><h3>{item.title}</h3><p>{item.note}</p>
        {'event' in item ? <button className="text-action" onClick={() => onEvent(item.event)}>查看张骞出使</button> :
          <button className="text-action" onClick={() => {setArchiveIndex(item.life);setView(0)}}>查看{dailyLife[item.life].name}饭食</button>}
      </li>)}</ol>
      <p className="exhibit-note">参读《史记·大宛列传》、地方志与农史资料。标尺区分初见记录、推广与日常食用。</p>
    </section>}
    <div hidden={view!==2}><PriceDesk/></div>
    <div hidden={view!==3}><RankDesk/></div>
  </Exhibition>
}

function PriceDesk() {
  const [index, setIndex] = useState(0)
  const [amount, setAmount] = useState<number>(priceMeasures[0].defaultAmount)
  const price = prices[index]
  const measure = priceMeasures[index]
  const purchase = grainPurchase(amount, measure)
  const maxGrain = grainPurchase(measure.max, measure).grain[1]
  return <section className="ruled-frame exhibit-sheet">
    <h2>古代物价与购买力</h2>
    <Choices label="选一条史载物价" items={prices.map(item => item.era)} active={index} onChange={next => {
      setIndex(next); setAmount(priceMeasures[next].defaultAmount)
    }}/>
    <div className="exhibit-split price-desk">
      <div className="exhibit-annotation">
        <h3>{price.era} · {price.item}</h3><p>{price.price}。{price.comparator}，{price.equivalent}。</p>
        <cite>{price.source}</cite><p>{price.caveat}</p>
      </div>
      <div className="exhibit-annotation">
        <label className="exhibit-field">手中钱银 <output>{number.format(amount)} {measure.currency}</output>
          <input type="range" min={0} max={measure.max} step={measure.step} value={amount} onChange={event => setAmount(Number(event.target.value))}/>
        </label>
        <dl className="numbers-strip" aria-live="polite">
          <div><dt>可买{price.item}</dt><dd>{range(purchase.grain)} <small>{measure.unit}</small></dd></div>
          <div><dt>一人约食用</dt><dd>{range(purchase.days, true)} <small>天</small></dd></div>
        </dl>
        <Meter label="可购粮食占标尺上限比例" value={purchase.grain[1]} max={maxGrain}
          description={range(purchase.grain)+' '+measure.unit+'，标尺上限 '+number.format(maxGrain)+' '+measure.unit}/>
      </div>
    </div>
    <p className="exhibit-note">假设一人每日用粮 {measure.ration.join('–')} {measure.unit}，用本条记录的容量单位估算天数。为单点史料情境，各朝度量与币制不能直接换算。</p>
  </section>
}

function RankDesk() {
  const [left, setLeft] = useState(0)
  const [right, setRight] = useState(2)
  const [compare, setCompare] = useState(false)
  const columns = compare ? [left,right] : [left]
  return <section className="ruled-frame exhibit-sheet">
    <div className="exhibit-toolbar"><h2>历代官职品级阶梯</h2>
      <Choices label="官制排布" items={['单朝浏览','双朝并读']} active={Number(compare)} onChange={index => setCompare(Boolean(index))}/>
    </div>
    <div className="rank-compare" data-compare={compare}>
      {columns.map((rankIndex, col) => <div className="rank-column" key={col}>
        <Choices label={col === 0 ? '主朝代' : '对照朝代'} active={rankIndex} items={ranks.map(item=>item.era)} onChange={col?setRight:setLeft}/>
        <ol className="rank-steps">{rankRows[rankIndex].map((office,i) => <li key={office.title}>
          <small>{layers[i]}</small><b>{office.title}</b><span>{office.rank}</span><p>{office.duty}</p>
        </li>)}</ol>
        <p className="exhibit-note">{rankSource[rankIndex]}</p>
      </div>)}
    </div>
    <p className="exhibit-note">按职掌层级并读。具体品秩会随朝段、地方等级与加衔而变化。</p>
  </section>
}
