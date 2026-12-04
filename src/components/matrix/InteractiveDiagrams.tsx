import { useId, useState } from 'react'
import { events } from '../../data/events'
import { diagrams } from '../../data/topics'
import { eraById } from '../../data/eras'
import { Choices, eraPalette } from '../common/Exhibition'
import { DiagramNote, DiagramSvg, DiagramTarget } from './DiagramParts'
import { PrintingDiagram } from './PrintingDiagram'
import { CityDiagram, FleetDiagram } from './CityAndFleetDiagrams'

export const diagramExhibits = {
  dujiangyan: { view: Dujiangyan, source: '《史记·河渠书》《华阳国志·蜀志》记李冰治水；四、六分为分流原理的示意，实际比例随河床形态与来水变化。' },
  'red-cliffs': { view: RedCliffs, source: '《三国志·吴书·周瑜传》记黄盖火船及延烧营落；东南风见《资治通鉴》建安十三年条。连船方式、风势及具体战场位置仍有不同考证。' },
  hongmen: { view: Hongmen, source: '《史记·项羽本纪》记项王项伯东向、亚父南向、沛公北向、张良西向侍。帷帐与行走线为释读示意，人物动机据叙事推读。' },
  canal: { view: Canal, source: '《隋书·炀帝纪上》《元史·河渠志》；五大水系依大运河遗产介绍。现存河段跨时期演变。' },
  exam: { view: Exam, source: '《明史·选举志》《清史稿·选举志》及天一阁藏明代科举录、清代金榜。下图采用常见文科路径，各时期考期与细则有差异。' },
  printing: { view: PrintingDiagram, source: '沈括《梦溪笔谈·技艺》记胶泥刻字、火烧令坚、铁范排字、两板轮换和再火卸字。排版台用横排展示印面与印迹。' },
  'city-axis': { view: CityDiagram, source: '宋敏求《长安志》、唐长安城考古与故宫博物院建筑资料。108 坊取常见概称；坊数随计法与时期而异，两图独立比例。' },
  fleet: { view: FleetDiagram, source: '刘家港《通番事迹碑》、长乐《天妃之神灵应记》、马欢《瀛涯胜览》与哥伦布首航日志（拉斯卡萨斯节本）；宝船尺度可参读《明史·郑和传》和造船史研究。' },
} as const

type DiagramId = keyof typeof diagramExhibits
const diagramEras: Record<DiagramId, keyof typeof eraById> = {
  dujiangyan: 'warring-states', 'red-cliffs': 'eastern-han', hongmen: 'qin', canal: 'sui',
  exam: 'ming', printing: 'northern-song', 'city-axis': 'tang', fleet: 'ming',
}

export function InteractiveDiagrams({ initialId, onEvent }: { initialId?: string; onEvent: (id: string) => void }) {
  const [active, setActive] = useState(Math.max(0, diagrams.findIndex(diagram => diagram.id === initialId)))
  const item = diagrams[active]
  const id = item.id as DiagramId
  const { view: View, source } = diagramExhibits[id]
  const related = events.filter(event => event.diagramId === id)
  return <section className="ruled-frame exhibit-sheet era-scope" style={eraPalette(eraById[diagramEras[id]])}>
    <Choices className="diagram-tabs" label="格物微图解卷签" items={diagrams.map(diagram => diagram.title)}
      numbering={['壹','贰','叁','肆','伍','陆','柒','捌']} active={active} onChange={setActive}/>
    <header className="diagram-heading"><h2>{item.title}</h2><p>{item.note}</p></header>
    <div className="diagram-stage"><View key={id}/></div>
    <footer className="diagram-source"><b>古籍考据</b><p>{source}</p>
      <div className="exhibit-controls">{related.map(event => <button key={event.id} onClick={() => onEvent(event.id)}>{event.title}</button>)}</div>
    </footer>
  </section>
}

function Dujiangyan() {
  const [flood, setFlood] = useState(0)
  const arrow = useId()
  const routes = [
    { name: '岷江', path: 'M78 50Q180 57 231 141', x: 80, y: 32, width: flood ? 45 : 30 },
    { name: '外江', path: 'M231 141Q235 223 84 270', x: 45, y: 222, width: flood ? 34 : 21 },
    { name: '内江', path: 'M231 141Q359 133 426 194', x: 330, y: 103, width: flood ? 24 : 31 },
    { name: '宝瓶口', path: 'M426 194Q490 193 571 226', x: 481, y: 168, width: flood ? 15 : 19 },
    { name: '飞沙堰', path: 'M426 194Q378 245 234 226', x: 332, y: 270, width: flood ? 13 : 2 },
  ]
  return <>
    <Choices label="都江堰水情" items={['春灌枯水', '夏汛洪水']} active={flood} onChange={setFlood}/>
    <DiagramSvg label="都江堰岷江分流俯视图">
      <defs><marker id={arrow} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9Z" fill="var(--map-ink)"/></marker></defs>
      <path d="M0 77Q137 104 176 164T40 306H0Z M298 0Q283 70 363 88Q522 100 622 175L640 0Z M311 310Q482 262 640 280V310Z" fill="var(--land)"/>
      <path d="M205 143L241 122Q286 133 344 177Q303 193 272 203Q249 188 205 143Z" fill="var(--era-pale)" stroke="var(--coast)"/>
      {routes.map(route => <g key={route.name}><path className="water-flow" d={route.path} stroke="var(--river)" strokeWidth={route.width}
        strokeOpacity={route.name === '飞沙堰' && !flood ? .38 : .86} fill="none" strokeLinecap="round"/>
        {(route.name !== '飞沙堰' || flood === 1) && <path d={route.path} stroke="var(--map-ink)" strokeWidth="1" strokeDasharray="3 7" fill="none" markerEnd={`url(#${arrow})`}/>}
        <text x={route.x} y={route.y}>{route.name}</text></g>)}
      <path d="M226 143L273 68" stroke="var(--coast)"/><text x="279" y="67">鱼嘴</text>
      <text x="66" y="245" className="svg-detail">{flood ? '六分' : '四分'}</text>
      <text x="335" y="125" className="svg-detail">{flood ? '四分' : '六分'}</text>
      <text x="495" y="282" className="svg-detail">成都平原</text>
    </DiagramSvg>
    <DiagramNote><b>{flood ? '外江约六分 · 内江约四分' : '内江约六分 · 外江约四分'}</b>
      <p>{flood ? '来水上涨，内江超过飞沙堰顶的部分带着泥沙溢回外江；宝瓶口节制入渠水量。' : '枯水多入较深的内江，经宝瓶口进灌渠；飞沙堰通常不溢流。'}</p></DiagramNote>
  </>
}

const battleSteps = ['曹军连船', '东南风起', '黄盖火船', '延烧营寨']
const battleNotes = [
  '乌林一带的北军船只相连。联军与曹军隔江对峙，疫病与水土继续影响北军。',
  '史书所载风由东南向西北，图中用斜向风矢标出两岸的相对方向。',
  '黄盖所率火船驶向对岸船阵，风将烟火带到相连船只。',
  '史载火势延及岸上营落。曹军随后撤退，荆州归属仍经历争夺。',
]
function Boat({ x, y, tone='var(--era-fill)' }: { x: number; y: number; tone?: string }) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-16 6Q-12 13 10 11L18 4Z" fill={tone}/>
    <path d="M0 5V-18L12 1H0" fill="var(--surface)" stroke={tone} strokeWidth="1.5"/>
  </g>
}
function RedCliffs() {
  const [step, setStep] = useState(0)
  const wind = useId()
  return <>
    <Choices label="赤壁推演步骤" items={battleSteps} active={step} onChange={setStep}/>
    <DiagramSvg label={battleSteps[step] + '态势示意'}>
      <defs><marker id={wind} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="var(--map-ink)"/></marker></defs>
      <rect width="640" height="310" fill="var(--ocean)"/>
      <path d="M0 0H640V98Q514 74 402 119T167 126Q76 113 0 154Z M0 253Q117 203 229 226T464 212Q565 160 640 177V310H0Z" fill="var(--land)" stroke="var(--coast)"/>
      <text x="32" y="48">北岸　乌林</text><text x="490" y="281">南岸　赤壁</text>
      <text x="28" y="199" className="svg-detail">长江</text>
      {[155,187,219,251,283].map(x => <path key={x} d={`M${x-12} 77l12 -13l12 13v16h-24Z`} fill="var(--era-pale)" stroke="var(--map-ink)"/>)}
      <text x="180" y="56" className="svg-detail">岸上营寨</text>
      <path d="M139 153H360" stroke="var(--map-ink)" strokeWidth="2" strokeDasharray="4 3"/>
      {[143,192,243,294,346].map(x => <Boat key={x} x={x} y={146}/>)}
      <text x="159" y="181" className="svg-detail">曹军船阵</text>
      {step >= 1 && <g stroke="var(--map-ink)" opacity=".8" fill="none" strokeDasharray="6 4" markerEnd={`url(#${wind})`}>
        <path d="M553 197l-117 -64"/><path d="M613 170l-130 -66"/>
      </g>}
      {step >= 1 && <text x="485" y="215" className="svg-detail">东南风 ↖</text>}
      {[465,500,535].map((x, i) => <Boat key={x} x={step < 2 ? x : x - 197} y={step < 2 ? 224 - i * 6 : 177 - i * 7}
        tone={step >= 2 ? 'var(--rust)' : 'var(--era-fill)'}/>)}
      {step >= 2 && <ellipse className="ember" cx="295" cy="145" rx={step === 2 ? 60 : 145} ry={step === 2 ? 22 : 44}/>}
      {step === 3 && <ellipse className="ember" cx="226" cy="88" rx="113" ry="31"/>}
      <text x="364" y="255" className="svg-detail">孙刘联军</text>
    </DiagramSvg>
    <DiagramNote><b>{battleSteps[step]}</b><p>{battleNotes[step]}</p></DiagramNote>
  </>
}

const seats = [
  { title:'项羽、项伯', rank:'东向尊位', x:128,y:143, arrow:'→', note:'席在西侧、向东。项羽居主位，项伯在前夜已与张良传递消息，席上又以身翼蔽刘邦。' },
  { title:'范增', rank:'南向次尊', x:320,y:62, arrow:'↓', note:'席在北侧、向南。范增反复示意项羽决断，随后召项庄入席舞剑。' },
  { title:'刘邦', rank:'北向卑位', x:320,y:235, arrow:'↑', note:'席在南侧、向北。刘邦以解释和示弱化解当面冲突，继而借如厕离席。' },
  { title:'张良', rank:'西向侍位', x:505,y:143, arrow:'←', note:'位在东侧、向西侍立。张良联系樊哙，刘邦离去后留下代为致谢。' },
  { title:'樊哙', rank:'帐外至席前', x:505,y:277, arrow:'↖', note:'樊哙原在帐外，得讯后闯入。箭线只示入帐与接近席前的关系。' },
  { title:'项庄', rank:'舞剑动线', x:320,y:143, arrow:'↘', note:'项庄以舞剑为名接近刘邦，项伯起身与舞并阻止他。具体走位无从复原。' },
]
function Hongmen() {
  const [seat, setSeat] = useState(0)
  const selected = seats[seat]
  return <>
    <DiagramSvg label="鸿门宴席位，北在上，东在右">
      <path d="M249 267H34V33H607V267H434" fill="none" stroke="var(--coast)" strokeWidth="2"/>
      <path d="M257 267H42V40H599V267H424" fill="none" stroke="var(--line)" />
      <text x="53" y="65" className="svg-detail">北 ↑</text><text x="550" y="65" className="svg-detail">东 →</text>
      <path d="M470 267Q456 235 420 188L394 161 M339 161Q396 178 333 207" fill="none" stroke="var(--rust)" strokeWidth="2" strokeDasharray="4 5"/>
      {seats.map(({ title, rank, x, y, arrow }, i) => <DiagramTarget key={title} label={title} active={i === seat} onSelect={() => setSeat(i)}>
        <rect x={x - 69} y={y - 23} width="138" height="48" className="diagram-hit"/><text x={x} y={y - 3} textAnchor="middle">{title} {arrow}</text>
        <text x={x} y={y + 15} textAnchor="middle" className="svg-detail">{rank}</text>
      </DiagramTarget>)}
    </DiagramSvg>
    <Choices label="鸿门宴席位" items={seats.map(item => item.title)} active={seat} onChange={setSeat}/>
    <DiagramNote><b>{selected.rank} · {selected.title}</b><p>{selected.note}</p></DiagramNote>
  </>
}

const fiveRivers = ['海河', '黄河', '淮河', '长江', '钱塘江']
function Canal() {
  const [later, setLater] = useState(0)
  return <>
    <Choices label="运河时期对照" items={['隋唐 · 洛阳枢纽', '元明清 · 京杭直贯']} active={later} onChange={setLater}/>
    <DiagramSvg label="运河与五大水系示意" box="0 0 640 340">
      {fiveRivers.map((name,i) => <g key={name}>
        <path d={`M35 ${60+i*59}Q175 ${30+i*59} 333 ${68+i*59}T598 ${54+i*59}`}
          fill="none" stroke="var(--river)" strokeWidth="2.5" opacity=".68"/>
        <text x="546" y={43+i*59} className="svg-detail">{name}</text>
      </g>)}
      {later ? <>
        <path d="M338 42Q383 47 376 72L387 108Q353 130 380 186L406 242L447 294" className="canal-trace"/>
        <text x="292" y="30">大都 / 北京</text><text x="399" y="76">通惠河</text><text x="400" y="135">会通河</text>
        <text x="465" y="299">杭州</text>
        <path d="M152 121Q281 128 380 186" fill="none" stroke="var(--coast)" strokeDasharray="5 5"/>
        <text x="90" y="113" className="svg-detail">洛阳</text>
        <circle cx="338" cy="42" r="5"/><circle cx="447" cy="294" r="5"/>
      </> : <>
        <path d="M150 123L248 125Q279 89 325 65L370 45 M248 125Q280 150 358 185L401 244L447 294" className="canal-trace"/>
        <text x="91" y="113">洛阳</text><text x="369" y="37">涿郡</text><text x="238" y="72">永济渠</text>
        <text x="228" y="174">通济渠</text><text x="412" y="218">邗沟</text><text x="466" y="271">江南河</text>
        <text x="475" y="308">余杭</text><circle cx="150" cy="123" r="5"/><circle cx="447" cy="294" r="5"/>
      </>}
      <text x="30" y="319" className="svg-detail">北 ↑　水系与河段位置示意</text>
    </DiagramSvg>
    <DiagramNote><b>{later ? '经会通河与通惠河，漕运直连大都' : '由洛阳通南北，漕粮得入中原'}</b>
      <p>{later ? '元代开修会通河、通惠河等，形成较直的京杭水路；明清沿用并持续改治。' : '北段永济渠通往涿郡，东南经通济渠、邗沟与江南河衔接至余杭。'}</p></DiagramNote>
  </>
}

const exams = [
  ['县试','童生','多在春季','知县','赴考士子仍为童生，通过后可赴府试。'],
  ['院试','生员（秀才）','依学政按临各地安排','先由知府主持府试，再由学政主持院试','三试合格入府、州或县学，取得生员资格。'],
  ['乡试','举人','通常三年一次，秋闱','各省考官奉派主持','取得赴会试资格，也有其他入仕机会。'],
  ['会试','贡士','乡试次年，春闱','礼部组织，奉派考官主考','各地举人集中赴京，中式者得参加殿试。'],
  ['殿试','进士','会试后同年举行，日期因时而异','皇帝亲临或名义主试，读卷官阅卷','贡士经殿试分列三甲，一甲前三名为状元、榜眼、探花。'],
]
function Exam() {
  const [stage, setStage] = useState(0)
  const [name, rank, season, official, result] = exams[stage]
  return <>
    <DiagramSvg label="明清文科晋升阶梯" box="0 0 640 280">
      <path d="M15 244H136V203H257V162H378V121H499V80H624" fill="none" stroke="var(--line-dark)" strokeWidth="2"/>
      {exams.map(([label, title], index) => {
        const x = 20 + index * 120
        const y = 183 - index * 41
        return <DiagramTarget key={label} label={label} active={index === stage} onSelect={() => setStage(index)}>
          <rect className="diagram-hit" x={x} y={y} width="109" height="54"/>
          <text x={x+54} y={y+20} textAnchor="middle">{label}</text>
          <text x={x+54} y={y+41} textAnchor="middle" className="svg-detail">{title}</text>
        </DiagramTarget>
      })}
    </DiagramSvg>
    <Choices label="选择科举层级" items={exams.map(row => row[0])} active={stage} onChange={setStage}/>
    <DiagramNote><b>{name} · {rank}</b><p>考期：{season}。主考：{official}。</p><p>{result}</p></DiagramNote>
  </>
}
