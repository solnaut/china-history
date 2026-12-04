import type { Era } from '../types/history'

export const showYear = (year: number) => year < 0 ? '前'+Math.abs(year)+'年' : year+'年'
export const showSpan = (era: Era) => (era.approximate ? '约' : '')+showYear(era.start)+' — '+showYear(era.end)
export const readStored = (key: string) => {
  try { return localStorage.getItem('shanheji:'+key) } catch { return null }
}
export function storeValue(key: string, value: string) {
  try { localStorage.setItem('shanheji:'+key,value) } catch { /* Private browsing can disable storage. */ }
}

