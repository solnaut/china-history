import { useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, CornerDownLeft, Search } from 'lucide-react'
import { searchHistory, type SearchKind, type SearchResult } from '../utils/search'
import { Modal } from './common/Modal'

const kinds = ['全部','朝代','事件','人物','地名','原典'] as const
export function SearchModal({close,select}:{close:()=>void;select:(result:SearchResult)=>void}) {
  const input=useRef<HTMLInputElement>(null)
  const [query,setQuery]=useState('')
  const [kind,setKind]=useState<SearchKind|'全部'>('全部')
  const [cursor,setCursor]=useState(0)
  const results=useMemo(()=>searchHistory(query,kind==='全部'?undefined:kind),[query,kind])
  return <Modal name="全卷检索" close={close} className="search-dialog">
    <div className="search-box"><Search size={20}/><input ref={input} autoFocus value={query} placeholder="朝代、人物、地名，或记得的一句原典" aria-label="输入检索关键词"
      onChange={event=>{setQuery(event.target.value);setCursor(0)}}
      onKeyDown={event=>{
        if(event.nativeEvent.isComposing||results.length===0) return
        if(event.key==='Enter'){event.preventDefault();select(results[cursor]);return}
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){
          event.preventDefault()
          const next=(cursor+(event.key==='ArrowDown'?1:results.length-1))%results.length
          setCursor(next)
          document.getElementById('search-result-'+next)?.scrollIntoView({block:'nearest'})
        }
      }}/>
    </div>
    <div className="segmented search-kinds">{kinds.map(value=><button key={value} aria-pressed={kind===value} onClick={()=>{setKind(value);setCursor(0);input.current?.focus()}}>{value}</button>)}</div>
    {query.trim() ? <ul className="search-results">{results.map((result,i)=><li key={result.kind+result.id}>
      <button id={'search-result-'+i} className={cursor===i?'chosen':''} onMouseEnter={()=>setCursor(i)} onClick={()=>select(result)}>
        <span className="ink-tag">{result.kind}</span><span><strong>{result.title}</strong><small>{result.note}</small></span>
      </button>
    </li>)}{results.length===0&&<li className="search-empty">暂未检索到匹配条目，可缩短关键词或切换分类。</li>}</ul> :
    <div className="search-suggestions"><p>从这些线索开始</p>{['长安','苏轼','安史之乱','大江东去'].map(value=><button key={value} onClick={()=>{setQuery(value);setKind('全部');setCursor(0);input.current?.focus()}}>{value}</button>)}</div>}
    <div className="search-footer"><ArrowUp size={13}/><ArrowDown size={13}/>选择<CornerDownLeft size={13}/>打开</div>
  </Modal>
}

