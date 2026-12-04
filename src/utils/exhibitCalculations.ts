import type { CompassQuestion } from '../types/history'

export const priceMeasures = [
  { currency: '钱', unit: '石', price: [5,5], defaultAmount: 100, max:200, step:1, ration: [.03,.05] },
  { currency: '钱', unit: '斗', price: [3,4], defaultAmount: 100, max:200, step:1, ration: [.12,.20] },
  { currency: '两银', unit: '石', price: [.5,.5], defaultAmount: 1, max:5, step:.05, ration: [.006,.010] },
] as const

export function grainPurchase(amount: number, measure: typeof priceMeasures[number]) {
  const [low, high] = measure.price
  const minimum = Math.max(0, amount) / high
  const maximum = Math.max(0, amount) / low
  return {
    grain: [minimum, maximum] as const,
    days: [minimum / measure.ration[1], maximum / measure.ration[0]] as const,
  }
}

export type QuizScore = { correct: number; streak: number; bestStreak: number }

export function scoreCompass(score: QuizScore, guess: CompassQuestion['answer'], question: CompassQuestion): QuizScore {
  const correct = guess === question.answer
  const streak = correct ? score.streak + 1 : 0
  return { correct: score.correct + Number(correct), streak, bestStreak: Math.max(score.bestStreak, streak) }
}

export function yearsBetween(first: number, second: number) {
  return Math.abs(first - second) - Number((first < 0 && second > 0) || (first > 0 && second < 0))
}
