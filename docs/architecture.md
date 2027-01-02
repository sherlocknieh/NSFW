# 架构与文件职责

用户脚本由 `src/main.js` 按顺序初始化各 handler，handler 直接操作页面 DOM；没有框架、没有状态管理，也没有常驻后台。

功能层面的现状见 [features/index.md](./features/index.md)，机制与根因见 [logic/](./logic/)。

## 入口与生命周期

- `src/main.js` 是唯一运行入口：用 `import.meta.glob` 自动收集 `src/handlers/` 下导出 `manifest` 的模块，按 `manifest.order` 从小到大初始化（video 10 → pornhub 20 → … → createporn 100）；新增 handler 不用改入口。
- 每个 handler 的初始化函数返回清理函数，入口把它们登记进 `disposers`，重复注入时按注册逆序执行清理，最后释放 `ElementTracker` 单例。
- 入口把清理函数挂到 `unsafeWindow.__<id>_teardown__`（`id` 来自 `project.config.js`）；脚本管理器重新执行同一份脚本时先调用它，避免观察器、监听器、注入节点和原型包装叠加成多份。拆分出去的脚本各用各的键，不会互相拆台。
- `runtime.initialized` 只表示当前是否已初始化，重复调用 `initialize()` 会先 `dispose()` 再重建。

## 目录与职责

- `src/core/ElementTracker.js`：基于 `MutationObserver` 的动态 DOM 跟踪器；单例，所有 handler 共用一条监听；实例只由入口调 `disposeInstance()` 释放。
- `src/core/codeFold.js`：思畅与 Venice 共用的对话代码块折叠核心；按实际行高收起一行、插入展开/收起操作行、处理复制回调、流式重绘补回与清理，站点通过配置传入选择器、属性名和文案。
- `src/core/sites.js`：站点列表的唯一真源，按 handler 分组登记在 `HANDLER_MATCHES`，`MATCH_PATTERNS` 是去重后的并集；构建时 `.dev/userscript.mjs` 直接引用，运行期各 handler 自己按 URL 判断（如 `tekjam.js` 判 hostname + pathname），不查这张表。
- `src/core/imagefreePrompt.js`：imagefree 提示词直传的 URL 编码/解码；提示词放在 hash 里的 base64url 中，聊天回答入口（Venice / Grok）与 imagefree handler 共用。
- `src/core/openInBackground.js`：后台新标签打开链接；优先 `GM_openInTab(url, { active: false })`，无脚本管理器环境退回 `window.open`。
- `src/core/pageWindow.js`：页面自己的 `window`。脚本带 `@grant`，运行在脚本管理器沙箱里；需要包装页面 `fetch` 时必须用这里的 `pageWindow.fetch`，沙箱里的 `window.fetch` 拦不到页面请求。
- `src/assets/icon.svg`：脚本清单图标的矢量源文件，白盘（`#ffffff`）+ 红环（`#dc2626`）+ 黑色 `18+` 警示标志，直接体现 18 禁。`18+` 沿用已转轮廓的路径（Liberation Sans Bold，包围盒中心即 (32,32)），不受字体回退和 `dominant-baseline` 支持差异影响。
- `src/assets/icon.png`：`icon.svg` 栅格化出的 128×128 8 位调色板透明 PNG，`.dev/userscript.mjs` 以 `data:image/png;base64,` 写入 `@icon`。用位图而不是直接嵌入 SVG，是因为手机端夜间模式会把 SVG 里的黑字刷成白色（见 `known-issues.md`）。
- `src/assets/pornhub-favicon.svg`：PornHub 标签页图标，只由 `src/handlers/pornhub/favicon.js` 以 `?raw` 导入；黑底白环加白色常规字重 `PH`，与脚本图标的红白 `18+` 区分，独立维护，改一边不会影响另一边。
- `src/assets/icons/`：imagefree 标签栏的三个状态图标（`imagefree-generating/success/fail.svg`），由 `src/handlers/imagefree.js` 以 `?raw` 导入并转成 favicon 的 data URI；自带配色、固定 64×64，与按钮图标分开。
- `src/handlers/video.js`：通用 `<video>` 处理；音量设为 50%、取消静音，并在 Musedam 页面尝试自动播放。取消静音时优先点站点自己的静音图标，让播放器状态和图标同步；站点在 `loadeddata`/`playing` 里重新静音时（如 CreatePorn）在事件分发后用微任务补解；浏览器拦下有生自动播放时退回静音继续播，首次用户手势再真正取消静音。机制见 `docs/logic/video-autoplay-unmute.md`。
- `src/handlers/pornhub/index.js`：PornHub handler 聚合入口；判断域名后组合年龄验证、背景播放、favicon、标题、GIF 链接与搜索切换。
- `src/handlers/pornhub/dom.js`：PornHub 选择器契约；站点 class 名是混淆产物，改版时只改这里。
- `src/handlers/pornhub/backgroundPlayback.js`：阻止页面因切后台而暂停媒体；改的是页面共享原型，清理时可还原。
- `src/handlers/pornhub/favicon.js`：用 `src/assets/pornhub-favicon.svg` 替换 favicon，清理时写回原图标。
- `src/handlers/pornhub/videoEnhancements.js`：移除年龄验证、取消 GIF 静音、显示原始标题。
- `src/handlers/pornhub/gifLink.js`：为带 `data-gif` 的元素添加 GIF 链接。
- `src/handlers/pornhub/searchSwitch.js`：在 Video/GIF 搜索页之间跳转或添加切换按钮；跳转 GIF 搜索页时把搜索词清理为字母、数字和空格。
- `src/handlers/greasyfork.js`：在 GreasyFork 与 SleazyFork 页面之间添加互链。
- `src/handlers/tekjam.js`：在 Tekjam 相册页恢复移动端视图切换控件，并让图片列表使用响应式多列瀑布流（默认 4 列，中等宽度 3 列，窄屏 2 列）；选择 Large photos 时尊重页面的 `data-aview="large"` 状态并恢复单列。
- `src/handlers/imagefree.js`：imagefree 生成器增强；提示词框随内容长高（82–320px，超出框内滚动），生成结果预览框按图片原生比例撑开并完整显示图片；从外站链接的 `#nsfw_prompt=` 回填提示词；生成中在标签栏显示静态绿色进度环，成功显示对勾，失败显示黄色圆形感叹号。
- `src/handlers/chatImagefree.js`：聊天回答增强，Venice 与 Grok 共用；按域名选站点契约，在回答操作栏加一键按钮（该回答的全部代码块各开一个后台 imagefree 标签，没有代码块时用回答正文）；Venice 另启用代码块默认折叠（折叠按钮放进代码卡片头部，保留站点复制按钮）。契约表见 `docs/features/chat-imagefree.md`，折叠见 `docs/features/venice-code-fold.md`。
- `src/handlers/createporn.js`：CreatePorn 创建页的标签分类栏首次出现时自动折叠；按分类头结构识别，不依赖多语言文案。见 `docs/features/createporn.md`。
- `src/handlers/raindrop.js`：raindrop.io 书签管理增强，所有屏幕宽度和设备生效；站点把书签操作栏和标签删除叉都挂在 `:hover` 上，触屏无法管理，脚本注入样式隐藏操作栏，在卡片右下角用 `article.element-DxJD::after` 伪元素放常驻 `⋯`，点击时触发原生编辑按钮 `[data-button="edit"]`，不插入 DOM；单击卡片走站点原生铺满整卡的覆盖链接打开书签，触屏或桌面鼠标左键长按卡片触发原生选择复选框切换选中并进入选择模式。另给侧栏收藏夹的 rbd 长按拖拽补长按窗口内的手指抖动容错，在虚拟列表把原节点替换成克隆后把触摸事件转发回页面（否则第一次长按拖不动），并在拖拽期间冻结侧栏自动滚动。见 `docs/features/raindrop.md`。
- `src/handlers/zhihu.js`：知乎私信提醒移除；隐藏页头「私信」入口上的未读数字徽标并去掉 `aria-label` 条数，保留入口；监听 `<title>` 变化剥离 `(N 封私信)` 前缀。见 `docs/features/zhihu.md`。
- `src/handlers/photoGrid.js`：通用图库窄屏多列（≤767px 两列）；不登记站点或容器 id，只在整页按结构特征识别图库（容器或子项被砌砖脚本写了内联定位，且子项成片是**尺寸达标的**图片——`hasThumbnail()` 按 48px 下限排除卡片图标，否则带图标的侧栏树/目录列表会被误当成图库），命中后由共享样式统一覆盖。`LAYOUT_EXCLUDED_HOSTS` 里的站点（CreatePorn / CreateAIAsian）站点自身排版已完善，handler 直接不初始化，完全不接管（原因见 `docs/logic/photo-grid-virtual-list.md`）。其余站点接管前先用 `siteOwnsLayout()` 判断站点是否已在窄屏排成 2 列（子项全部绝对定位且只有两个左偏移）；是则交还站点，避免和虚拟列表的节点回收/重排抢布局（见 `known-issues.md` 的 CreatePorn 条目）。接管后每张图仅在插入时算一次位置（`--pg-x/--pg-y`），新格子放进当前较矮的一列，已有格子不复排；高度按站点的 `--ratio` 或图片固有比例提前占位（兜底 2:3）；桌面交回站点自己的砌砖脚本。检测先做便宜结构判断再查后代；新格子只写自己的列宽；图片加载/ResizeObserver 的高度修正合并到 rAF；客户端路由移除的图库由 `activeContainers` 主动释放。实现边界见 `docs/logic/photo-grid-virtual-list.md`。
- `src/handlers/sichang/index.js`：思畅 AI handler 的装配入口；判断 `sichang.xyz` 域名后创建 `host`（记录、选中、正在播放的音频/会话/时间线等共享状态），按依赖顺序登记各模块，清理时逆序撤销监听器与 `fetch` 包装。
- `src/handlers/sichang/`：思畅站点的功能模块，按职责拆分（面板与布局、输入区、记录/分段、实时时间线与顺序播放、合成与重生成、官方会话接口、删除/克隆/合并/fork、打开会话自动回顶、Imagefree 跳转、图片提示词、聊天图片点击看大图、消息隐藏信息、对话代码块折叠与复制、积分与官方 TTS 偏好等）。模块统一导出 `createX(host)` 并返回 `{ api, dispose }`，跨模块调用走 `host.fn()`。完整文件清单、装配顺序与选择器契约见 `docs/anchors/sichang.md`；功能行为按方向拆在 `docs/features/sichang-*.md`，入口见 `docs/features/sichang.md`。
- `project.config.js`：项目身份与脚本元数据的唯一真源（`id`、`name`、`namespace`、`description`、产物名、仓库地址、`grant`、`runAt`）。仓库地址用来拼 `@homepageURL` / `@downloadURL` / `@updateURL`；`.dev/userscript.mjs` 用它和 `src/core/sites.js` 组装元数据，构建链、入口的清理键都从这里读；拆分成独立项目时基本只换这个文件。
- `dist/nsfw-tools.user.js`：构建产物，由构建脚本生成。
- `.dev/`：开发构建相关代码。
  - `version.mjs`：版本号生成、比较与读写 `.dev/version.txt`（`YYYY.MM.DD.HHmm`，始终递增）。
  - `dev.mjs`：本地调试服务（watch 构建 + 本地安装页 + loader）；`npm run dev` 指向它。编程式构建带 `dev` 标记：脚本名与正式版相同，额外授予 loader 用的 `GM_xmlhttpRequest` 与 `@connect`；主页与更新链接和正式版一致。
  - `userscript.mjs`：自建 Vite 插件，按 lib 模式把入口打成单文件 IIFE，并生成 `==UserScript==` 元数据块（`match` 来自 `src/core/sites.js`，其余来自 `project.config.js`；含自动补 `@grant`）；向构建与调试脚本暴露 `buildOptions`，不依赖第三方 userscript 插件，不做 serve 注入，不读 `vite.config.js`。
  - `build.mjs`：构建入口，用 Vite 编程式 API 构建；先升 `.dev/version.txt` 版本，产物版本号不符则还原版本文件；`npm run build` 指向它。
  - `release.mjs`：发布（升版本 → 构建 → commit → tag → push）。
  - `split.mjs`：把单个 handler 拆成独立项目（复制 core、handler 与构建链，重写站点表和项目身份）；`npm run split <id> <目录> [显示名]`。
  - `githooks/pre-commit`：提交前构建（含自动升版本）并 `git add .dev/version.txt dist`。
  - `build/`：调试构建产物，已在 `.gitignore` 中。

## 受支持的站点

`src/core/sites.js` 的 `MATCH_PATTERNS` 是唯一真源，当前覆盖：

| 站点 | 匹配 |
| --- | --- |
| GreasyFork / SleazyFork | `greasyfork.org`、`sleazyfork.org` |
| PornHub 及子域 | `*.pornhub.com` |
| Musedam | `musedam.cc` |
| NSFW / rule34 | `nsfw.xxx`、`rule34.xxx` |
| Anacams 帖子页 | `anacams.com/post/*` |
| Tekjam 相册页 | `www.tekjam.com/album/*` |
| Imagefree | `imagefree.org` 及子域 |
| Venice | `venice.ai` |
| Grok | `grok.com` |
| 思畅 AI | `sichang.xyz` |
| Raindrop.io 网页版 | `app.raindrop.io` |
| CreatePorn 及子域 | `*.createporn.com`、`*.createaiasian.com` |
| 知乎及子域 | `*.zhihu.com` |
| Elite Babes / Hot Naked Women / HD Porn Pictures / PornPics 及子域 | 对应域名 |

新增站点：在 `src/handlers/` 下新增或扩展 handler 并导出 `manifest`，再把 `@match` 写进 `src/core/sites.js` 的 `HANDLER_MATCHES` 对应数组；构建时的元数据与运行期判断各管各的，不会互相漏改。

## 构建、版本与发布

机制细节见 `development.md`（开发环境、本地调试、严格 CSP、版本号规则），此处只记边界：

- `.dev/version.txt` 的版本号由 `.dev/build.mjs` 在每次构建时按本地时间写入，格式 `YYYY.MM.DD.HHmm`。
- `npm run build` 升版本 + 构建；`npm run build -- --no-bump` 只构建不改版本；`npm run release "<msg>"` 升版本、构建、commit、tag、push。
- 源码、版本号与 `dist/nsfw-tools.user.js` 始终在同一个提交里。
