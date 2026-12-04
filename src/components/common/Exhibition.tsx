import type { CSSProperties, ReactNode } from 'react'
import type { Era, EraId, Journey } from '../../types/history'
import { playSound } from '../../utils/soundEngine'

export interface AtlasLinks {
  onEra: (id: EraId) => void
  onEvent: (id: string) => void
}

export type JourneyStop = Journey['stops'][number]

export function eraPalette(era: Era) {
  return Object.fromEntries(Object.entries(era.color).filter(([name]) => name !== 'name')
    .map(([name, value]) => ['--era-' + name, value])) as CSSProperties
}

export function Exhibition({ title, subtitle, navigation, children }: { title: string; subtitle: string; navigation?: ReactNode; children: ReactNode }) {
  return <main id="main-content" className="museum-main second-gallery">
    <header className="gallery-heading"><div><h1>{title}</h1><p>{subtitle}</p></div>{navigation}</header>
    {children}
  </main>
}

export function Choices({ label, items, active, onChange, className = '', colors, numbering }: {
  label: string; items: readonly string[]; active: number; onChange: (index: number) => void
  className?: string; colors?: readonly string[]; numbering?: readonly string[]
}) {
  return <div className={('exhibit-controls choice-tray ' + className).trim()} role="group" aria-label={label}>
    {items.map((item, index) => <button key={item} aria-pressed={index === active} onClick={() => {
      onChange(index)
      if (index !== active) playSound('page')
    }}>{colors && <i className="choice-dot" style={{background: colors[index]}}/>}
      {numbering && <span className="choice-number" aria-hidden="true">{numbering[index]}</span>}{item}</button>)}
  </div>
}

export function Meter({ value, max = 100, label, description }: { value: number; max?: number; label: string; description?: string }) {
  return <div className="museum-meter" role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, Math.min(max, value))} aria-valuetext={description}>
    <span style={{width: Math.max(0, Math.min(100, value / max * 100)) + '%'}}/>
  </div>
}
