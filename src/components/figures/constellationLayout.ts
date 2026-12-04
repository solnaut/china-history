import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum } from 'd3-force'
import { figures } from '../../data/figures'
import { eraIds, type Figure, type Relation } from '../../types/history'

export const constellationWidth = 1160
export const constellationHeight = 640
export const allRelations = figures.flatMap(person => person.relations.map(edge => ({ ...edge, from: person.id, to: edge.targetId })))
const edgeKey = (edge: typeof allRelations[number]) => [edge.from, edge.to].sort().join(':') + ':' + edge.type
const drawnRelations = [...new Map(allRelations.map(edge => [edgeKey(edge), edge])).values()]
export interface ConstellationNode { person: Figure; x: number; y: number; fx?: number | null; fy?: number | null }
interface Edge extends SimulationLinkDatum<ConstellationNode> { type: Relation; key: string }

const bounds = { left: 42, right: constellationWidth - 42, top: 38, bottom: constellationHeight - 62 }
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function simulateConstellation(people: Figure[]) {
  const ids = new Set(people.map(person => person.id))
  const eraPosition = (person: Figure) => 64 + eraIds.indexOf(person.eraId) * (constellationWidth - 128) / (eraIds.length - 1)
  const nodes: ConstellationNode[] = people.map((person, index) => ({
    person, x: eraPosition(person), y: constellationHeight / 2 + (index % 9 - 4) * 48,
  }))
  const links: Edge[] = drawnRelations.filter(edge => ids.has(edge.from) && ids.has(edge.to))
    .map(edge => ({ source: edge.from, target: edge.to, type: edge.type, key: edgeKey(edge) }))
  const boundNodes = () => {
    for (const node of nodes) {
      node.x = clamp(node.x, bounds.left, bounds.right)
      node.y = clamp(node.y, bounds.top, bounds.bottom)
    }
  }
  const simulation = forceSimulation(nodes).stop()
    .force('link', forceLink<ConstellationNode, Edge>(links).id(node => node.person.id).distance(112)
      .strength(edge=>112/(580+6*Math.abs(eraPosition((edge.source as ConstellationNode).person)-eraPosition((edge.target as ConstellationNode).person)))))
    .force('charge', forceManyBody<ConstellationNode>().strength(-240).distanceMax(225))
    .force('era', forceX<ConstellationNode>(node => eraPosition(node.person)).strength(.45))
    .force('latitude', forceY<ConstellationNode>(constellationHeight / 2).strength(.08))
    .force('collision', forceCollide<ConstellationNode>(40).iterations(3))
    .force('bounds', boundNodes)
  simulation.tick(260)
  boundNodes()

  // A circular force can leave rectangular nameplates touching on the diagonal.
  const settled: ConstellationNode[] = []
  const fits = (x: number, y: number) => settled.every(node => Math.abs(node.x - x) >= 78 || Math.abs(node.y - y) >= 65)
  const placementOrder = [...nodes].sort((a,b) =>
    Math.abs(eraPosition(b.person)-constellationWidth/2)-Math.abs(eraPosition(a.person)-constellationWidth/2))
  for (const node of placementOrder) {
    const target = eraPosition(node.person)
    if (!fits(node.x, node.y) || Math.abs(node.x-target)>170) {
      let nearest: { x: number; y: number; distance: number } | undefined
      for (let y = bounds.top; y <= bounds.bottom; y += 13) {
        for (let x = bounds.left; x <= bounds.right; x += 13) {
          const distance = Math.hypot(node.x - x, node.y - y) + 2 * Math.max(0, Math.abs(target-x)-130)
          if (distance < (nearest?.distance ?? Infinity) && fits(x, y)) nearest = { x, y, distance }
        }
      }
      if (nearest) { node.x = nearest.x; node.y = nearest.y }
    }
    settled.push(node)
  }
  return { nodes, links, simulation }
}
