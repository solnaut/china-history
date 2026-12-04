import { describe, expect, it } from 'vitest'
import { boxesOverlap, placeLabel } from './mapLabels'

describe('map label placement', () => {
  const occupied = [{ x: 120, y: 68, width: 63, height: 22 }]
  const frame = { x: 0, y: 0, width: 300, height: 200 }

  it('moves a polity label away from the capital at the same coordinates', () => {
    const label = placeLabel(149, 78, 30, 30, occupied, frame, 48)
    expect(label).toBeDefined()
    expect(boxesOverlap(label!, occupied[0])).toBe(false)
    expect(Math.hypot(label!.x + 15 - 149, label!.y + 15 - 78)).toBeGreaterThanOrEqual(48)
  })

  it('omits an optional label when the remaining area is occupied', () => {
    expect(placeLabel(50, 50, 40, 20, [frame], frame)).toBeUndefined()
  })
})
