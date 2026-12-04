import { Capacitor, CapacitorHttp } from '@capacitor/core'

const releaseBase = 'https://github.com/solnaut/china-history/releases/'
const routes = ['', 'https://gh-proxy.com/', 'https://cors.isteed.cc/']
const timeout = 8000
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

export function getNativePlatform() {
  if (typeof window === 'undefined') return null
  if ('__TAURI_INTERNALS__' in window) return 'desktop'
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' ? 'android' : null
}

function compareVersions(left: string, right: string) {
  const a = left.split('.').map(Number)
  const b = right.split('.').map(Number)
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

async function readManifest(url: string): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const response = await Promise.race([
      CapacitorHttp.get({ url, connectTimeout: timeout, readTimeout: timeout, headers: { Accept: 'application/json' } }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('更新检查超时')), timeout) }),
    ])
    if (response.status !== 200) throw new Error('更新线路暂不可用')
    return typeof response.data === 'string' ? JSON.parse(response.data) : response.data
  } finally {
    clearTimeout(timer)
  }
}

export async function findAndroidUpdate(current: string, currentCode: number, request = readManifest) {
  for (const route of routes) {
    try {
      const result = await request(route + releaseBase + 'latest/download/android-latest.json')
      if (!result || typeof result !== 'object') continue
      const { version, versionCode, notes, sha256, pubDate, url, mirrorUrls, releasePageUrl } = result as Record<string, unknown>
      if (typeof version !== 'string' || !versionPattern.test(version) ||
          typeof versionCode !== 'number' || !Number.isSafeInteger(versionCode) || versionCode < 1 ||
          typeof notes !== 'string' || typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(sha256) ||
          typeof pubDate !== 'string' || !Number.isFinite(Date.parse(pubDate))) continue

      // Mirrors may supply the manifest, but all download targets must name this project's release.
      const apkUrl = `${releaseBase}download/v${version}/china-history_${version}_android.apk`
      const releasePage = `${releaseBase}tag/v${version}`
      const links = routes.map(prefix => prefix + apkUrl)
      if (url !== apkUrl || releasePageUrl !== releasePage || !Array.isArray(mirrorUrls) ||
          mirrorUrls.length !== 2 || mirrorUrls[0] !== links[1] || mirrorUrls[1] !== links[2]) continue

      if (compareVersions(version, current) <= 0 || versionCode <= currentCode) return null
      const preferred = route + apkUrl
      return { version, notes, releasePage, links: [preferred, ...links.filter(link => link !== preferred)] }
    } catch {
      // A slow, unreachable or invalid source should not prevent using the next one.
    }
  }
  throw new Error('暂时无法连接更新服务')
}
