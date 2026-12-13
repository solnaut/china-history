import { geoMercator, geoPath } from 'd3-geo'
import { riverForYear, rivers, yellowRivers } from '../../data/geography'
import { stations } from './duet759Model'

const projection = geoMercator().fitExtent([[104, 76],[376, 248]], {
  type: 'MultiPoint', coordinates: stations.map(stop => stop.coords),
}).clipExtent([[0, 0],[480, 316]])
const path = geoPath(projection)
const waterways = [yellowRivers[riverForYear(759)], ...rivers].map(river => ({
  name: river.name, d: path({ type: 'LineString', coordinates: river.coords }) ?? '',
}))
const pins = stations.map(stop => {
  const [x, y] = projection(stop.coords)!
  return { name: stop.name, left: x / 480 * 100 + '%', top: y / 316 * 100 + '%' }
})

export function DuetMap({ matched, choose }: { matched: string[]; choose: (name: string) => void }) {
  return <div className="duet-map" role="group" aria-label="三站方位示意，选一个地名">
    <svg viewBox="0 0 480 316" preserveAspectRatio="none" aria-hidden="true">
      {waterways.map(river => <path key={river.name} d={river.d} fill="none" stroke="var(--river)" strokeWidth="3"/>)}
    </svg>
    <small className="duet-north">北 ↑</small>
    {pins.map(pin => <div className="duet-anchor" key={pin.name} data-place={pin.name} style={{ left: pin.left, top: pin.top }}>
      <button type="button" aria-label={'地名 · ' + pin.name + (matched.includes(pin.name) ? '，已配对' : '')}
        data-lit={matched.includes(pin.name)} onClick={() => choose(pin.name)}>
        {matched.includes(pin.name) && <span aria-hidden="true">✓ </span>}{pin.name}
      </button>
    </div>)}
    <small className="duet-legend">三站方位示意 · 线为水系</small>
  </div>
}
