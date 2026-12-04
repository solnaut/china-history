import { describe, expect, it } from 'vitest'
import { findAndroidUpdate, getNativePlatform } from './appUpdater'

const releasePageUrl = 'https://github.com/solnaut/china-history/releases/tag/v0.1.10'
const url = 'https://github.com/solnaut/china-history/releases/download/v0.1.10/china-history_0.1.10_android.apk'
const mirrorUrls = ['https://gh-proxy.com/' + url, 'https://cors.isteed.cc/' + url]
const manifest = { version: '0.1.10', versionCode: 10, notes: '新版', pubDate: '2026-12-04T00:00:00Z', sha256: 'f'.repeat(64), url, mirrorUrls, releasePageUrl }

describe('native updates', () => {
  it('does not enable the updater in a web browser', () => {
    expect(getNativePlatform()).toBeNull()
  })

  it('skips an invalid response and prioritizes the APK on the responding mirror', async () => {
    const attempts: string[] = []
    const update = await findAndroidUpdate('0.1.9', 9, async endpoint => {
      attempts.push(endpoint)
      return endpoint.startsWith('https://github.com/') ? { ...manifest, url: 'https://example.org/a.apk' } : manifest
    })
    expect(attempts).toHaveLength(2)
    expect(update?.links).toEqual([mirrorUrls[0], url, mirrorUrls[1]])
  })

  it('requires both a newer release version and a higher Android version code', async () => {
    await expect(findAndroidUpdate('0.1.10', 9, async () => manifest)).resolves.toBeNull()
    await expect(findAndroidUpdate('0.1.9', 10, async () => manifest)).resolves.toBeNull()
  })

  it('reports connection failure if every manifest fails', async () => {
    await expect(findAndroidUpdate('0.1.9', 9, async () => '<html>')).rejects.toThrow()
  })
})
