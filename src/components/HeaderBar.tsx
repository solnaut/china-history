import { MessagesSquare, Moon, Search, Sun, Volume2, VolumeX } from 'lucide-react'
import { SealStamp } from './common/SealStamp'

export const modes = ['山河总览','人物星图','五线全景','烟火人间','穿越剧场'] as const
export type Mode = typeof modes[number]

interface Props {
  mode:Mode; onMode:(mode:Mode)=>void; dark:boolean; onTheme:()=>void
  sound:boolean; onSound:()=>void; count:number; onSeals:()=>void; onSearch:()=>void; onAsk:()=>void
}
export function HeaderBar({mode,onMode,dark,onTheme,sound,onSound,count,onSeals,onSearch,onAsk}:Props) {
  return <header className="masthead">
    <button className="brand" onClick={()=>onMode('山河总览')} aria-label="山河纪首页">
      <SealStamp name="山河" variant="baiwen"/>
      <span className="brand-text"><strong>山河纪</strong><small>中国通史交互长卷</small></span>
    </button>
    <nav className="primary-nav" aria-label="博物馆展厅">
      {modes.map(item=><button key={item} type="button" aria-current={mode===item?'page':undefined} onClick={()=>onMode(item)}>{item}</button>)}
    </nav>
    <div className="header-actions">
      <button className="header-search" onClick={onSearch} aria-label="全卷检索" title="全卷检索（Ctrl+K 或 /）"><Search size={16}/><span>检索</span><kbd>⌘ / Ctrl K</kbd></button>
      <button className="icon-button" onClick={onTheme} aria-label={dark?'切换宣纸日览':'切换夜览墨玉'} title={dark?'宣纸日览':'夜览墨玉'}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
      <button className="icon-button" onClick={onSound} aria-label="古风声景" aria-pressed={sound} title={sound?'关闭声景':'开启声景'}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
      <button className="icon-button" onClick={onAsk} aria-label="史官问对" title="问对"><MessagesSquare size={18}/></button>
      <button className="seal-count" onClick={onSeals} aria-label={'朝代印谱，已收集 '+count+' 枚'} title="朝代印谱"><span>印</span><b>{count}</b><small>/ 20</small></button>
    </div>
  </header>
}

