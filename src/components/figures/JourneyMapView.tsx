import { useEffect, useMemo, useRef, useState } from 'react'
import { geoGraticule10, geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import atlas from 'world-atlas/countries-110m.json'
import { journeys } from '../../data/journeys'
import { eraById } from '../../data/eras'
import { rivers, yellowRivers, riverForYear } from '../../data/geography'
import type { Coordinates, EraId, Journey } from '../../types/history'
import { Duet759 } from './Duet759'
import { duetRoutes } from './duet759Model'
import { showYear } from '../../utils/display'
import { playSound } from '../../utils/soundEngine'
import { Choices, eraPalette, type JourneyStop } from '../common/Exhibition'

const width = 780
const height = 440
const topology = atlas as unknown as Topology<{ countries: GeometryCollection }>
const land = feature(topology, topology.objects.countries)
const graticule = geoGraticule10()

export function journeyProjection(journey: Journey) {
  const coords = journey.stops.map(stop => stop.coords)
  const lon = coords.map(point => point[0])
  const lat = coords.map(point => point[1])
  const padding = Math.max(2.5, (Math.max(...lon) - Math.min(...lon)) * 0.08)
  const corners = [
    [Math.min(...lon) - padding, Math.min(...lat) - padding],
    [Math.max(...lon) + padding, Math.max(...lat) + padding],
  ]
  const center = (Math.min(...lon) + Math.max(...lon)) / 2
  return geoMercator().rotate([-center, 0]).fitExtent([[42, 42], [width - 42, height - 42]], {
    type: 'GeometryCollection', geometries: [
      { type: 'MultiPoint', coordinates: corners },
      { type: 'LineString', coordinates: coords },
    ],
  }).clipExtent([[0, 0], [width, height]])
}

const modernNames: Record<string, string> = {
  长安: '陕西西安', 洛阳: '河南洛阳', 大宛: '费尔干纳盆地', 高昌: '新疆吐鲁番', 碎叶: '吉尔吉斯斯坦托克马克附近',
  康居: '中亚锡尔河流域', 那烂陀: '印度比哈尔邦', 隆中: '湖北襄阳', 祁山: '甘肃礼县一带', 五丈原: '陕西宝鸡岐山',
  秦州: '甘肃天水', 同谷: '甘肃成县', 夔州: '重庆奉节', 汴京: '河南开封', 密州: '山东诸城', 黄州: '湖北黄冈',
  临安: '浙江杭州', 建康: '江苏南京', 占城: '越南中部沿海', 古里: '印度科泽科德', 锡兰: '斯里兰卡',
  忽鲁谟斯: '伊朗霍尔木兹海峡一带', 木骨都束: '索马里摩加迪沙', 龙场: '贵州修文', 赣州: '江西赣州',
  皎平渡: '川滇交界金沙江渡口', 吴起镇: '陕西吴起', 大夏: '阿富汗巴尔赫一带',
  河西通道: '甘肃河西走廊', 成都: '四川成都', 汉中: '陕西汉中', 江油青莲: '四川江油青莲镇', 荆门山: '湖北宜都',
  安陆: '湖北安陆', 白帝城: '重庆奉节', 当涂: '安徽当涂', 岳阳: '湖南岳阳', 湘江舟中: '湖南湘江一带',
  眉山: '四川眉山', 杭州: '浙江杭州', 徐州: '江苏徐州', 惠州: '广东惠州', 儋州: '海南儋州',
  汤阴: '河南汤阴', 开封: '河南开封', 襄阳: '湖北襄阳', 郾城: '河南漯河', 太仓刘家港: '江苏太仓浏河',
  福建长乐: '福建福州长乐', 余姚: '浙江余姚', 北京: '北京市', 南昌: '江西南昌', 南宁: '广西南宁',
  南安青龙铺: '江西大余一带', 江阴: '江苏江阴', 天台山: '浙江台州天台山', 衡山: '湖南衡阳衡山',
  桂林: '广西桂林', 贵阳: '贵州贵阳', 丽江: '云南丽江', 鸡足山: '云南宾川鸡足山', 福州: '福建福州',
  虎门: '广东东莞虎门', 西安: '陕西西安', 伊犁: '新疆伊犁', 昆明: '云南昆明', 普宁: '广东普宁',
  于都: '江西赣州于都', 湘江: '广西全州、兴安一带', 遵义: '贵州遵义', 茅台: '贵州仁怀茅台镇',
  泸定: '四川甘孜泸定', 腊子口: '甘肃甘南迭部',
}
export function journeyModernName(name: string) {
  return modernNames[name] ?? modernNames[Object.keys(modernNames).find(key => name.includes(key)) ?? ''] ?? name
}

export function JourneyMapView({ routeId, initialStop = 0, onRoute, onEra, onStop }: {
  routeId: string; initialStop?: number; onRoute: (id: string) => void; onEra: (id: EraId) => void; onStop: (id: EraId, stop: JourneyStop) => void
}) {
  const index = Math.max(0, journeys.findIndex(item => item.id === routeId))
  const route = journeys[index]
  return <div className="ruled-frame exhibit-sheet era-scope" style={eraPalette(eraById[route.eraId])}>
    <Choices className="scrolling-tray" label="行迹卷签" active={index} items={journeys.map(item=>item.title)}
      colors={journeys.map(item=>eraById[item.eraId].color.secondary)} onChange={next=>onRoute(journeys[next].id)}/>
    <JourneyRoute key={route.id} route={route} initialStop={initialStop} onEra={onEra} onStop={onStop}/>
  </div>
}

function JourneyRoute({ route, initialStop, onEra, onStop }: { route: Journey; initialStop: number; onEra: (id: EraId) => void; onStop: (id: EraId, stop: JourneyStop) => void }) {
  const [index, setIndex] = useState(route.stops[initialStop] ? initialStop : 0)
  const [playing, setPlaying] = useState(false)
  const [duetOpen, setDuetOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const last = route.stops.length - 1
  const stop = route.stops[index]
  useEffect(() => {
    if (!playing || index === last) return
    const timer = window.setTimeout(() => {
      setIndex(index + 1)
      if (index + 1 === last) setPlaying(false)
    }, 1400)
    return () => window.clearTimeout(timer)
  }, [index, last, playing])
  const map = useMemo(() => {
    const projection = journeyProjection(route)
    const path = geoPath(projection)
    const line = (coords: Coordinates[]) => path({ type: 'LineString', coordinates: coords }) ?? ''
    return { land: path(land) ?? '', grid: path(graticule) ?? '', line, projection }
  }, [route])
  const coords = route.stops.map(item => item.coords)
  const move = (next: number) => { setPlaying(false); setIndex(next); playSound('pluck') }
  const markers = route.stops.map(({ coords }) => map.projection(coords)!)
  return <>
    <div className="exhibit-split">
      <div className="journey-map">
        <svg viewBox={`0 0 ${width} ${height}`} aria-label={route.title + '行迹地图'}>
          <defs>
            <radialGradient id="journey-water"><stop stopColor="var(--ocean)"/><stop offset="1" stopColor="var(--ocean-edge)"/></radialGradient>
            <linearGradient id="journey-land" x2=".85" y2="1"><stop stopColor="var(--land-light)"/><stop offset="1" stopColor="var(--land)"/></linearGradient>
          </defs>
          <rect width={width} height={height} fill="url(#journey-water)"/>
          <path d={map.land} fill="url(#journey-land)" stroke="var(--coast)" strokeWidth=".7"/>
          <path d={map.grid} fill="none" stroke="var(--grid-ink)" strokeOpacity=".25"/>
          {[yellowRivers[riverForYear(stop.year)], ...rivers].map(river =>
            <path key={river.name} d={map.line(river.coords)} fill="none" stroke="var(--river)" strokeWidth="1.6"/>)}
          <path d={map.line(coords)} fill="none" stroke="var(--era-fill)" strokeDasharray="5 6" strokeWidth="2" opacity=".65"/>
          {index > 0 && <path key={index} className="journey-ink" d={map.line(coords.slice(0, index + 1))}
            fill="none" stroke="var(--rust)" strokeWidth="4" strokeLinecap="round" pathLength="1"/>}
          {route.stops.map((item, i) => {
            const [x,y] = markers[i]
            const siblings = markers.flatMap(([mx,my], k) => Math.hypot(mx-x,my-y) < 22 ? [k] : [])
            const shift = (siblings.indexOf(i) - (siblings.length - 1) / 2) * 25
            return <g key={i} role="button" tabIndex={0} aria-label={item.name + '，第' + (i + 1) + '站'} aria-pressed={i === index}
              className="svg-action journey-stop" transform={`translate(${x} ${y})`}
              onClick={() => move(i)} onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); move(i) }
              }}>
              {shift !== 0 && <path d={`M0 0v-15l${shift} -6`} fill="none" stroke="var(--map-ink)"/>}
              <circle cx={shift} cy={shift ? -21 : 0} r={i === index ? 13 : 11}
                fill={i === index ? 'var(--rust)' : 'var(--mark-bg)'} stroke={i === index ? 'var(--rust)' : 'var(--map-ink)'}/>
              <text x={shift} y={shift ? -21 : 0} fill={i === index ? 'var(--surface)' : 'var(--map-ink)'}>{i + 1}</text>
            </g>
          })}
          <text x="20" y="418" fill="var(--map-ink)" fontSize="14">北 ↑　黄河、长江及主要水系</text>
        </svg>
        <p className="exhibit-note">以今地定位，虚线连接史载节点；航路与古道按展陈尺度示意。</p>
      </div>
      <article className="exhibit-annotation" aria-live="polite">
        <small>{route.title} · 第{index + 1}站 / 共{route.stops.length}站 · {showYear(stop.year)}</small>
        <h2>{stop.name}</h2><p>今地 · {journeyModernName(stop.name)}</p><p>{stop.note}</p>
        <blockquote className="original">{stop.verse}</blockquote>
        {duetRoutes.some(id => id === route.id) && <button className="duet-entry" type="button" ref={opener}
          aria-haspopup="dialog" onClick={() => { setPlaying(false); setDuetOpen(true) }}>
          <span>同看 759 年</span><small>李白与杜甫 · 展签配对</small>
        </button>}
        <div className="exhibit-controls">
          <button onClick={() => onStop(route.eraId, stop)}>在山河总览查看此站</button>
          <button onClick={() => onEra(route.eraId)}>游览{eraById[route.eraId].name}</button>
        </div>
      </article>
    </div>
    <div className="exhibit-controls" aria-label="行迹回放">
      <button disabled={index === 0} onClick={() => move(index - 1)}>上一站</button>
      <button className="primary-exhibit-action" aria-pressed={playing} onClick={() => { if (!playing && index === last) setIndex(0); setPlaying(!playing) }}>{playing ? '暂停' : '播放行迹'}</button>
      <button disabled={index === last} onClick={() => move(index + 1)}>下一站</button>
    </div>
    <ol className="journey-timeline">{route.stops.map((item, i) => <li key={i}>
      <button aria-current={i === index ? 'step' : undefined} onClick={() => move(i)}><time>{showYear(item.year)}</time><b>{item.name}</b></button>
    </li>)}</ol>
    {duetOpen && <Duet759 onStop={onStop} close={() => {
      setDuetOpen(false)
      window.requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }))
    }}/>}
  </>
}
