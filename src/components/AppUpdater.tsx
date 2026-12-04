import { useCallback, useEffect, useRef, useState } from 'react'
import type { Update } from '@tauri-apps/plugin-updater'
import { findAndroidUpdate, getNativePlatform } from '../utils/appUpdater'
import { Modal } from './common/Modal'

type AndroidUpdate = NonNullable<Awaited<ReturnType<typeof findAndroidUpdate>>>
type AvailableUpdate = { desktop: Update; version: string; notes?: string } | AndroidUpdate
const currentVersion = __APP_VERSION__

export function AppUpdater({ dialogOpen }: { dialogOpen: boolean }) {
  const platform = getNativePlatform()
  const [update, setUpdate] = useState<AvailableUpdate | null>(null)
  const [checking, setChecking] = useState(false)
  const [status, setStatus] = useState('')
  const [installing, setInstalling] = useState(false)
  const [download, setDownload] = useState<{ received: number; total?: number } | null>(null)
  const [updateStatus, setUpdateStatus] = useState('')
  const requestInFlight = useRef(false)

  const checkForUpdate = useCallback(async (manual: boolean) => {
    if (!platform || requestInFlight.current) return
    requestInFlight.current = true
    setChecking(true)
    if (manual) setStatus('正在检查更新…')
    try {
      let next: AvailableUpdate | null
      if (platform === 'desktop') {
        const { check } = await import('@tauri-apps/plugin-updater')
        const desktop = await check({ timeout: 8000 })
        next = desktop && { desktop, version: desktop.version, notes: desktop.body }
      } else {
        next = await findAndroidUpdate(currentVersion, __ANDROID_VERSION_CODE__)
      }
      setUpdate(next)
      if (manual) setStatus(next ? `已找到新版 v${next.version}。` : '当前已是最新版本。')
    } catch {
      if (manual) setStatus('暂时连不上更新服务，可开启代理后重试，或稍后再试。')
    } finally {
      requestInFlight.current = false
      setChecking(false)
    }
  }, [platform])

  useEffect(() => {
    if (!platform) return
    const timer = window.setTimeout(() => void checkForUpdate(false), 3000)
    return () => window.clearTimeout(timer)
  }, [checkForUpdate, platform])

  if (!platform) return null

  function dismiss() {
    if (installing) return
    if (update && 'desktop' in update) void update.desktop.close().catch(() => undefined)
    setUpdate(null)
    setStatus('')
    setUpdateStatus('')
    setDownload(null)
  }

  async function install(desktop: Update) {
    if (installing) return
    setInstalling(true)
    setDownload({ received: 0 })
    setUpdateStatus('正在下载并校验安装包…')
    try {
      const { relaunch } = await import('@tauri-apps/plugin-process')
      await desktop.downloadAndInstall(event => {
        if (event.event === 'Started') setDownload({ received: 0, total: event.data.contentLength })
        if (event.event === 'Progress') {
          const bytes = event.data.chunkLength
          setDownload(progress => ({ total: progress?.total, received: (progress?.received ?? 0) + bytes }))
        }
        if (event.event === 'Finished') setUpdateStatus('下载完成，正在启动安装程序…')
      })
      await relaunch()
    } catch {
      setInstalling(false)
      setDownload(null)
      setUpdateStatus('更新未完成，可检查网络后重试。')
    }
  }

  async function openAndroidLink(url: string, downloadApk = false) {
    try {
      const { Browser } = await import('@capacitor/browser')
      await Browser.open({ url })
      if (downloadApk) setUpdateStatus('已打开下载地址。下载后请打开 APK 并按系统提示确认更新。')
    } catch {
      setUpdateStatus('暂时无法打开该地址，请试试备用线路。')
    }
  }

  return <>
    <span className="app-update-entry">
      <span>v{currentVersion}</span>
      <button type="button" disabled={checking || !!update} onClick={() => void checkForUpdate(true)}>检查更新</button>
      {status && <span role="status">{status}</span>}
    </span>
    {update && !dialogOpen && <Modal name="山河纪有新版" close={dismiss} className="app-update-dialog">
      <div className="app-update-body">
        <p className="app-update-version">v{currentVersion} → <strong>v{update.version}</strong></p>
        {update.notes && <p className="app-update-notes">{update.notes}</p>}
        {download && <progress aria-label="更新下载进度" max={download.total || 1}
          value={download.total ? Math.min(download.received, download.total) : undefined}/>}
        {updateStatus && <p className="exhibit-note" role="status">{updateStatus}</p>}
        <div className="exhibit-controls">
          {'desktop' in update
            ? <button className="app-update-primary" disabled={installing} onClick={() => void install(update.desktop)}>立即更新并重启</button>
            : <button className="app-update-primary" onClick={() => void openAndroidLink(update.links[0], true)}>一键下载新版 APK</button>}
          <button disabled={installing} onClick={dismiss}>稍后</button>
        </div>
        {'links' in update && <div className="exhibit-controls app-update-alternates" aria-label="备用下载地址">
          {update.links.slice(1).map((link, index) => <button key={link} onClick={() => void openAndroidLink(link, true)}>备用线路 {index + 1}</button>)}
          <button onClick={() => void openAndroidLink(update.releasePage)}>GitHub 发布页</button>
        </div>}
      </div>
    </Modal>}
  </>
}
