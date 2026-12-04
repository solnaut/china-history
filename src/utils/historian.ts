import { dailyLife } from '../data/dailyLife'
import { eraById, eras } from '../data/eras'
import { events } from '../data/events'
import { figureById, figures } from '../data/figures'
import { journeys } from '../data/journeys'
import { diagrams, inventions, schools } from '../data/topics'
import type { EraId, Quotation } from '../types/history'
import { showYear } from './display'

interface Passage {
  kind: '纪事' | '人物' | '行迹' | '日常' | '专题'
  title: string
  eraIds: EraId[]
  text: string
  keywords?: string
  people?: string[]
  eventId?: string
  quote?: Quotation
}
const passages: Passage[] = [
  ...events.map(event => ({
    kind: '纪事' as const, title: event.title, eraIds: [event.eraId], eventId: event.id,
    people: event.figureIds, text: event.narrative, quote: event.quote,
    keywords: event.ancientPlace + ' ' + event.modernPlace + ' ' + event.category + ' ' + event.highlight,
  })),
  ...figures.map(figure => ({
    kind: '人物' as const, title: figure.name, eraIds: [figure.eraId], people: [figure.id],
    text: figure.highlight + ' 传世作品或相关史料：' + figure.work + '。',
    keywords: figure.courtesy + ' ' + figure.tags.join(' ') + ' ' + figure.work + ' 生平 代表作',
  })),
  ...journeys.map(journey => ({
    kind: '行迹' as const, title: journey.title, eraIds: [journey.eraId], people: journey.figureIds,
    text: journey.stops.map(stop => showYear(stop.year) + ' ' + stop.name).join(' → ') + '。',
    keywords: '行迹 去过哪里 行程 地名 ' + journey.stops.map(stop => stop.name + ' ' + stop.note).join(' '),
  })),
  ...dailyLife.map(item => ({
    kind: '日常' as const, title: item.name + '的百姓日常', eraIds: item.eraIds,
    text: '饭食：' + item.food + ' 衣着：' + item.dress + ' 居所：' + item.home + ' 出行：' + item.travel + ' 礼俗：' + item.custom,
    keywords: '吃什么 食物 衣食住行 日常 百姓 风俗',
  })),
  ...[...inventions, ...schools].map(item => ({
    kind: '专题' as const, title: item.title, eraIds: [item.eraId], text: item.note, keywords: '思想 技艺 工艺 发明',
  })),
  ...diagrams.map(item => {
    const linked = events.filter(event => event.diagramId === item.id)
    return {
      kind: '专题' as const, title: item.title, eraIds: linked.map(event => event.eraId), text: item.note,
      keywords: item.labels.join(' ') + ' 图解 原理', eventId: linked[0]?.id, quote: linked[0]?.quote,
    }
  }),
]

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const searchable = passages.map(passage => ({
  passage, title: normalize(passage.title), keywords: normalize(passage.keywords ?? ''), body: normalize(passage.text),
}))
function bigrams(value: string) {
  const query = normalize(value).replace(/请问|请教|告诉我|能否|怎样|如何|为什么|是什么|有什么|哪些|一下|关于|当时|有何|怎么/g, '')
  return [...new Set(Array.from({ length: Math.max(0, query.length - 1) }, (_, i) => query.slice(i, i + 2)))]
}

export interface HistorianAnswer {
  context: string
  passages: { title: string; kind: Passage['kind']; text: string }[]
  quote: Quotation
  links: { id: string; title: string }[]
  approximate: boolean
}

export function historianAnswer(question: string, speakerId: string, currentEra: EraId, previous = ''): HistorianAnswer {
  const speaker = figureById[speakerId]
  const namedFigure = [...figures].sort((a,b) => b.name.length - a.name.length).find(figure => question.includes(figure.name))
  const namedEra = [...eras].sort((a,b) => b.name.length - a.name.length).find(item => item.name.length > 1 ?
    question.includes(item.name) : ['朝','代','时'].some(suffix => question.includes(item.name + suffix)))
  const period = namedEra?.id ?? namedFigure?.eraId ?? speaker?.eraId ?? currentEra
  const query = normalize(question)
  const terms = bigrams(question)
  const followUp = /^(那|它|这|后面|后来|接下来|接着|继续|再说|详细|然后)/.test(question)
  const priorTerms = followUp ? bigrams(previous) : []
  const intent = /行迹|行程|去过|路线|途经/.test(question) ? '行迹' : /日常|吃什么|百姓|衣食|衣着|风俗/.test(question) ? '日常' :
    /生平|代表作|作品|字号/.test(question) ? '人物' : /原理|图解|技艺|工艺|思想/.test(question) ? '专题' : undefined
  const ranked = searchable.map(({ passage, title, keywords, body }) => {
    const match = terms.reduce((sum, term) => sum + (title.includes(term) ? 10 : keywords.includes(term) ? 4 : body.includes(term) ? 1 : 0), 0)
    const exact = title.length >= 2 && query.includes(title) ? 32 : 0
    const direct = passage.people?.includes(namedFigure?.id ?? speakerId)
    const local = passage.eraIds.includes(period)
    const follow = priorTerms.reduce((sum, term) => sum + (title.includes(term) ? 3 : keywords.includes(term) ? 1 : 0), 0)
    return {
      passage, matched: match + exact + follow > 3,
      score: match + exact + follow + (direct ? 9 : 0) + (local ? 5 : 0) + (intent === passage.kind && (local || direct || match > 0) ? 13 : 0),
    }
  }).sort((a,b) => b.score - a.score)
  const approximate = !ranked.some(item => item.matched)
  const relevant = ranked.filter(({ passage, matched }) => approximate ?
    passage.eraIds.includes(period) || passage.people?.includes(speakerId) : matched || intent === passage.kind && passage.eraIds.includes(period))
  const best = [...new Map(relevant.map(({passage}) => [passage.title,passage])).values()].slice(0, 3)
  const basis = best.find(passage => passage.quote)
  const sourceEvent = events.find(event => event.id === basis?.eventId)
  const lens = speaker ?
    speaker.name + '生活在' + eraById[speaker.eraId].name + '；其经历涉及' + speaker.tags.join('、') + '。这是据档案整理的时代视角。' :
    '以' + eraById[period].name + '为线索对读展卷。'
  const links = [...new Set(best.flatMap(passage => passage.eventId ? [passage.eventId] : []))]
  if (!links.length) {
    const related = events.find(event => speaker && event.eraId === period && event.figureIds.includes(speaker.id)) ??
      events.find(event => event.eraId === period && event.importance === 3)
    if (related) links.push(related.id)
  }
  return {
    context: lens + (sourceEvent && !speaker ? ' ' + sourceEvent.perspectives[0].role + '视角（情境释读）：' + sourceEvent.perspectives[0].text : ''),
    passages: best.map(({ title, kind, text }) => ({ title, kind, text })),
    quote: basis?.quote ?? eraById[period].verse,
    links: links.map(id => ({ id, title: events.find(event => event.id === id)!.title })),
    approximate,
  }
}

export function historianPrompts(speakerId: string, eraId: EraId) {
  const speaker = figureById[speakerId]
  const era = speaker?.eraId ?? eraId
  const landmark = events.find(event => speaker ? event.figureIds.includes(speaker.id) : event.eraId === era && event.importance === 3) ??
    events.find(event => event.eraId === era)!
  const route = journeys.find(item => item.figureIds.includes(speakerId))
  const topic = [...inventions,...schools].find(item => item.eraId === era)
  return [
    speaker ? speaker.name + '有什么代表作？' : eraById[era].name + '的百姓吃什么？',
    landmark.title + '发生了什么？',
    route ? route.title + '的行迹经过哪里？' : speaker ? eraById[era].name + '的百姓吃什么？' : landmark.ancientPlace + '发生过哪些事？',
    topic ? topic.title + '是什么？' : '如何理解' + eraById[era].name + '的原典？',
  ]
}
