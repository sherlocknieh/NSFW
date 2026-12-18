# 已知坑

现象 → 原因 → 规避方式。遇到新的站点改版或环境问题，先在这里追加，再改代码。

## 调试版刷新后没有新改动（站点 CSP 拦掉 loader 的 eval）

**现象**：`npm run dev` / `dev:csp` 安装后能跑，但改完代码刷新页面看不到变化，控制台报 `unsafe-eval` 或 `Content Security Policy` 相关错误。

**原因**：loader 用 `GM_xmlhttpRequest` 拉最新产物后 `eval` 执行；站点 CSP 的 `script-src` 不含 `'unsafe-eval'` 时会拦掉这次 eval。

**规避**：安装时内联的那一份仍然生效，只是不更新。需要持续更新就导入 `.dev/build/nsfw-tools.user.js` 本地文件并保持 TM 编辑器打开；不要改 handler 的 hostname 判断或 `@match`，那些和数据注入无关。

另外 raindrop 的 handler 只在 `(hover: none), (pointer: coarse), (max-width: 767px)` 命中时才注入样式：桌面宽度即使脚本正常执行也看不到变化，必须用 DevTools 设备模拟或真机验证。

## 重复注入后出现两份功能

**现象**：改一次源码，页面上出现两套按钮/链接，或背景播放把原型包了多层。

**原因**：脚本管理器重新执行同一份脚本时，上一轮的观察器、监听器和注入节点还在。

**规避**：入口通过 `unsafeWindow.__nsfw-tools_teardown__` 拆除上一轮再初始化；新增 handler 必须返回清理函数，否则拆不干净。

## PornHub 控件突然找不到

**现象**：某个功能在改版后静默失效，控制台没有报错。

**原因**：站点 class 名是混淆产物，改版会整体替换。

**规避**：只改 `src/handlers/pornhub/dom.js`；把选择器写成契约，业务代码不做兜底拼接。

## PornHub 图标不换、其他功能也一起失效

**现象**：PornHub 标签页图标仍是站点原图标，且背景播放、年龄弹窗、GIF 链接等一并不生效；控制台报 `InvalidCharacterError: Failed to execute 'btoa' on 'Window'`。

**原因**：`favicon.js` 在模块顶层用 `btoa()` 编码 SVG，而 `pornhub-favicon.svg` 的注释是中文，`btoa` 只接受 Latin-1 会直接抛错。该模块被 `main.js` 静态引入，顶层抛错会让整个脚本初始化中断，所以表现为「所有功能都没了」，不是 favicon 单独的问题。`52c5d23` 引入，`b95e8f0` 修复。

**规避**：SVG/任意文本转 data URI 一律用 `encodeURIComponent` + `data:image/svg+xml;charset=utf-8,`，不要用 `btoa`；模块顶层不要放可能抛错的编码/解析，能放进函数就放进函数。改完用 `npm run dev` 在目标页确认 `__nsfw-tools_teardown__` 已挂上（说明初始化跑完了）。

## 图库列高来回跳

**现象**：图片陆续加载时列内容不断重新平衡，正在看的图被挤走。

**原因**：`column-count` 会随内容变化重新分配列高。

**规避**：`photoGrid.js` 在插入时一次性算好 `--pg-x/--pg-y`，新格子只进当前较矮的列，已有格子不复排；高度按 `--ratio` 或图片比例提前占位。改布局时保持这个「一次性装箱」性质。

## CreatePorn 首页窄屏滚动时图片顺序跳动

**现象**：在窄屏浏览 `createporn.com` 首页，向下滚动加载更多时，部分图片突然换位，正在看的内容被挤走。

**原因**：图库是虚拟列表，滚动时会把已渲染的节点从列表一头移除、再插到另一头，DOM 顺序不再等于插入顺序。`photoGrid` 的一次性装箱按 DOM 顺序算位置，顺序一变化 `needsRepack` 就清空整块重排，所有图重新落位。站点自己的绝对定位在节点回收后仍然成立，而且窄屏本来就是 2 列。

**规避**：`createporn.com` / `createaiasian.com` 已整体写进 `photoGrid.js` 的 `LAYOUT_EXCLUDED_HOSTS`，在这些域名下 handler 直接不初始化，不注入样式、不写 `data-photo-grid`，排版完全交还站点。站点还提供「卡片大小」滑块，单列也是用户主动选择，不能按「列数不是 2」接管。完整机制见 [图库虚拟列表与一次性装箱的冲突](./logic/photo-grid-virtual-list.md)。其它站点的虚拟列表仍由 `siteOwnsLayout()` 兜底：子项全部绝对定位且只有 2 个不同左偏移时不接管。遇到类似跳动，先确认是不是虚拟列表在移动 DOM，并优先考虑把站点加入排除表；不要简单把 `needsRepack` 改成忽略顺序变化，否则会留下空洞或错位。

## Raindrop 侧栏收藏夹在手机上是两列、只剩数字

**现象**：手机上（视口约 293×651 CSS，dpr 2.625）打开 raindrop.io 的侧栏抽屉，收藏夹行挤成两列，图标缩成小点、名称消失，只剩数量和一排「⋯」。

**原因**：不是 raindrop handler，是 `photoGrid.js` 误判。站点的收藏夹树是虚拟列表：每个行容器都带内联 `position: absolute`，行里又都有 20px 的图标 `<img>`，同时满足「子项被脚本定位」和「子项成片有 img」，于是被当成图库接管，写成 2 列（`--pg-w: 99.5px`）。只有在抽屉窄到触发虚拟化时才出现，宽一点（如 390 CSS）站点不虚拟化，所以看不到。

**规避**：`photoGrid.js` 的 `hasThumbnail()` 要求格子里的图片达到 `MIN_THUMB`（48 CSS px）。**先量渲染尺寸**：只要图片已经排版出非零盒子，就只看 `getBoundingClientRect()`；只有 0×0（还没排版/`display:none`）时才退到 `naturalWidth` 和 `width` 属性。早先版本把 `naturalWidth` 和渲染尺寸并列判断，收藏夹图标显示 20px、原图却有 128/256px，于是图标行仍被算成缩略图；行数够多时 `hasImageLinks()` 的 0.6 比例通过，侧栏依旧被排成两列。诊断时看元素上的 `data-photo-grid` 和子项的 `--pg-*` 内联变量，就能判断是不是它接管了；这类「行内带小图标」的列表（收藏夹树、目录、菜单）都优先怀疑这一点。

## 算法深色化（force dark）下脚本图标被刷白

**触发条件**：只在浏览器/WebView 开启**算法深色化**（force dark / auto dark）时发生，例如桌面 Chrome 手动开 `chrome://flags/#enable-force-dark`、部分第三方浏览器或国产 ROM 的「夜间模式 / 强制反色」、以及应用显式 opt-in force dark 的 WebView 壳。**普通深色主题不会触发**：深色模式只改 UI 配色，不重映射页面图片。

**现象**：满足上述条件时，脚本列表里的图标会被刷白：黑底白字变成灰白圆，白底黑字变成白底红环、中间的黑字被翻成白色而看不见（用户说法：「手机上图标中文字变白」）。

**原因**：算法深色化会对**小尺寸或偏暗/单色的图片**做颜色重映射（Chromium 会对不超过 64 CSS px 的图标跑分类器再决定是否反色）。黑字被翻成白色、白盘与红色环保留，于是文字和白底融为一体。这不是 Violentmonkey 的样式，它只对禁用的脚本做 `grayscale(.8)`。

复现：Chrome 启动参数 `--force-dark-mode --enable-features=WebContentsForceDark` 打开同一页面，黑底图标会被白化，亮橙/红/黄底图标不动。

反证（2026-12-03）：Android Chrome + 暴力猴面板实拍，黑橙新图标保持原色——手机默认不做网页算法深色化，说明触发条件是「该特性开启」而非「系统是深色模式」。

实测（2026-12-18，手机暴力猴 2026.12.18.2032）：白盘 `#ffffff` + 红环 `#dc2626` + 黑字 `#000000` 在开启夜间模式/自动深色化的手机浏览器里，黑字仍被刷成白色，只剩白盘红环；仅靠白盘 + 红环不足以避开分类器。

尝试过但无效（2026-12-18，版本 2026.12.18.2049）：在 SVG 根节点加 `style="color-scheme: only light"`（标准自动深色化退出开关），该手机浏览器仍把黑字刷白。同版用桌面 Chrome 157 强制深色实测则保持黑字，说明手机端是另一套/更旧的反色逻辑。

**规避**：不要依赖浏览器是否尊重 SVG 的退出声明；`@icon` 改为 PNG 位图（由 `src/assets/icon.svg` 栅格化为 `src/assets/icon.png`），避开只针对 SVG 矢量内容的改色。若仍有浏览器对 PNG 做整图反色，白盘与黑字会一起反转，文字仍可读；真出现只刷黑字的位图反色时，再退回饱和色圆底或给文字加饱和描边兜底。另：桌面 Chrome 的 `#enable-force-dark` 在旧版本里不遵守 `only`，Android Auto Dark Theme 支持。

**当前状态**：`src/assets/icon.svg` 保留白盘 + 红环 + 黑字 `18+` 作为矢量源文件，`src/assets/icon.png` 是同一图案的 128×128 8 位调色板透明 PNG，`.dev/userscript.mjs` 以 `data:image/png;base64,` 写入 `@icon`。2026-12-18 手机暴力猴 `2026.12.18.2104` 实测：PNG 图标黑字正常显示，问题解决。

## Tekjam 选了 Large photos 仍被改成多列

**现象**：用户在相册页切到 Large photos，脚本仍按默认列数排版。

**原因**：页面用 `data-aview="large"` 记录视图选择。

**规避**：`tekjam.js` 读取该状态，为 `large` 时恢复单列，其余情况才接管多列。

## CreatePorn GIF 页视频仍然静音

**现象**：打开 `createporn.com/gif/<id>`，视频自动播放但始终静音；脚本已经在视频出现时设过 `muted = false`。

**原因**：站点播放器在 React 挂载和 `onLoadedData` 里各写一次 `video.muted = true`，覆盖了 `ElementTracker` 只回调一次的初次解静音；而浏览器又禁止无用户手势的有声自动播放，不能简单在 `loadeddata` 里再解一次，否则视频会暂停。

**规避**：`video.js` 监听 `loadeddata`/`canplay`/`playing`，在事件分发后优先点击站点的静音图标（`aria-label="Unmute"`），再退回写 `muted`；每个视频最多两次，浏览器暂停时点回静音并继续播；首次可信的 `pointerdown`/`keydown` 再解除静音。完整机制与验证见 [视频自动取消静音](./logic/video-autoplay-unmute.md)。

## CreatePorn 创建页分类栏不折叠

**现象**：创建页 21 个分类保持展开，控制台无报错，`__nsfw-tools_teardown__` 正常。

**原因**：标签数据未到时分类头先以骨架渲染，标题位置是 `div` 占位。旧选择器要求 `span.font-bold`，`ElementTracker` 在骨架阶段回调后就把按钮记为已处理；真实标题随后替换子节点，但按钮本身没有再次插入，不会二次回调。

**规避**：`isTagHeader()` 只认 `div` + 末位 `span > svg`，骨架阶段点击一次即可，不要等标题渲染；详见 `features/createporn.md`。

## 思畅 AI（sichang.xyz）

以下为思畅站点的改版与接口问题。

### 删除失败：未登录或不在云端

**现象**：点官方「删除消息」后控制台出现 401/404，无法删除。

**原因**：当前对话是未登录时的本地加密对话（ID 里通常是 `conv__anonymous__`），没有云端消息接口；或者登录态已失效。

**规避**：登录后打开云端对话再用；本地对话仍走官方原有删除，脚本不直接改 IndexedDB。

### 单条删除后变体/图片/附件消失

**现象**：删除一条消息后，后面某些消息的分支变体、思考、图片建议、网页来源或附件不见了。

**原因**：官方 `import` 只接收 `id/seq/role/content/model/createdAt/state`，不接收 `meta` 和 `attachments`；任何「截断 + 补回」都会重建目标之后的整段尾部。

**规避**：没有确认框，点击即执行；只有纯文本尾部可以无损重建。含变体或附件的对话，先下载备份或接受尾部元数据丢失；补回失败时脚本会自动下载备份 JSON。

### 官方删除按钮无法安全对应消息 ID

**现象**：点击官方「删除消息」后控制台出现「无法安全对应官方删除按钮与消息 ID」或「官方消息列表已变化」。

**原因**：官方按钮不携带 `msgId`；脚本只有在官方消息数量、文档顺序与被点按钮都能唯一对应时才会删除。列表仍在加载、另一窗口正在修改、出现隐藏/额外删除按钮或 DOM 重渲染时会安全拒绝。

**规避**：刷新页面、等待消息加载完成后重试；**不要绕过脚本点官方删除**，脚本已阻止官方原生「从这条起全部删除」回退。匿名/本地 `conv__anonymous__` 对话也按普通会话接管。

### 删除后页面没有立即更新

**现象**：服务端已删除，但官方页面仍显示目标消息。

**原因**：脚本优先通过官方 React context 的 `upsertConversation` 写回剩余消息；站点改版后如果 context 结构变化，这一层会失败并自动整页刷新。

**规避**：看到页面自动刷新说明走了回退路径，数据仍以服务端为准；若既不更新也不刷新，先刷新页面并反馈站点改版。

### 单条删除写入后校验失败

**现象**：控制台出现「写入后校验失败」或导入被跳过，消息顺序和预期不一致。

**原因**：`/api/conversations/import` 的迁移配额/上限变化、单条超过 2 万字、或操作期间另一个窗口往对话里发了新消息。

**规避**：先刷新读取最新消息再操作；不要把删除点放在超长消息之前；校验失败时脚本会尝试补回原尾部，补回也失败就自动下载备份 JSON，避免刷新页面。

### 顶栏没有「克隆会话」按钮

**现象**：聊天页顶栏只有「新建对话」，找不到复制图标。

**原因**：官方顶栏结构或按钮 aria-label 改版，`constants.js` 里的 `OFFICIAL_CHAT_HEADER_SELECTOR` / `OFFICIAL_NEW_CHAT_SELECTOR` 匹配不到；移动端窄屏也可能不渲染同一套顶栏。

**规避**：先核对顶栏 DOM 和按钮 aria-label，只改 `constants.js` 里的选择器；按钮缺失时不影响朗读、删除等其他功能。

### 克隆失败

**现象**：点「克隆会话」没有出现副本，控制台有 401/404 或其他错误。

**原因**：登录态失效，或纯本地匿名会话的接口不可达（脚本已不再退回本地复制）。

**规避**：登录后重试；匿名会话和其他会话一样走服务端接口，不再有本地回退。没有弹窗，失败信息看控制台 `[SichangTools]`。

### 克隆后副本消息变少

**现象**：副本里的消息数量少于原会话。

**原因**：官方 `import` 迁移一次最多接收 500 条消息，超出部分会被服务端跳过。

**规避**：消息数超过 500 条的会话脚本会直接拒绝；如果站点放宽/收紧上限，以 `CONVERSATION_IMPORT_MAX_MESSAGES` 和写入后校验为准。

### 加号按钮不见了或点了没反应

**现象**：官方输入区右侧找不到加号，或点击后没有新增气泡。

**原因**：官方输入区结构或「发送消息」aria-label 改版，`OFFICIAL_SEND_SELECTOR` 找不到；或者 AI 正在回复，发送按钮已被换成「停止生成」。

**规避**：等回复结束后再试；仍然缺失时只改 `constants.js` 里的 `OFFICIAL_SEND_SELECTOR`/`OFFICIAL_ATTACH_SELECTOR`，不要改写入逻辑。

### 加号无法写入

**现象**：点加号没有新增气泡，控制台有错误。

**原因**：当前是 `conv__anonymous__` 本地对话、URL 还是 `/chat`（还没创建云端会话）、登录态失效，或 AI 正在回复。

**规避**：登录后打开一条云端会话再添加；新会话先正常发送一条消息创建会话。空输入是允许的，会写入零宽空格并显示为空气泡。两个加号对所有会话类型一视同仁，统一走官方 import。

### 加号图片只在回答气泡

**现象**：输入区挂着图片时，选「添加提问」后图片没进气泡；选「添加回答」时图片以 Markdown 出现在回答里。

**原因**：官方 `import` 和 `POST /messages` 都会丢弃 `attachments`，`PATCH /messages` 只接受 `content`/`activeVariant`/`appendGeneratedImage`；用户气泡正文又是纯文本，只有助手气泡走 Markdown 渲染，脚本无法把上传图片写成官方用户附件。

**规避**：要带图片就选「添加回答 / 在下方插入回答」；必须让图片出现在提问气泡，只能走官方发送流程。图片地址持久，刷新后仍在；文档/附件仍不处理。

### 回答气泡里的图片太大

**现象**：加进去的图片按原图尺寸显示，1024 以上的图会把气泡撑满。

**原因**：官方 Markdown 渲染不限制图片宽高。

**规避**：脚本已注入 `#sichang-add-media-style`，把回答气泡里 `/api/chat/uploads/media` 的图片限制为最大 320×320；要改大小就调 `add-bubble.js` 里的 `MEDIA_CSS`，重新构建后生效。

### fork 按钮缺失或点了不生效

**现象**：消息操作行没有分支图标，或点击后没有进入副本。

**原因**：官方「复制消息」按钮选择器/操作行层级改版；或页面消息数量与操作行数量不一致（正在加载、流式回复、列表刚变化），脚本安全拒绝。

**规避**：等消息加载/回复结束再点；仍缺失时只改 `constants.js` 里的 `OFFICIAL_COPY_SELECTOR`。失败原因看控制台 `[SichangTools]`。

### 消息操作行的插入加号缺失或插入失败

**现象**：消息操作行没有加号，或点「在下方插入提问/回答」后气泡没有出现。

**原因**：官方「复制消息」按钮选择器/操作行层级改版；或消息数量与操作行数量不一致（正在加载、流式回复、列表刚变化），脚本会安全拒绝；也可能是 DELETE/import 写后校验失败。

**规避**：等消息加载/回复结束再点；仍缺失时只改 `constants.js` 里的 `OFFICIAL_COPY_SELECTOR`。插入会先截断目标之后的消息，失败时脚本会尝试补回；补回失败会自动下载备份，看控制台 `[SichangTools]` 提示。站点改版时同时核对 `OFFICIAL_SEND_SELECTOR` 与 `OFFICIAL_COPY_SELECTOR`。

### 面板闪一下就消失 / 没有出现

**现象**：打开聊天页时「语音合成」面板出现一瞬间就消失，刷新也不恢复；删除、克隆、加号、fork 等功能仍然正常。

**原因**：站点由客户端水合重建页面，脚本抢在水合前插入的面板会被一起清掉；现在面板嵌进官方输入卡片，输入卡片本身也会随水合/切会话整体替换。

**规避**：`panel-layout.js` 先不把面板挂到页面，等 `document.readyState` 为 `complete` 且输入卡片和 textarea 都已有 React fiber（`__reactFiber$*`，表示该子树水合完成）后再插入；之后用 `MutationObserver` 监听 `documentElement`（120ms 合并）重新挂载，不轮询。站点改版导致 fiber 一直不出现时，`load` 后 5 秒兜底挂载。

### 其它脚本挂在页面上的节点消失（如 deepseek-web-toolkit 的消息导航）

**现象**：同时启用两个脚本后，`deepseek-web-toolkit` 右侧的消息导航胶囊节点直接没了（`document.querySelector('.dscf-msgnav')` 为 `null`），刷新也不回来；工具箱自己的 `state.root` 仍指向旧节点，后续重绘不会重新挂到 `body`。

**原因**：面板如果在站点水合完成前插进 React 管理的输入卡片，多出的节点会让 React 回退成整页客户端渲染，把其它脚本挂在 `body` 上的节点一起清掉。

**规避**：不要在水合期间修改 React 管理的 DOM。所有向官方 React DOM 插节点的模块（`panel-layout.js`、`add-bubble.js`、`clone-conversation.js`、`fork-message.js`、`image-prompt.js`）都先过 `hydration.js` 的 `canMutate()`：要求 `readyState === 'complete'` 且目标节点已有 React fiber；水合完成但不伴随 DOM 变化时由 `onSettled()` 补一次检查，fiber 一直不出现则 `load` 后 5 秒兜底放行。复现时不要只看「面板有没有出现」，还要检查 `.dscf-msgnav` 是否仍 `isConnected`。

### 面板位置不对 / 不在输入框上方

**现象**：面板浮在页面角落，或跑到会话列表上；输入框上方没有面板。

**原因**：`findComposer()` 以 `button[aria-label="发送消息"]` 为锚点向上找 textarea 和输入卡片；站点改版后按钮 aria-label、层级或可见性判断变化会定位失败。

**规避**：先核对官方输入区 DOM，只改 `constants.js` 的 `OFFICIAL_SEND_SELECTOR` 或 `official-page.js` 的 `findComposer()`，不要把定位逻辑复制到各模块。

### 改 Shadow DOM 里的 `:host` 样式没效果（面板间距等）

**现象**：在 `styles.js` 里改 `:host { margin/… }`，面板外观没有变化。

**原因**：按 CSS 作用域规则，普通声明里**外层文档的规则优先级高于 Shadow 树的 `:host` 规则**；站点 Tailwind 的 `* { margin: 0 }` 等重置会盖掉 `:host` 上的 margin。

**规避**：作用在宿主元素本身、又必须赢过站点重置的属性（如外边距），写成 `panel.js` 里宿主的内联样式 `host.style.cssText`；纯 Shadow 内部元素继续用 `styles.js`。

### 面板失败或没有声音

**现象**：点击朗读或「合成」后提示失败，或完全无声。

**原因**：站点接口变化。先看 Network 里的 `/api/tts`：路径、请求体字段、`X-Sample-Rate` 头或音频格式任一变化都会失效。

**规避**：按 `features/sichang-tts.md` 的「接口契约」逐项核对；只改 `constants.js` 顶部与 `synthesis.js` 的请求/接管实现，不要把新契约散落到业务代码里。

### 生成图片没有提示词说明

**现象**：生成图片后图片上方没有「图片提示词」说明。

**原因**：脚本靠两处契约——生成图地址 `/api/image/logs/<logId>/media` 且提示词在 `<img alt>`，以及 `POST /api/chat/image` 响应里的模型名。站点改版换了路径、字段或不写 `alt` 时失效。

**规避**：在 Network 和 Elements 里核对上述路径与 `alt`，只改 `constants.js` 的 `CHAT_IMAGE_PATH`、`GENERATED_IMAGE_SELECTOR` 和 `image-prompt.js` 的 `logIdOf()`。模型只在生成响应里返回且无查询接口，功能上线前生成的图片没有缓存、不会显示模型标签，属预期。

### 隐藏信息不显示（图片建议 / 分支模型 / 积分 / 官方偏好）

**现象**：助手消息末尾没有「图片建议」，`1/2` 旁没有模型标签，面板没有积分位，或音色/语速没跟随官网设置。

**原因**：这几项都依赖官方内部结构——消息组选择器、消息组 fiber 的 `message.id`、官方 React context 的 `activeConversation.messages`、`/api/billing/status`、`/api/models`、`/api/me/preferences`。站点改版、未登录或接口 401 时会失效。

**规避**：先确认 Network 里上述接口和消息组件 props；只改 `constants.js` 的选择器/路径、`official-page.js` 的 `fiberMessage()`、`message-insights.js` 的取值逻辑。积分只在聊天/生图结束或切换会话后刷新，不会轮询；官方音色只在本地没有 `sichang-tts-voice` 时采用，用户选过就不覆盖。

