import { useEffect, useRef, useState, type FormEvent } from 'react'
import { figures } from '../../data/figures'
import type { EraId } from '../../types/history'
import { readStored, storeValue } from '../../utils/display'
import { historianAnswer, historianPrompts, type HistorianAnswer } from '../../utils/historian'
import { playSound } from '../../utils/soundEngine'
import { Modal } from '../common/Modal'
import { getNativePlatform } from '../../utils/appUpdater'

const key = 'historian-endpoint'
const blank = { base: '', apiKey: '', model: '' }
type Settings = typeof blank
type Turn = { question: string; speaker: string; local: HistorianAnswer; online?: string; error?: string }
function readSettings(): Settings {
  try {
    const parsed = JSON.parse(readStored(key) ?? '{}')
    if (typeof parsed.base === 'string' && typeof parsed.apiKey === 'string' && typeof parsed.model === 'string') return parsed
  } catch { /* Invalid saved settings are ignored. */ }
  return blank
}
function endpoint(base: string) {
  const url = new URL(base)
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.hash || url.search) {
    throw new Error('请输入不含凭证或参数的 HTTP(S) 接口地址。')
  }
  const path = url.pathname.replace(/\/+$/, '')
  url.pathname = path.endsWith('/chat/completions') ? path : path + '/chat/completions'
  return url.toString()
}

export function HistorianChatDrawer({ speakerId, eraId, close, onEvent }: {
  speakerId: string; eraId: EraId; close: () => void; onEvent: (id: string) => void
}) {
  const [speaker, setSpeaker] = useState(speakerId)
  const [settings, setSettings] = useState(readSettings)
  const [draft, setDraft] = useState(settings)
  const [online, setOnline] = useState(false)
  const [status, setStatus] = useState('')
  const [question, setQuestion] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [pending, setPending] = useState(false)
  const abort = useRef<AbortController>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => { if (turns.length || pending) end.current?.scrollIntoView({ block: 'nearest' }) }, [turns, pending])
  const speakerName = (speaker && figures.find(person => person.id === speaker)?.name) || '山河史官'
  const prompts = historianPrompts(speaker, eraId)
  function save(event: FormEvent) {
    event.preventDefault()
    const next = { base: draft.base.trim(), apiKey: draft.apiKey.trim(), model: draft.model.trim() }
    try {
      endpoint(next.base)
      if (!next.apiKey || !next.model) {
        setStatus('请填写密钥和模型。')
        return
      }
      setSettings(next)
      storeValue(key, JSON.stringify(next))
      setOnline(true)
      setStatus('接口已保存在本机，问答将在提交时发往该接口。')
    } catch {
      setStatus('请输入有效的 HTTP(S) Base URL，例如 https://host.example/v1。')
    }
  }
  function clear() {
    try { localStorage.removeItem('shanheji:' + key) } catch { /* Storage may be unavailable. */ }
    setSettings(blank)
    setDraft(blank)
    setOnline(false)
    setStatus('接口配置已清除。')
  }
  async function ask(value: string) {
    const text = value.trim().slice(0, 500)
    if (!text || abort.current) return
    setQuestion('')
    playSound('page')
    const history = turns.filter(item => item.speaker === speakerName)
    const local = historianAnswer(text, speaker, eraId, history.at(-1)?.question)
    const turn = { question: text, speaker: speakerName, local }
    if (!online) { setTurns(items => [...items, turn]); return }
    const controller = new AbortController()
    abort.current = controller
    setPending(true)
    setTurns(items => [...items, turn])
    const timeout = window.setTimeout(() => controller.abort(), 22000)
    try {
      const context = local.passages.map(item => item.title + '：' + item.text).join('\n') +
        '\n原典：' + local.quote.source + '「' + local.quote.text + '」'
      const messages = [
        { role: 'system', content: '你是《山河纪》的史料导览，此次采用' + speakerName + '的时代视角。用中文简要回答，区分史实、推断和角色演绎，切勿编造引文。供参考的本地史料：\n' + context },
        ...history.filter(item => item.online).slice(-6).flatMap(item =>
          [{ role:'user', content:item.question }, { role:'assistant', content:item.online }]),
        { role:'user', content:text },
      ]
      const platform = getNativePlatform()
      const request = platform === 'desktop' ? (await import('@tauri-apps/plugin-http')).fetch : fetch
      const response = await request(endpoint(settings.base), {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + settings.apiKey },
        body: JSON.stringify({ model: settings.model, messages, stream:false }),
      })
      if (!response.ok) throw new Error('请求失败（HTTP ' + response.status + '）')
      const payload = await response.json()
      const answer: unknown = payload?.choices?.[0]?.message?.content
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('接口没有返回可读回复')
      setTurns(items => items.map(item => item === turn ? { ...turn, online: answer } : item))
    } catch (error) {
      const reason = controller.signal.aborted ? '接口等待超时' : typeof error === 'string' || error instanceof TypeError ? '连接失败，请检查网络和接口地址' :
        error instanceof Error && /^请求失败/.test(error.message) ? error.message : '接口回复无法读取'
      setTurns(items => items.map(item => item === turn ? { ...turn, error: reason + '，已呈现离线考据。' } : item))
      setOnline(false)
    } finally {
      window.clearTimeout(timeout)
      abort.current = null
      setPending(false)
    }
  }
  return <Modal name="史官问对" close={close} className="historian-drawer">
    <div className="historian-controls">
      <label className="exhibit-field">问对对象<select value={speaker} disabled={pending} onChange={event => setSpeaker(event.target.value)}>
        <option value="">山河史官</option>{figures.map(person => <option value={person.id} key={person.id}>{person.name}</option>)}
      </select></label>
      <details className="historian-settings">
        <summary>接口配置 · {online ? '实时问对' : '本地问对'}</summary>
        <form onSubmit={save}>
          <label className="exhibit-field">Base URL<input required type="url" placeholder="https://host.example/v1" value={draft.base}
            onChange={event => setDraft({ ...draft, base: event.target.value })}/></label>
          <label className="exhibit-field">API Key<input required autoComplete="off" type="password" value={draft.apiKey}
            onChange={event => setDraft({ ...draft, apiKey: event.target.value })}/></label>
          <label className="exhibit-field">Model<input required value={draft.model} onChange={event => setDraft({ ...draft, model: event.target.value })}/></label>
          <p className="exhibit-note">配置保存在本机。启用实时问对后，问题、本地参考史料及近期对话将发往所填端点。</p>
          <div className="exhibit-controls"><button disabled={pending} type="submit">保存并启用实时问对</button>
            <button disabled={pending || !settings.apiKey} type="button" onClick={() => setOnline(!online)}>{online ? '切回离线' : '启用已保存接口'}</button>
            <button disabled={pending} type="button" onClick={clear}>清除接口配置</button></div>
          <p className="exhibit-note" role="status">{status}</p>
        </form>
      </details>
    </div>
    <div className="historian-log" role="log" aria-label="问对记录">
      {turns.length === 0 && <p className="exhibit-note">可问纪事原委、人物行迹、百姓生活，或请史官读一段原典。</p>}
      {turns.map((turn, index) => <article key={index} className="historian-turn">
        <p className="historian-question">{turn.question}</p>
        <h3>{turn.speaker}</h3>
        {turn.error && <p className="exhibit-note">{turn.error}</p>}
        {turn.online && <p className="online-answer">{turn.online}</p>}
        <p>{turn.local.context}</p>
        {turn.local.approximate && <p className="exhibit-note">按当前人物或朝代选取近邻条目。</p>}
        {turn.local.passages.map(item => <div className="historian-passage" key={item.title}><strong>{item.kind} · {item.title}</strong><p>{item.text}</p></div>)}
        <blockquote className="original"><p>{turn.local.quote.text}</p><cite>{turn.local.quote.source}</cite><small>{turn.local.quote.meaning}</small></blockquote>
        <div className="exhibit-controls">{turn.local.links.map(link => <button key={link.id} onClick={() => onEvent(link.id)}>{link.title} ↗</button>)}</div>
      </article>)}
      {pending && <p role="status">正在等待实时回复…</p>}<div ref={end}/>
    </div>
    <div className="historian-compose">
      <div className="exhibit-controls suggestions" aria-label="推荐提问">{prompts.map(prompt => 
        <button key={prompt} disabled={pending} onClick={() => void ask(prompt)}>{prompt}</button>)}</div>
      <form onSubmit={event => { event.preventDefault(); void ask(question) }}>
        <input aria-label="你的问题" placeholder="写下你想问的问题" value={question} maxLength={500} onChange={event => setQuestion(event.target.value)}/>
        <button disabled={pending || !question.trim()} type="submit">问对</button>
      </form>
    </div>
  </Modal>
}
