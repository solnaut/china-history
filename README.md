# 山河纪 · 中国通史交互长卷

## 桌面版（Windows）与手机版（Android）下载与自动更新

在 [GitHub 最新发布页](https://github.com/solnaut/china-history/releases/latest) 下载对应的安装包。

- **Windows 10/11 x64** 任选 `windows-x64-setup.exe` 或 `windows-x64.msi` 安装。已有 WebView2 的电脑可离线安装，缺少 WebView2 时安装程序会联网补装。打开应用后会后台检查更新，也可以在页脚点「检查更新」。有新版时选择「立即更新并重启」。
- **Android 8.0 或更高版本** 下载 `android.apk` 安装。发现新版后可在应用里打开下载地址，下载完按 Android 提示覆盖安装。使用同一签名进行覆盖安装可保留本地数据。
- 地图、时间轴和本地史官问答随应用安装，可以断网使用。开启实时问对并选用自己的服务时需要联网。更新优先访问 GitHub，并提供两条备用线路，具体可用性随网络而异。

### 本机打包与发布

在 Windows 安装 Node.js、Rust MSVC 工具链、Visual Studio C++ Build Tools、JDK 21 和 Android SDK（含 API 37、Build-Tools 37.0.0），再运行 `npm ci`。脚本可复用 `D:\software\DevTools` 下的本机工具及缓存，也可用 `SHANHEJI_DEVTOOLS`、`JAVA_HOME`、`ANDROID_HOME`、`GRADLE_USER_HOME`、`CARGO_HOME`、`RUSTUP_HOME` 和 `TAURI_TOOLS_CACHE` 指定其他路径。

```powershell
npm run build:desktop
npm run build:android
npm run release:publish -- --version 0.1.1 --notes "本次更新内容"
```

构建产物和更新清单输出到 `release/apps/`。发布使用已登录的 `gh` 和 `origin/main`，从干净的 `main` 工作区运行。传入更高的版本时，脚本同步版本并递增 Android `versionCode`，构建和校验后提交并推送版本文件，再发布 Release。不传 `--version` 则发布已经推送的当前版本。已有同版本构建时，可以用 `--from-build` 复用并重新验证安装包。

两套正式签名密钥须按应用长期保存。默认读取 `D:\software\DevTools\keystores\china-history\signing.local.json`，也可用 `SHANHEJI_SIGNING_CONFIG` 指定配置路径。配置包含 `android.keystore`、`android.alias`、`android.password`、`tauri.privateKey`、`tauri.publicKey` 和 `tauri.password`。可分别通过 `ANDROID_KEYSTORE`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`、`TAURI_SIGNING_PRIVATE_KEY`（或 `TAURI_SIGNING_PRIVATE_KEY_PATH`）和 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` 覆盖。Tauri 公钥随源码发布，私钥、Android 密钥库和口令配置均保存在仓库外。缓存充足时可设 `SHANHEJI_GRADLE_OFFLINE=1` 离线构建 APK。

## 一键启动与便携版

- 在 Windows 双击项目根目录的 `一键启动-山河纪.bat`，或直接双击 `release/山河纪/山河纪.exe`。页面会在默认浏览器中打开。系统托盘里可再次打开页面、复制地址或退出程序。
- 复制或分发时，请带上整个 `release/山河纪/` 文件夹。便携版可离线使用，无需安装 Node.js。可选史官接口需手动启用，并由所选服务允许浏览器跨域访问。
- 开发环境执行 `npm run package` 即可重新构建便携版，执行 `npm run test:portable` 可在 Windows 验证打包结果。项目缺少便携 EXE 时，一键入口会用 Windows PowerShell 启动现有的 `dist/`。
- 启动器只监听本机，并记住首次选用的端口。在同一个浏览器配置中，印谱、主题、时空罗盘与史官设置会随原访问地址保留。

在本目录运行 `npm install` 和 `npm run dev`。生产产物通过 `npm run build` 生成在 `dist/`，用任意本地静态服务器访问即可。构建后的页面、字体回退、水系与海陆几何完全在本地运行，首次安装依赖需能读取 npm 仓库或本地缓存。

## 如何入卷

- 在宏观谱系选择时期，在断代卷拖动年份或选择事件，也可在年表细览横向翻阅。
- 地图上的朱砂点打开事件，名城点打开地名沿革。地图可滚轮缩放、拖动和复位。
- `Ctrl+K`、`⌘+K` 或 `/` 检索地名、朝代、人物、事件和原典。主题与朝代印谱进度写入浏览器本地存储。
- 人物星图可沿关系线读人物档案，也可播放万里行迹。五线全景支持五列并读、格物微图解和传承图谱；并读方式参考[中华历史图谱](https://github.com/zinging/chinese-history-atlas)。
- 烟火人间收录生活档案、物价算例和官制对照。穿越剧场提供历史抉择、身份卡 PNG、时空罗盘和印谱；游戏进度随当前浏览器保存。
- 页头「问对」默认查本地史料。可选的兼容接口需手动启用，配置保存在浏览器中。

## 资料说明

- 通史框架参照[中国国家博物馆《古代中国》](https://www.chnmuseum.cn/portals/0/web/zt/gudai/default.html)与[陕西历史博物馆基本陈列](https://www.sxhm.com/basic_display.html)。古籍文字的具体篇目、版本线索或性质见各展签，检索可参照[中国哲学书电子化计划](https://ctext.org/zhs)。现代时间线参照[中央党史和文献研究院《一百年大事记》](https://www.cac.gov.cn/2021-06/28/c_1626466231109545.htm)及各公开文件。
- 名城位置采用现地代表坐标。疆域为代表年份的手绘概化多边形，可参考[哈佛中国历史地理信息系统（CHGIS）](https://gis.harvard.edu/china-historical-gis)深入阅读；先秦的势力范围、边地及多政权重叠以展签说明为准。
- 海陆轮廓使用本地 [world-atlas](https://github.com/topojson/world-atlas) 的 Natural Earth 1:110m 数据。黄河三种流路意在比较下游改道，东汉王景治河、北宋决溢等过渡状态另见事件注记，可对读[威海市水务局《黄河水利史》](https://slj.weihai.gov.cn/art/2020/10/27/art_2632_2424837.html)。
- 传说、约年与战场地望争议在展签中注明。人口为量级估计或户籍口径，疆域、文化和科技的数值供策展比较；分裂时期跨政权并读时尤其需要结合展签。多视角和反事实分支为解释性写作。
- 验收命令为 `npm run typecheck`、`npm run test` 和 `npm run build`。

