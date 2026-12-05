import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { createConnection } from 'node:net'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const windows = process.env.SystemRoot || 'C:\\Windows'
const cmd = process.env.ComSpec || join(windows, 'System32', 'cmd.exe')
const ps = join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
const taskkill = join(windows, 'System32', 'taskkill.exe')
const exe = join(root, 'release', '山河纪', '山河纪.exe')
const batch = join(root, '一键启动-山河纪.bat')
const fallback = join(root, 'launcher', 'launcher.ps1')
const healthPath = '/__shanheji_health'
const health = 'shanheji-ok'
const policy = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https: http:; object-src 'none'; base-uri 'self'"

const children = new Set()
const batchChildren = new Set()

function start(file, args, options = {}) {
  const child = spawn(file, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, ...options })
  const state = { child, output: '', exited: false }
  for (const pipe of [child.stdout, child.stderr]) pipe?.on('data', bytes => { state.output += bytes.toString('utf8') })
  state.done = new Promise(resolve => {
    child.once('error', error => {
      state.exited = true
      state.output += error.message
      resolve(-1)
    })
    child.once('exit', code => {
      state.exited = true
      resolve(code)
    })
  })
  children.add(state)
  return state
}

async function waitForExit(state, timeout = 8_000) {
  const timer = new AbortController()
  try {
    return await Promise.race([
      state.done,
      delay(timeout, null, { signal: timer.signal }).then(() => {
        throw new Error(`进程 ${state.child.pid} 未在规定时间退出。`)
      }),
    ])
  } finally {
    timer.abort()
  }
}

function killTree(pid) {
  const result = spawnSync(taskkill, ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 5_000, encoding: 'utf8' })
  if (result.error) throw result.error
  if (result.status !== 0) {
    try { process.kill(pid, 0) }
    catch (error) { if (error.code === 'ESRCH') return }
    throw new Error(`无法终止测试进程 ${pid}：${result.stdout || result.stderr}`)
  }
}

async function stop(state) {
  if (!state.exited && state.child.pid) killTree(state.child.pid)
  await waitForExit(state, 5_000)
  children.delete(state)
}

function batchPids(parent, executable) {
  const query = `Get-CimInstance Win32_Process -Filter 'ParentProcessId = ${parent}' | Select-Object ProcessId,ExecutablePath | ConvertTo-Json -Compress`
  const script = `[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); ${query}`
  const result = spawnSync(ps, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
    windowsHide: true, timeout: 8_000, encoding: 'utf8',
  })
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stderr)
  const records = result.stdout.trim() ? [JSON.parse(result.stdout.trim())].flat() : []
  return records.filter(record => record.ExecutablePath?.toLowerCase() === executable.toLowerCase())
    .map(record => record.ProcessId)
}

function http(port, path, method = 'GET', headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: '127.0.0.1', port, path, method, headers, agent: false, signal: AbortSignal.timeout(2_500),
    }, res => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', chunk => { body += chunk })
      res.on('error', reject)
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }))
    })
    req.on('error', reject)
    req.end()
  })
}

function listening(port) {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: '127.0.0.1', port, signal: AbortSignal.timeout(1_500) })
    socket.once('connect', () => { socket.destroy(); resolve(true) })
    socket.once('error', error => error.code === 'ECONNREFUSED' ? resolve(false) : reject(error))
  })
}

async function waitUntilClosed(port, timeout = 2_500) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (!(await listening(port))) return false
    await delay(80)
  }
  return listening(port)
}

async function waitForHealth(port, state) {
  const deadline = Date.now() + 12_000
  let last
  while (Date.now() < deadline) {
    if (state?.exited) throw new Error(`启动进程已退出：${state.output || state.child.exitCode}`)
    try { last = await http(port, healthPath) }
    catch (error) { last = error.message }
    if (last?.status === 200 && last.body === health) return
    await delay(100)
  }
  throw new Error(`端口 ${port} 的健康检查超时：${JSON.stringify(last)}`)
}

async function checkPage(port) {
  const ping = await http(port, healthPath)
  assert.equal(ping.status, 200)
  assert.equal(ping.body, health)
  assert.match(ping.headers['content-type'], /^text\/plain\b/)
  const page = await http(port, '/')
  assert.equal(page.status, 200)
  assert.match(page.headers['content-type'], /^text\/html\b/)
  assert.match(page.body, /<title>[^<]*山河纪[^<]*<\/title>/)
  assert.equal(page.headers['content-security-policy'], policy)
  assert.equal(page.headers['x-content-type-options'], 'nosniff')
  return page
}

async function checkStaticFiles(port) {
  const page = await checkPage(port)
  for (const [extension, mime] of [['js', 'text/javascript'], ['css', 'text/css']]) {
    const assets = [...page.body.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => new URL(match[1], `http://127.0.0.1:${port}/`))
      .filter(url => url.pathname.endsWith('.' + extension))
    assert.ok(assets.length > 0, `首页缺少 ${extension} 资源`)
    for (const url of assets) {
      assert.equal(url.origin, `http://127.0.0.1:${port}`)
      const asset = await http(port, url.pathname)
      assert.equal(asset.status, 200, url.pathname)
      assert.equal(asset.headers['content-type'].split(';')[0], mime)
      assert.ok(asset.body.length > 0)
    }
  }
  const head = await http(port, '/', 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(head.body, '')
  assert.equal(head.headers['content-length'], page.headers['content-length'])
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/assets/%2e%2e%5cpackage.json', '/CON.txt', '/LPT%C2%B9.txt', '/index.html%3A%3A%24DATA']) {
    assert.equal((await http(port, path)).status, 403, path)
  }
  for (const method of ['POST', 'PUT']) {
    const response = await http(port, '/', method)
    assert.equal(response.status, 405)
    assert.equal(response.headers.allow, 'GET, HEAD')
  }
  assert.equal((await http(port, '/', 'GET', { Host: 'unexpected.invalid' })).status, 403)
  assert.equal((await http(port, '/missing.js')).status, 404)
  const nested = await http(port, '/chronicle/timeline')
  assert.equal(nested.status, 200)
  assert.match(nested.body, /<base href="\/"/)
  assert.match(nested.body, /<title>[^<]*山河纪/)
}

async function checkBatch(port, batchPath, executable) {
  const command = `"chcp 936 >nul && "${batchPath}" --no-browser --port=${port}"`
  const shell = start(cmd, ['/d', '/s', '/c', command], { windowsVerbatimArguments: true })
  try {
    assert.equal(await waitForExit(shell), 0, shell.output)
    for (const pid of batchPids(shell.child.pid, executable)) batchChildren.add(pid)
    assert.equal(batchChildren.size, 1, `批处理未启动 ${executable}`)
    await waitForHealth(port)
    await checkPage(port)
  } finally {
    // A detached process still records the CMD PID after CMD exits.
    if (!shell.exited) await stop(shell)
    if (shell.child.pid) {
      for (const pid of batchPids(shell.child.pid, executable)) batchChildren.add(pid)
    }
    for (const pid of batchChildren) {
      killTree(pid)
      batchChildren.delete(pid)
    }
    await stop(shell)
  }
}

async function checkRememberedPort(fixture) {
  const app = join(fixture, 'app')
  const outside = join(fixture, 'outside')
  mkdirSync(app)
  mkdirSync(outside)
  writeFileSync(join(app, 'index.html'), '<!doctype html><html><head><title>山河纪</title></head><body></body></html>')
  writeFileSync(join(outside, 'fixture.txt'), 'outside')
  symlinkSync(outside, join(app, 'linked'), 'junction')
  const fixtureExe = join(fixture, '山河纪.exe')
  copyFileSync(exe, fixtureExe)
  const state = join(fixture, 'state')
  const record = join(state, 'ShanheJi', 'port.txt')
  const env = { ...process.env, LOCALAPPDATA: state }
  const original = start(fixtureExe, ['--no-browser'], { env })
  const deadline = Date.now() + 8_000
  let port
  while (Date.now() < deadline && !original.exited && !port) {
    try { port = Number(readFileSync(record, 'ascii')) }
    catch (error) { if (error.code !== 'ENOENT') throw error }
    if (!port) await delay(100)
  }
  assert.ok(port >= 18640 && port <= 18655, original.output || '未写入独立端口记录')
  await waitForHealth(port, original)
  assert.equal((await http(port, '/linked/fixture.txt')).status, 403)

  const duplicate = start(fixtureExe, ['--no-browser'], { env })
  assert.equal(await waitForExit(duplicate), 0, duplicate.output)
  await stop(duplicate)
  await checkPage(port)
  await stop(original)
  assert.equal(await listening(port), false)

  const restarted = start(ps, ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', fallback, '-NoBrowser'], { env })
  await waitForHealth(port, restarted)
  assert.equal(Number(readFileSync(record, 'ascii')), port)
  await checkPage(port)
  await stop(restarted)
  assert.equal(await listening(port), false)
}

if (process.platform !== 'win32') throw new Error('请在 Windows 上验收便携版。')
for (const port of [18658, 18659, 18660]) assert.equal(await listening(port), false, `测试端口 ${port} 已被占用。`)
const fixture = mkdtempSync(join(root, '.portable-test-'))
try {
  const native = start(exe, ['--no-browser', '--port=18658'])
  await waitForHealth(18658, native)
  await checkStaticFiles(18658)
  await stop(native)
  console.log('EXE 健康检查、首页、静态资源、SPA 回退与安全边界通过。')

  await checkBatch(18659, batch, exe)
  console.log('CMD 在代码页 936 下通过批处理启动中文路径 EXE。')

  const script = start(ps, ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', fallback, '-NoBrowser', '-Port', '18660'])
  await waitForHealth(18660, script)
  await checkStaticFiles(18660)
  await stop(script)
  console.log('PowerShell 回退通过同一套 HTTP 验收。')

  await checkRememberedPort(fixture)
  console.log('单实例复用、重解析点拦截、跨启动方式的端口持久化通过。')

  const fallbackDir = join(fixture, 'launcher')
  mkdirSync(fallbackDir)
  copyFileSync(fallback, join(fallbackDir, 'launcher.ps1'))
  copyFileSync(join(root, 'launcher', 'Launcher.cs'), join(fallbackDir, 'Launcher.cs'))
  copyFileSync(join(fixture, 'app', 'index.html'), join(fallbackDir, 'index.html'))
  const fallbackBatch = join(fixture, '一键启动-山河纪.bat')
  copyFileSync(batch, fallbackBatch)
  await checkBatch(18660, fallbackBatch, ps)
  console.log('项目缺少便携 EXE 时，批处理自动切换到 PowerShell。')
} finally {
  const cleanup = await Promise.allSettled([...children].map(stop))
  const errors = cleanup.filter(result => result.status === 'rejected').map(result => result.reason)
  for (const pid of batchChildren) {
    try { killTree(pid) }
    catch (error) { errors.push(error) }
  }
  rmSync(fixture, { recursive: true, force: true })
  for (const port of [18658, 18659, 18660]) {
    try { assert.equal(await waitUntilClosed(port), false, `测试端口 ${port} 仍有进程监听。`) }
    catch (error) { errors.push(error) }
  }
  if (errors.length) throw new AggregateError(errors, '测试进程清理未通过。')
}
console.log('所有测试进程已退出。')
