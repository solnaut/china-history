import type { ReactNode } from 'react'

export function DiagramSvg({ label, children, box = '0 0 640 310' }: { label: string; children: ReactNode; box?: string }) {
  return <svg className="micro-svg" viewBox={box} aria-label={label}>{children}</svg>
}

export function DiagramTarget({ label, active, onSelect, children }: {
  label: string; active?: boolean; onSelect: () => void; children: ReactNode
}) {
  return <g role="button" aria-label={label} aria-pressed={active} tabIndex={0} className="svg-action diagram-target"
    onClick={onSelect} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect() } }}>{children}</g>
}

export function DiagramNote({ children }: { children: ReactNode }) {
  return <div className="diagram-readout" aria-live="polite">{children}</div>
}
