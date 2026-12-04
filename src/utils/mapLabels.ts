export interface LabelBox { x: number; y: number; width: number; height: number }

export function boxesOverlap(a: LabelBox, b: LabelBox) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]]

export function placeLabel(x: number, y: number, width: number, height: number, occupied: LabelBox[], frame: LabelBox, minDistance = 0) {
  const offsets = minDistance ? [] : [[0, 0]]
  for (const distance of [18, 32, 50, 68, 88, 112, 144]) {
    if (distance >= minDistance) offsets.push(...directions.map(([dx, dy]) => [dx * distance, dy * distance]))
  }
  for (const [dx, dy] of offsets) {
    const box = { x: x + dx - width / 2, y: y + dy - height / 2, width, height }
    if (box.x < frame.x || box.y < frame.y || box.x + width > frame.x + frame.width || box.y + height > frame.y + frame.height) continue
    if (!occupied.some(other => boxesOverlap(box, other))) return box
  }
}
