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

export function Exhibition({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <main id="main-content" className="museum-main second-gallery">
    <div className="page-intro"><div><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div></div>
    {children}
  </main>
}

export function Choices({ label, items, active, onChange }: {
  label: string; items: readonly string[]; active: number; onChange: (index: number) => void
}) {
  return <div className="exhibit-controls" role="group" aria-label={label}>
    {items.map((item, index) => <button key={item} aria-pressed={index === active} onClick={() => {
      onChange(index)
      if (index !== active) playSound('page')
    }}>{item}</button>)}
  </div>
}
