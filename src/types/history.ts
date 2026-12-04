export const eraIds = [
  'xia', 'shang', 'western-zhou', 'spring-autumn', 'warring-states', 'qin',
  'western-han', 'eastern-han', 'three-kingdoms', 'jin-sixteen', 'northern-southern',
  'sui', 'tang', 'five-dynasties', 'northern-song', 'southern-song', 'yuan',
  'ming', 'qing', 'modern',
] as const

export type EraId = typeof eraIds[number]
export type Coordinates = [lon: number, lat: number]
export type RiverId = 'north-ancient' | 'south-huai' | 'modern'
export type Category = '政治' | '军事' | '变法' | '科技' | '思想' | '文化' | '外交' | '民生'
export interface Quotation { text: string; source: string; meaning: string }
export interface WorldEvent { year: number; region: string; title: string; note?: string }
export interface EraColor {
  name: string; primary: string; secondary: string; accent: string; seal: string; glow: string
}
export interface Territory {
  name: string; outline: Coordinates[]; label: Coordinates; tone: number
}
export interface TimelineBranch {
  id: string; name: string; start: number; end: number; lane: number; strength: number; from: string[]
}
export interface Era {
  id: EraId; name: string; start: number; end: number; approximate?: boolean
  color: EraColor; tagline: string; summary: string; verse: Quotation
  capitals: { name: string; coords: Coordinates }[]; figureIds: string[]
  strength: { territory: number; population: number; culture: number; technology: number; basis: string }
  branches: TimelineBranch[]; territories: Territory[]; yellowRiver: RiverId
  mapYear: number; mapNote: string
}
export interface Perspective { role: string; text: string }
export interface HistoryEvent {
  id: string; year: number; approximate?: boolean; title: string; eraId: EraId
  category: Category; importance: 1 | 2 | 3; coords: Coordinates
  ancientPlace: string; modernPlace: string; placeIds: string[]; highlight: string; narrative: string
  quote: Quotation; perspectives: Perspective[]; causes: string[]; effects: string[]
  world: WorldEvent; figureIds: string[]; diagramId?: string
}
export interface Place {
  id: string; name: string; coords: Coordinates; aliases: string[]
  history: { era: string; name: string; level: string; note: string }[]
}
export interface GeoRoute { id: string; name: string; eraIds: EraId[]; coords: Coordinates[]; kind: 'trade' | 'water' | 'wall' | 'migration' | 'sea' }
export type Relation = '师承' | '政敌' | '君臣' | '知己' | '文脉' | '亲族'
export interface Figure {
  id: string; name: string; eraId: EraId; life: string; courtesy: string; tags: string[]
  highlight: string; work: string; relations: { type: Relation; targetId: string; note: string }[]
}
export interface Journey {
  id: string; title: string; figureIds: string[]; eraId: EraId
  stops: { name: string; coords: Coordinates; year: number; note: string; verse: string }[]
}
export interface LifeArchive { id: string; name: string; eraIds: EraId[]; food: string; dress: string; home: string; travel: string; custom: string }
export interface PriceExample { era: string; item: string; price: string; comparator: string; equivalent: string; source: string; caveat: string }
export interface RankLadder { era: string; offices: { rank: string; title: string; duty: string }[] }
export interface TopicNode { id: string; title: string; eraId: EraId; note: string; previous: string[] }
export interface Diagram { id: string; title: string; kind: '剖面' | '线路' | '座次' | '流程' | '对照'; labels: string[]; note: string }
export interface Scenario {
  id: string; title: string; eraId: EraId; eventId: string; premise: string
  choices: { title: string; immediate: string; longTerm: string; comparison: string }[]
}
export interface IdentityCard { lifeId: string; title: string; home: string; skill: string; dilemma: string }
export interface CompassQuestion { id: string; china: { year: number; title: string }; world: WorldEvent; answer: '中国先' | '域外先' | '同年'; note: string }

