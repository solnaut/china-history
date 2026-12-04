import { useId, useState } from 'react'
import { Choices } from '../common/Exhibition'
import { DiagramNote, DiagramSvg, DiagramTarget } from './DiagramParts'

const districts = [
  { name:'宫城', key:'inner', x:80,y:34,w:165,h:35, note:'太极宫所在的宫城居郭城北部中央。长安还曾建大明宫、兴庆宫，示意图取都城基本格局。' },
  { name:'皇城', key:'court', x:80,y:71,w:165,h:36, note:'皇城在宫城以南，集中中央官署。其南门外接朱雀大街。' },
  { name:'朱雀大街', key:'street', x:148,y:109,w:28,h:146, note:'南北主街分割东西城，承天门与明德门之间的中线穿过皇城；这里是城市通行尺度。' },
  { name:'西市', key:'west', x:49,y:146,w:77,h:28, note:'西市为商贸场所，长安商业往来留下来自不同地区的商品与人员踪迹。' },
  { name:'东市', key:'east', x:198,y:146,w:77,h:28, note:'东市与西市分处主街两侧，由官署管理，市内铺肆与里坊住宅有别。' },
  { name:'里坊与宵禁', key:'wards', x:61,y:216,w:72,h:27, note:'坊墙、坊门把民居分入街坊。夜间关门与禁行有制度，也有节庆例外；唐长安郭城东西约 9.7 公里。' },
  { name:'御花园', key:'garden', x:440,y:48,w:125,h:34, note:'内廷北部宫苑，亭阁与花木用于游赏。紫禁城东西约 753 米，按宫殿尺度布置。' },
  { name:'乾清宫', key:'private', x:451,y:92,w:103,h:34, note:'内廷的正宫，明代及清前期曾为皇帝寝宫，后来兼有召见、宴礼等用途。' },
  { name:'太和殿', key:'hall', x:430,y:151,w:145,h:38, note:'外朝三大殿之首，承载登极、册立及大朝等典礼，广场和台基形成分层礼仪空间。' },
  { name:'午门', key:'gate', x:449,y:221,w:108,h:39, note:'紫禁城南门，中央门洞多供皇帝出入。不同身份与仪典有不同的通行规则。' },
]
export function CityDiagram() {
  const [part, setPart] = useState(0)
  return <>
    <div className="city-plans">
      <DiagramSvg label="长安里坊平面，北在上" box="0 0 325 295">
        <text x="26" y="22">唐长安 · 里坊</text><text x="270" y="22" className="svg-detail">北 ↑</text>
        <rect x="25" y="32" width="275" height="227" fill="var(--land)" stroke="var(--coast)"/>
        {Array.from({ length: 108 }, (_, i) => {
          const col = i % 12
          const row = Math.floor(i / 12)
          return <rect key={i} x={29+col*21+(col>=6?13:0)} y={112+row*15.5} width="17" height="11.5"
            fill="var(--era-pale)" stroke="var(--coast)" strokeWidth=".65"/>
        })}
        {districts.slice(0,6).map(({name,key,x,y,w,h}, i) =>
          <DiagramTarget key={key} label={name} active={part === i} onSelect={() => setPart(i)}>
            <rect className="diagram-hit" x={x} y={y} width={w} height={h}/>
            <text x={x+w/2} y={y+h/2+5} textAnchor="middle" className="svg-detail" writingMode={key === 'street' ? 'vertical-rl' : undefined}>{name === '里坊与宵禁' ? '里坊' : name}</text>
          </DiagramTarget>)}
        <text x="25" y="283" className="svg-detail">市坊、官署、宫城分区（约 108 坊）</text>
      </DiagramSvg>
      <DiagramSvg label="紫禁城礼仪中轴平面，北在上" box="335 0 325 295">
        <text x="365" y="22">明清紫禁城 · 礼仪中轴</text>
        <rect x="392" y="35" width="224" height="229" fill="var(--land)" stroke="var(--coast)"/>
        <path d="M503 33V271" stroke="var(--rust)" strokeDasharray="5 4" strokeWidth="2"/>
        <path d="M399 137H608M409 200H596M416 42V216M590 42V216" stroke="var(--coast)" fill="none"/>
        {districts.slice(6).map(({name,key,x,y,w,h}, i) =>
          <DiagramTarget key={key} label={name} active={part === i+6} onSelect={() => setPart(i+6)}>
            <rect className="diagram-hit" x={x} y={y} width={w} height={h}/>
            <text x={x+w/2} y={y+h/2+5} textAnchor="middle">{name}</text>
          </DiagramTarget>)}
        <text x="366" y="283" className="svg-detail">由南至北串联门、外朝、内廷与宫苑</text>
      </DiagramSvg>
    </div>
    <Choices label="选择平面区块" items={districts.map(item => item.name)} active={part} onChange={setPart}/>
    <DiagramNote><b>{districts[part].name}</b><p>{districts[part].note}</p></DiagramNote>
  </>
}

const fleetDetails = [
  ['组成','官方记载首航率众二万余，船队包括不同用途的远航船与供给船；各类型的确切配置仍待考。','旗舰圣玛利亚号，另有平塔号和尼尼亚号。首航去程三艘。'],
  ['风与补给','借印度洋与南海季风往返；随船携粮水，也在沿线港口补充并候风。','加那利群岛补给后，借东北信风向西横渡；回程走更偏北的航段。'],
  ['使命','明廷遣使开展交往、宣谕和贸易；部分航次伴随军事行动。','受卡斯蒂利亚王室支持，意图西航抵亚洲并取得商业与政治利益；实际抵达加勒比。'],
  ['船尺度','《明史》载大舶长四十四丈、宽十八丈；研究者对文献年代、尺制、尺寸与实物对应有分歧，图中无比例船型。','三船为不同型制，缺乏可复原的完整原始尺寸；图中用同一符号表示船只。'],
]
function FleetMark({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`} fill="none" stroke="var(--era-fill)" strokeWidth="2">
    <path d="M-12 1H12L7 7H-7Z M0 1V-13L-8 -2H0"/>
  </g>
}

export function FleetDiagram() {
  const [detail, setDetail] = useState(1)
  const arrow = useId()
  const stops = [
    ['刘家港', 564, 75], ['南海', 472, 115], ['古里', 314, 102], ['东非', 95, 122],
    ['帕洛斯', 555, 224], ['加那利', 454, 253], ['加勒比', 104, 251],
  ] as const
  const [topic, east, west] = fleetDetails[detail]
  return <>
    <Choices label="船队比较内容" items={fleetDetails.map(row => row[0])} active={detail} onChange={setDetail}/>
    <DiagramSvg label="印度洋季风航路与大西洋信风航路" box="0 0 640 318">
      <defs><marker id={arrow} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 1L10 5L0 9Z" fill="var(--rust)"/></marker></defs>
      <path d="M17 49H623V145H17Z M17 184H623V277H17Z" fill="var(--ocean)" stroke="var(--coast)"/>
      <path d="M17 49H124L119 75L92 85L99 124L71 145H17Z M229 49H623V83L566 74L519 86L487 106L453 94L411 82L376 72L334 110L306 92L298 70Z
        M17 184H127L123 200L97 215L115 245L87 249L75 277H17Z M511 184H623V277H520L511 246L534 235L551 217Z" fill="var(--land)" opacity=".82"/>
      <text x="21" y="30">1405 · 郑和首航及后续航次</text><text x="21" y="168">1492 · 哥伦布首航</text>
      <path d="M564 75Q531 99 472 115Q411 146 314 102Q211 133 95 122" className="canal-trace"/>
      <path d="M555 224Q518 254 454 253Q303 287 104 251" className="canal-trace"/>
      {detail === 1 && <g stroke="var(--rust)" strokeWidth="2" strokeDasharray="5 3" fill="none" markerEnd={`url(#${arrow})`}>
        <path d="M455 85L381 120"/><path d="M217 113L269 92"/><path d="M429 222L367 240"/><path d="M332 221L271 239"/>
      </g>}
      {stops.map(([label,x,y]) => <g key={label}><circle cx={x} cy={y} r="4.5" fill="var(--mark-bg)" stroke="var(--era-fill)" strokeWidth="2"/>
        <text x={x} y={y-10} textAnchor="middle" className="svg-detail">{label}</text></g>)}
      {detail === 0 && <g>
        <FleetMark x={196} y={75}/><FleetMark x={226} y={75}/><FleetMark x={256} y={75}/>
        <FleetMark x={196} y={217}/><FleetMark x={226} y={217}/><FleetMark x={256} y={217}/>
        <text x="143" y="68" className="svg-detail" textAnchor="middle">船队</text>
        <text x="143" y="210" className="svg-detail" textAnchor="middle">三艘</text>
      </g>}
      {detail === 1 && <g fill="none" stroke="var(--rust)" strokeWidth="1.5">
        <circle cx="472" cy="115" r="11"/><circle cx="314" cy="102" r="11"/><circle cx="454" cy="253" r="11"/>
      </g>}
      {detail === 2 && <>
        <text x="263" y="73" className="svg-detail">出使 · 海上交往</text>
        <text x="263" y="218" className="svg-detail">西航 · 寻求通往亚洲的海路</text>
      </>}
      {detail === 3 && <>
        <path d="M213 66v13m0-7h207m0-6v13" stroke="var(--rust)" strokeWidth="1.3" strokeDasharray="4 3"/>
        <text x="317" y="63" className="svg-detail" textAnchor="middle">大舶尺度有争议</text>
        <text x="263" y="216" className="svg-detail">三船原尺寸难以复原</text>
      </>}
      <text x="25" y="304" className="svg-detail">两海域各自示意 · 船形符号不表示尺度或总数</text>
    </DiagramSvg>
    <DiagramNote><b>{topic}</b><div className="exhibit-two"><p><strong>郑和</strong>　{east}</p><p><strong>哥伦布</strong>　{west}</p></div></DiagramNote>
  </>
}
