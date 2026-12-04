import { expect, it } from 'vitest'
import { figures } from '../../data/figures'
import { constellationHeight, constellationWidth, simulateConstellation } from './constellationLayout'

it('keeps all 68 nameplates apart and within the chart', () => {
  const { nodes } = simulateConstellation(figures)
  expect(nodes).toHaveLength(68)
  for (const [index, node] of nodes.entries()) {
    expect(node.x).toBeGreaterThanOrEqual(42)
    expect(node.x).toBeLessThanOrEqual(constellationWidth - 42)
    expect(node.y).toBeGreaterThanOrEqual(38)
    expect(node.y).toBeLessThanOrEqual(constellationHeight - 62)
    for (const other of nodes.slice(index + 1)) {
      expect(Math.abs(node.x - other.x) >= 78 || Math.abs(node.y - other.y) >= 65,
        `${node.person.name} · ${other.person.name}`).toBe(true)
    }
  }
})

it('keeps modern figures toward the end of the chronological band', () => {
  const { nodes } = simulateConstellation(figures)
  const modern = nodes.filter(node => node.person.eraId === 'modern')
  expect(modern.filter(node => node.x <= constellationWidth * .76).map(node=>[node.person.name,Math.round(node.x)])).toEqual([])
})
