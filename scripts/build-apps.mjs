import { spawnSync } from 'node:child_process'
import { createHash, createPublicKey, verify } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const apps = join(root, 'release', 'apps')
const windows = process.platform === 'win32'
const tools = process.env.SHANHEJI_DEVTOOLS ?? (windows ? 'D:/software/DevTools' : '')
const androidDir = join(root, 'android')
const tauriDir = join(root, 'src-tauri')
const tauriTarget = 'x86_64-pc-windows-msvc'
const node = process.execPath
const tauriCli = join(root, 'node_modules', '@tauri-apps', 'cli', 'tauri.js')
const capCli = join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor')

export const readJson = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
export const metadata = () => {
  const { version } = readJson('package.json')
  const tauri = readJson('src-tauri/tauri.conf.json')
  const cargo = readFileSync(join(tauriDir, 'Cargo.toml'), 'utf8')
  const gradle = readFileSync(join(androidDir, 'app', 'build.gradle'), 'utf8')
  const versionCode = Number(gradle.match(/^\s*versionCode\s+(\d+)/m)?.[1])
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ||
      tauri.version !== version || cargo.match(/^version = "([^"]+)"/m)?.[1] !== version ||
      gradle.match(/^\s*versionName\s+"([^"]+)"/m)?.[1] !== version || !Number.isSafeInteger(versionCode) ||
      versionCode < 1 || versionCode > 2100000000) throw new Error('版本配置不一致或无效')
  return { version, versionCode, pubkey: tauri.plugins.updater.pubkey }
}

export function filenames(version) {
  const name = `china-history_${version}`
  return { nsis: `${name}_windows-x64-setup.exe`, msi: `${name}_windows-x64.msi`, apk: `${name}_android.apk` }
}

export function run(command, args, { cwd = root, env = process.env, capture = false, timeout = 1_800_000 } = {}) {
  const result = spawnSync(command, args, { cwd, env, timeout, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} 退出码 ${result.status}${capture ? `\n${result.stderr.trim()}` : ''}`)
  return result.stdout?.trim()
}

function signing() {
  const path = process.env.SHANHEJI_SIGNING_CONFIG ?? join(tools || homedir(), 'keystores', 'china-history', 'signing.local.json')
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
}

function buildEnv() {
  const env = { ...process.env, VITE_BASE_PATH: './', VITE_OUT_DIR: 'dist' }
  for (const [key, directory] of Object.entries({ JAVA_HOME: 'jdk-21', ANDROID_HOME: 'android-sdk',
    ANDROID_USER_HOME: 'android-user-home', GRADLE_USER_HOME: 'gradle-home', CARGO_HOME: 'cargo', RUSTUP_HOME: 'rustup' })) {
    if (!env[key] && tools && existsSync(join(tools, directory))) env[key] = join(tools, directory)
  }
  if (env.CARGO_HOME) {
    const pathKey = Object.keys(env).find(key => key.toUpperCase() === 'PATH') ?? 'PATH'
    env[pathKey] = `${join(env.CARGO_HOME, 'bin')}${windows ? ';' : ':'}${env[pathKey] ?? ''}`
  }
  delete env.CARGO_TARGET_DIR
  return env
}

export function verifyWindowsInstaller(path, publicKey, version) {
  const data = readFileSync(path)
  const encodedSignature = readFileSync(`${path}.sig`, 'utf8').trim()
  const [, signatureLine, trustedLine, globalLine] = Buffer.from(encodedSignature, 'base64').toString('utf8').trim().split(/\r?\n/)
  const [, publicLine] = Buffer.from(publicKey, 'base64').toString('utf8').trim().split(/\r?\n/)
  const packet = Buffer.from(signatureLine ?? '', 'base64')
  const key = Buffer.from(publicLine ?? '', 'base64')
  const comment = trustedLine?.match(/^trusted comment: (.+)$/)?.[1]
  if (packet.length !== 74 || key.length !== 42 || packet.toString('ascii', 0, 2) !== 'ED' ||
      !packet.subarray(2, 10).equals(key.subarray(2, 10)) || !comment?.split('\t').includes(`version:${version}`)) {
    throw new Error(`更新签名格式、密钥或签名版本不匹配：${path}`)
  }
  const publicKeyObject = createPublicKey({ format: 'jwk', key: { kty: 'OKP', crv: 'Ed25519', x: key.subarray(10).toString('base64url') } })
  const signature = packet.subarray(10)
  const digest = createHash('blake2b512').update(data).digest()
  if (!verify(null, digest, publicKeyObject, signature) ||
      !verify(null, Buffer.concat([signature, Buffer.from(comment)]), publicKeyObject, Buffer.from(globalLine ?? '', 'base64'))) {
    throw new Error(`更新签名校验失败：${path}`)
  }
  const magic = path.endsWith('.exe') ? '4d5a' : 'd0cf11e0a1b11ae1'
  if (!data.toString('hex', 0, magic.length / 2).startsWith(magic)) throw new Error(`安装包文件格式错误：${path}`)
  console.log(`已验证安装包和更新签名 ${path}`)
  return encodedSignature
}

export function buildDesktop() {
  if (!windows) throw new Error('生成 NSIS 和 WiX 安装包需要 Windows')
  const { version, pubkey } = metadata()
  const names = filenames(version)
  const local = signing().tauri ?? {}
  const env = buildEnv()
  const key = env.TAURI_SIGNING_PRIVATE_KEY ?? env.TAURI_SIGNING_PRIVATE_KEY_PATH ?? local.privateKey
  if (!key) throw new Error('缺少 Tauri 更新签名私钥')
  env.TAURI_SIGNING_PRIVATE_KEY = key
  env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD ??= local.password ?? ''
  env.CARGO_BUILD_JOBS ??= '4'

  const target = join(tauriDir, 'target')
  const cache = process.env.TAURI_TOOLS_CACHE ?? join(tools, 'tauri-cache')
  const localCache = join(target, '.tauri')
  mkdirSync(target, { recursive: true })
  if (existsSync(cache) && !existsSync(localCache)) symlinkSync(resolve(cache), localCache, 'junction')
  run(node, [tauriCli, 'build', '--ci', '--target', tauriTarget, '--', '--locked'], { env })

  mkdirSync(apps, { recursive: true })
  for (const [type, suffix] of [['nsis', '-setup.exe'], ['msi', '.msi']]) {
    const bundle = join(target, tauriTarget, 'release', 'bundle', type)
    const matched = readdirSync(bundle).filter(name => name.includes(`_${version}_x64`) && name.endsWith(suffix))
    if (matched.length !== 1) throw new Error(`未找到唯一的 ${type} ${version} 安装包`)
    const source = join(bundle, matched[0])
    verifyWindowsInstaller(source, pubkey, version)
    const destination = join(apps, names[type])
    copyFileSync(source, destination)
    copyFileSync(`${source}.sig`, `${destination}.sig`)
  }
}

function androidTools(env) {
  if (!env.JAVA_HOME || !env.ANDROID_HOME) throw new Error('请设置 JAVA_HOME 和 ANDROID_HOME')
  const bin = join(env.ANDROID_HOME, 'build-tools', process.env.ANDROID_BUILD_TOOLS_VERSION ?? '37.0.0')
  const java = join(env.JAVA_HOME, 'bin', windows ? 'java.exe' : 'java')
  const zipalign = join(bin, windows ? 'zipalign.exe' : 'zipalign')
  const aapt = join(bin, windows ? 'aapt2.exe' : 'aapt2')
  const apksigner = ['-jar', join(bin, 'lib', 'apksigner.jar')]
  return { java, zipalign, aapt, apksigner }
}

export function verifyAndroidApk(path) {
  const env = buildEnv()
  const { java, zipalign, aapt, apksigner } = androidTools(env)
  const { version, versionCode } = metadata()
  run(zipalign, ['-c', '-P', '16', '4', path], { env })
  run(java, [...apksigner, 'verify', '--verbose', '--print-certs', path], { env })
  const apk = run(aapt, ['dump', 'badging', path], { env, capture: true })
  if (!apk.startsWith(`package: name='com.solnaut.chinahistory' versionCode='${versionCode}' versionName='${version}'`)) {
    throw new Error(`APK 包名或版本不匹配：${path}`)
  }
}

export function buildAndroid() {
  const { version } = metadata()
  const env = buildEnv()
  const { java, zipalign, apksigner } = androidTools(env)
  const local = signing().android ?? {}
  const keystore = env.ANDROID_KEYSTORE ?? local.keystore
  const alias = env.ANDROID_KEY_ALIAS ?? local.alias
  const password = env.ANDROID_KEY_PASSWORD ?? local.password
  if (!keystore || !alias || !password) throw new Error('缺少 Android 发布证书配置')
  delete env.ANDROID_KEY_PASSWORD

  run(node, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], { env })
  run(node, [capCli, 'sync', 'android'], { env })
  const gradleArgs = ['--no-daemon', 'assembleRelease']
  const proxy = env.HTTPS_PROXY ?? env.HTTP_PROXY
  if (env.SHANHEJI_GRADLE_OFFLINE === '1') gradleArgs.push('--offline')
  else if (proxy) {
    const { hostname, port } = new URL(proxy)
    if (!/^[a-z0-9.\-]+$/i.test(hostname)) throw new Error('Gradle 代理主机无效')
    for (const scheme of ['http', 'https']) gradleArgs.push(`-D${scheme}.proxyHost=${hostname}`, `-D${scheme}.proxyPort=${port || '80'}`)
  }
  run(windows ? 'cmd.exe' : './gradlew', windows ? ['/d', '/c', '.\\gradlew.bat', ...gradleArgs] : gradleArgs, { cwd: androidDir, env })

  mkdirSync(apps, { recursive: true })
  const output = join(androidDir, 'app', 'build', 'outputs', 'apk', 'release')
  const unsigned = join(output, 'app-release-unsigned.apk')
  const aligned = join(output, 'app-release-aligned.apk')
  const signed = join(output, 'app-release-signed.apk')
  run(zipalign, ['-P', '16', '-f', '4', unsigned, aligned], { env })
  run(java, [...apksigner, 'sign', '--ks', keystore, '--ks-key-alias', alias,
    '--ks-pass', 'env:SHANHEJI_ANDROID_PASSWORD', '--out', signed, aligned], { env: { ...env, SHANHEJI_ANDROID_PASSWORD: password } })
  verifyAndroidApk(signed)
  copyFileSync(signed, join(apps, filenames(version).apk))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'desktop') buildDesktop()
  else if (process.argv[2] === 'android') buildAndroid()
  else throw new Error('请指定 desktop 或 android')
}
