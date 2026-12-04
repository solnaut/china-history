import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const root = fileURLToPath(new URL('../', import.meta.url))
const launcher = join(root, 'launcher')
const output = join(root, 'release')
const destination = join(output, '山河纪')
const icon = join(launcher, 'shanheji.ico')
const windows = process.env.SystemRoot || 'C:\\Windows'

function run(file, args, timeout) {
  const result = spawnSync(file, args, { cwd: root, stdio: 'inherit', windowsHide: true, timeout })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${file} 退出码为 ${result.status}`)
}

const strokes = [
  [[14, 24], [14, 44], [29, 44], [29, 24]],
  [[21.5, 18], [21.5, 44]],
  [[33, 20], [36, 23]],
  [[33, 29], [36, 32]],
  [[33, 44], [37, 37]],
  [[40, 20], [50, 20], [50, 46], [45, 46]],
  [[40, 28], [46, 28], [46, 37], [40, 37], [40, 28]],
]

function nearSegment(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax
  const dy = by - ay
  const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
  return (x - ax - along * dx) ** 2 + (y - ay - along * dy) ** 2 < 1.65 ** 2
}

function sealPixels(size) {
  const pixels = Buffer.alloc(size * size * 4)
  const segments = strokes.flatMap(points => points.slice(1).map((end, i) => [points[i], end]))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let filled = 0
      let white = 0
      for (let sy = 0; sy < 3; sy++) {
        for (let sx = 0; sx < 3; sx++) {
          const u = (x + (sx + 0.5) / 3) * 64 / size
          const v = (y + (sy + 0.5) / 3) * 64 / size
          const edge = Math.min(u, v, 64 - u, 64 - v)
          if (edge < 2 || Math.min(u, 64 - u) + Math.min(v, 64 - v) < 7) continue
          filled++
          if ((edge >= 5 && edge < 6.8) || (edge >= 9 && edge < 10.6) ||
            segments.some(([start, end]) => nearSegment(u, v, start, end))) white++
        }
      }
      if (filled === 0) continue
      const offset = (y * size + x) * 4
      const mix = white / filled
      pixels[offset] = Math.round(158 + (255 - 158) * mix)
      pixels[offset + 1] = Math.round(58 + (249 - 58) * mix)
      pixels[offset + 2] = Math.round(47 + (238 - 47) * mix)
      pixels[offset + 3] = Math.round(255 * filled / 9)
    }
  }
  return pixels
}

function dib(size, pixels) {
  const stride = Math.ceil(size / 32) * 4
  const image = Buffer.alloc(40 + pixels.length + stride * size)
  image.writeUInt32LE(40, 0)
  image.writeUInt32LE(size, 4)
  image.writeUInt32LE(size * 2, 8)
  image.writeUInt16LE(1, 12)
  image.writeUInt16LE(32, 14)
  for (let y = 0; y < size; y++) {
    const row = size - 1 - y
    for (let x = 0; x < size; x++) {
      const source = (y * size + x) * 4
      const target = 40 + (row * size + x) * 4
      image[target] = pixels[source + 2]
      image[target + 1] = pixels[source + 1]
      image[target + 2] = pixels[source]
      image[target + 3] = pixels[source + 3]
      if (pixels[source + 3] === 0) image[40 + pixels.length + row * stride + (x >> 3)] |= 0x80 >> (x % 8)
    }
  }
  return image
}

function pngChunk(type, data) {
  const content = Buffer.concat([Buffer.from(type, 'ascii'), data])
  let crc = 0xffffffff
  for (const byte of content) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  const chunk = Buffer.alloc(12 + data.length)
  chunk.writeUInt32BE(data.length)
  content.copy(chunk, 4)
  chunk.writeUInt32BE((~crc) >>> 0, 8 + data.length)
  return chunk
}

function png(size, pixels) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 6
  const rows = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) pixels.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function makeIcon() {
  const sizes = [16, 32, 48, 256]
  const header = Buffer.alloc(6 + sizes.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  const images = sizes.map((size, i) => {
    const pixels = sealPixels(size)
    const bytes = size === 256 ? png(size, pixels) : dib(size, pixels)
    const entry = 6 + i * 16
    header[entry] = header[entry + 1] = size % 256
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(bytes.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += bytes.length
    return bytes
  })
  return Buffer.concat([header, ...images])
}

function requireDirectory(path) {
  if (!lstatSync(path).isDirectory()) throw new Error(`目录无效或指向其他位置：${path}`)
}

function requireFile(path) {
  const info = lstatSync(path)
  if (!info.isFile() || info.size === 0) throw new Error(`产物无效：${path}`)
}

function publish(staged) {
  const backup = join(dirname(staged), 'previous')
  const hasPrevious = existsSync(destination)
  if (hasPrevious) {
    requireDirectory(destination)
    renameSync(destination, backup)
  }
  try {
    renameSync(staged, destination)
  } catch (error) {
    if (hasPrevious) renameSync(backup, destination)
    throw error
  }
  if (hasPrevious) rmSync(backup, { recursive: true })
}

if (process.platform !== 'win32') throw new Error('请在 Windows 上打包便携版。')
const compiler = ['Framework64', 'Framework']
  .map(folder => join(windows, 'Microsoft.NET', folder, 'v4.0.30319', 'csc.exe'))
  .find(existsSync)
if (!compiler) throw new Error('找不到 Windows 的 .NET Framework 4.x C# 编译器。')

const dist = join(root, 'dist')
if (existsSync(dist)) requireDirectory(dist)
const npm = process.env.npm_execpath
if (npm) run(process.execPath, [npm, 'run', 'build'], 120_000)
else run(process.env.ComSpec || join(windows, 'System32', 'cmd.exe'), ['/d', '/c', 'npm', 'run', 'build'], 120_000)
requireFile(join(dist, 'index.html'))
requireDirectory(launcher)
writeFileSync(icon, makeIcon())

if (!existsSync(output)) mkdirSync(output)
requireDirectory(output)
const staging = mkdtempSync(join(output, '.package-'))
try {
  const bundle = join(staging, '山河纪')
  mkdirSync(bundle)
  const exe = join(bundle, '山河纪.exe')
  run(compiler, [
    '/nologo', '/target:winexe', '/optimize+', '/utf8output', '/codepage:65001',
    `/win32icon:${icon}`, '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll',
    `/out:${exe}`, join(launcher, 'Launcher.cs'),
  ], 30_000)
  cpSync(dist, join(bundle, 'app'), {
    recursive: true,
    filter(source) {
      const stat = lstatSync(source)
      if (!stat.isFile() && !stat.isDirectory()) throw new Error(`构建目录中有不支持的项目：${source}`)
      return true
    },
  })
  const notes = [
    '山河纪 · 中国通史交互长卷',
    '',
    '双击「山河纪.exe」，页面会在默认浏览器中打开。',
    '在系统托盘中可以再次打开页面、复制访问地址或退出程序。',
    '请保留 app 文件夹。复制到另一台电脑时，请复制整个文件夹。',
    '长卷正文可离线使用。可选史官接口请按需启用。',
    '印谱、主题、时空罗盘与史官设置保存在当前浏览器的本机访问地址下。',
    '',
  ].join('\r\n')
  writeFileSync(join(bundle, '使用说明.txt'), '\uFEFF' + notes, 'utf8')
  requireFile(exe)
  requireFile(join(bundle, 'app', 'index.html'))
  publish(bundle)
  requireFile(join(destination, '山河纪.exe'))
  requireFile(join(destination, 'app', 'index.html'))
  console.log(`便携版已生成 ${relative(root, destination)}`)
} finally {
  // Keep the recovery copy if Windows prevents a failed replacement from being rolled back.
  if (!existsSync(join(staging, 'previous'))) rmSync(staging, { recursive: true })
}
