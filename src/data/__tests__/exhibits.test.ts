import { describe, expect, it } from 'vitest'
import { grainPurchase, priceMeasures, scoreCompass, yearsBetween } from '../../utils/exhibitCalculations'
import { historianAnswer, historianPrompts } from '../../utils/historian'
import { eventById } from '../events'
import { compass } from '../interactive'

describe('展厅交互计算', () => {
  it('保持钱银与史载计量单位，按价格和口粮上下界估算', () => {
    expect(grainPurchase(100, priceMeasures[0]).grain).toEqual([20, 20])
    expect(grainPurchase(100, priceMeasures[1]).grain).toEqual([25, 100 / 3])
    expect(grainPurchase(1, priceMeasures[2]).grain).toEqual([2, 2])
    expect(grainPurchase(0, priceMeasures[0]).days).toEqual([0, 0])
    expect(grainPurchase(100, priceMeasures[1]).days[0]).toBe(125)
  })
  it('计入同年题，错答清空当前连胜并保留最长纪录', () => {
    const item = compass.find(question => question.answer === '同年')!
    const first = scoreCompass({ correct: 1, streak: 1, bestStreak: 1 }, '同年', item)
    expect(first).toEqual({ correct: 2, streak: 2, bestStreak: 2 })
    expect(scoreCompass(first, '域外先', item)).toEqual({ correct: 2, streak: 0, bestStreak: 2 })
    expect(yearsBetween(-1, 1)).toBe(1)
    expect(yearsBetween(1492, 1405)).toBe(87)
  })
})

describe('离线史官问对', () => {
  it('找到纪事与原典，并给出可解析的事件入口', () => {
    const answer = historianAnswer('鸿门宴发生了什么？', '', 'tang')
    expect(answer.passages[0].title).toBe('鸿门宴')
    expect(answer.quote).toEqual(eventById.hongmen.quote)
    expect(answer.links).toContainEqual({ id: 'hongmen', title: '鸿门宴' })
  })
  it('检索人物行迹、时代日常与格物专题', () => {
    expect(historianAnswer('李白的行迹经过哪里？', 'libai', 'tang').passages.some(item => item.title === '李白仗剑漫游')).toBe(true)
    expect(historianAnswer('唐朝的百姓吃什么？', '', 'qing').passages.some(item => item.title === '隋唐的百姓日常')).toBe(true)
    expect(historianAnswer('宝瓶口如何分水？', '', 'warring-states').passages.some(item => item.title === '都江堰分水')).toBe(true)
    expect(historianPrompts('zheng-he', 'tang')).toContain('郑和下西洋的行迹经过哪里？')
  })
  it('找不到关键词时说明依据并提供本朝展签', () => {
    const answer = historianAnswer('zz369013', '', 'tang')
    expect(answer.approximate).toBe(true)
    expect(answer.links.every(link => eventById[link.id])).toBe(true)
    expect(answer.quote.source).toBeTruthy()
  })
})
