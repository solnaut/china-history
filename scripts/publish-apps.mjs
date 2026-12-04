import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { parseArgs } from 'node:util'
import { apps, buildAndroid, buildDesktop, filenames, metadata, readJson, root, run, verifyAndroidApk, verifyWindowsInstaller } from './build-apps.mjs'

const repo = 'solnaut/china-history'
const git = args => run('git', args, { capture: true })
const gh = (args, options) => run('gh', args, options)
const versionFiles = ['package.json', 'package-lock.json', 'src-tauri/tauri.conf.json', 'src-tauri/Cargo.toml',
  'src-tauri/Cargo.lock', 'android/app/build.gradle']
const routes = { 'latest.json': '', 'latest-ghproxy.json': 'https://gh-proxy.com/', 'latest-isteed.json': 'https://cors.isteed.cc/' }
const sha256 = file => createHash('sha256').update(readFileSync(file)).digest('hex')

function syncVersion(next) {
  const { version, versionCode } = metadata()
  if (next === version) return false
  const pattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
  if (!pattern.test(next)) throw new Error('版本号必须为 x.y.z')
  const [a, b, c] = next.split('.').map(BigInt)
  const [x, y, z] = version.split('.').map(BigInt)
  if (!(a > x || a === x && (b > y || b === y && c > z))) throw new Error('新版本必须高于当前版本')
  if (versionCode >= 2100000000) throw new Error('Android versionCode 超限')

  for (const file of versionFiles.slice(0, 3)) {
    const json = readJson(file)
    json.version = next
    if (file === 'package-lock.json') json.packages[''].version = next
    writeFileSync(join(root, file), `${JSON.stringify(json, null, 2)}\n`)
  }
  const replacements = [
    [/^version = "[^"]+"/m, `version = "${next}"`],
    [/(\[\[package\]\]\r?\nname = "china-history"\r?\n)version = "[^"]+"/, `$1version = "${next}"`],
  ]
  for (const [index, [expression, replacement]] of replacements.entries()) {
    const file = join(root, versionFiles[index + 3])
    const content = readFileSync(file, 'utf8')
    assert.match(content, expression)
    writeFileSync(file, content.replace(expression, replacement))
  }
  const gradle = join(root, versionFiles[5])
  writeFileSync(gradle, readFileSync(gradle, 'utf8')
    .replace(/(versionCode\s+)\d+/, (_, prefix) => `${prefix}${versionCode + 1}`)
    .replace(/(versionName\s+)"[^"]+"/, `$1"${next}"`))
  return true
}

function makeManifests(notes) {
  const { version, versionCode, pubkey } = metadata()
  const assets = filenames(version)
  const files = Object.fromEntries(Object.entries(assets).map(([key, name]) => [key, join(apps, name)]))
  const release = `https://github.com/${repo}/releases`
  const download = `${release}/download/v${version}/`
  const pubDate = new Date().toISOString()
  const nsis = verifyWindowsInstaller(files.nsis, pubkey, version)
  const msi = verifyWindowsInstaller(files.msi, pubkey, version)
  verifyAndroidApk(files.apk)

  for (const [file, prefix] of Object.entries(routes)) {
    const platforms = {
      'windows-x86_64': { signature: nsis, url: prefix + download + assets.nsis },
      'windows-x86_64-nsis': { signature: nsis, url: prefix + download + assets.nsis },
      'windows-x86_64-msi': { signature: msi, url: prefix + download + assets.msi },
    }
    const path = join(apps, file)
    writeFileSync(path, JSON.stringify({ version, notes, pub_date: pubDate, platforms }, null, 2) + '\n')
    const saved = readJson(path)
    for (const { signature, url } of Object.values(saved.platforms)) {
      const name = url.slice((prefix + download).length)
      assert.ok(url === prefix + download + name && [assets.nsis, assets.msi].includes(name))
      assert.equal(signature, readFileSync(join(apps, name + '.sig'), 'utf8').trim())
    }
  }

  const url = download + assets.apk
  const mirrorUrls = Object.values(routes).filter(Boolean).map(prefix => prefix + url)
  const androidPath = join(apps, 'android-latest.json')
  const android = { version, versionCode, pubDate, notes, sha256: sha256(files.apk), url, mirrorUrls, releasePageUrl: `${release}/tag/v${version}` }
  writeFileSync(androidPath, JSON.stringify(android, null, 2) + '\n')
  assert.deepEqual(readJson(androidPath), android)
  return {
    installers: [files.nsis, files.nsis + '.sig', files.msi, files.msi + '.sig', files.apk],
    manifests: [...Object.keys(routes).map(name => join(apps, name)), androidPath],
  }
}

function verifyRemoteAssets(entries, tag) {
  const assets = JSON.parse(gh(['api', `repos/${repo}/releases/tags/${tag}`, '--jq', '.assets'], { capture: true }))
  for (const file of entries) {
    const asset = assets.find(asset => asset.name === basename(file))
    assert.ok(asset, `GitHub 缺少 ${basename(file)}`)
    assert.equal(asset.size, statSync(file).size)
    assert.equal(asset.digest, `sha256:${sha256(file)}`)
    assert.equal(asset.browser_download_url, `https://github.com/${repo}/releases/download/${tag}/${basename(file)}`)
    console.log(`${asset.name}  ${asset.size} bytes  SHA-256 一致`)
  }
}

const { values } = parseArgs({ options: { version: { type: 'string' }, notes: { type: 'string' }, 'from-build': { type: 'boolean' } } })
const notes = values.notes?.trim() || '更新《山河纪》Windows 与 Android 版本。'
if (git(['status', '--porcelain']) || git(['branch', '--show-current']) !== 'main') throw new Error('发布需要干净的 main 工作区')
const origin = git(['remote', 'get-url', 'origin'])
if (!['https://github.com/solnaut/china-history.git', 'https://github.com/solnaut/china-history', 'git@github.com:solnaut/china-history.git'].includes(origin)) {
  throw new Error('origin 与发布仓库不一致')
}
if (values['from-build'] && values.version && values.version !== metadata().version) throw new Error('重用产物时不可更改版本')
const previous = values.version !== undefined && values.version !== metadata().version
  ? versionFiles.map(file => readFileSync(join(root, file))) : null
let changed, artifacts
try {
  changed = values.version !== undefined && syncVersion(values.version)
  if (!values['from-build']) {
    buildDesktop()
    buildAndroid()
  }
  artifacts = makeManifests(notes)
} catch (error) {
  previous?.forEach((content, index) => writeFileSync(join(root, versionFiles[index]), content))
  throw error
}
const { version } = metadata()
const tag = `v${version}`
const { installers, manifests } = artifacts

if (changed) {
  git(['add', '--', ...versionFiles])
  git(['commit', '-m', `chore: release ${tag}`, '--', ...versionFiles])
}
if (git(['status', '--porcelain'])) throw new Error('发布产物构建后工作区有改动，请核对后提交')
if (changed) run('git', ['push', 'origin', 'main'])
const commit = git(['rev-parse', 'HEAD'])
assert.equal(git(['ls-remote', 'origin', 'refs/heads/main']).split(/\s+/)[0], commit, '请先推送当前 main')

const releases = JSON.parse(gh(['release', 'list', '--repo', repo, '--limit', '100', '--json', 'tagName,isDraft'], { capture: true }))
const existing = releases.find(release => release.tagName === tag)
const remoteTag = git(['ls-remote', 'origin', `refs/tags/${tag}`, `refs/tags/${tag}^{}`]).split('\n').at(-1)?.split(/\s+/)[0]
if (remoteTag && remoteTag !== commit) throw new Error(`${tag} 已经指向其他提交`)
if (existing && !existing.isDraft && !remoteTag) throw new Error(`${tag} 发布记录缺少对应的 Git 标签`)

const temporary = mkdtempSync(join(tmpdir(), 'shanheji-release-'))
try {
  const notesFile = join(temporary, 'notes.md')
  writeFileSync(notesFile, `${notes}\n`)
  if (existing) {
    for (const files of [installers, manifests]) gh(['release', 'upload', tag, ...files, '--clobber', '--repo', repo])
  } else {
    gh(['release', 'create', tag, ...installers, ...manifests, '--repo', repo, '--target', commit,
      '--draft', '--title', `山河纪 ${tag}`, '--notes-file', notesFile])
  }
  gh(['release', 'edit', tag, '--repo', repo, '--target', commit, '--draft=false', '--latest', '--notes-file', notesFile])
  verifyRemoteAssets([...installers, ...manifests], tag)
  console.log(`https://github.com/${repo}/releases/tag/${tag}`)
} finally {
  rmSync(join(temporary, 'notes.md'), { force: true })
  rmdirSync(temporary)
}
