---
audience: [developer, agent]
---

# Raindrop.io 书签管理增强

`src/handlers/raindrop.js`，只处理 `app.raindrop.io`，对所有屏幕宽度和设备生效：注入一段 `<style>`，并绑定点击、触摸与鼠标长按监听。

## 为什么要做

站点的书签管理入口全绑在悬停上：

- `.element-DxJD:hover .actions-iba3 { display: grid }` — 卡片操作栏（直接打开、新标签页、预览、Web 预览、复制链接、询问 AI、收藏、标签、编辑、删除）。
- `.token-IUgz:hover .close-kBsL` — 编辑页标签块的删除叉。

触屏没有悬停态，站点原本点卡片只会走铺满整卡的 `.permalink-Wc76` 链接跳走，卡片管理入口难触发。

## 为什么不用 JS 把按钮塞进 `.about-X3Q4`

塞得进去，但活不下来：`.about-X3Q4` 的子节点是 React 渲染的，卡片重新渲染时整块内容被重建，插入的元素跟着消失。实测（15 张卡片、切一次视图）：

| 时机 | `.about-X3Q4` 里的注入行 |
| --- | --- |
| 插入后 | 15 |
| 切换视图后 | 0 |
| 控制台 | 无报错，只是静默消失 |

要维持住就得给每张卡挂 `MutationObserver` + `requestAnimationFrame` 反复补插，既有闪烁也和虚拟列表回收赛跑。所以放弃插入，改成只动样式。

## 做法：操作收成卡片右下角常驻 ⋯，点击进入编辑

卡片不再平铺书签操作按钮：整个 `.actions-iba3` 隐藏，`⋯` 由卡片自身 `article.element-DxJD::after` 伪元素生成，常驻在卡片右下角（`right/bottom: 8px`，36×28），不再按文字块 `.about-X3Q4` 的几何位置计算。点 `⋯` 调用卡片内原生 `[data-button="edit"]` 进入编辑。

- 伪元素挂在稳定的卡片容器上，不往 React 管理的 `.about-X3Q4` / `.actions-iba3` 里插节点，按钮位置本身不依赖 `ResizeObserver` / `MutationObserver`；卡片子节点重渲染不会让按钮消失或失位。
- `⋯` 点击事件目标是卡片 `article.element-DxJD` 本身。脚本在 `document` 捕获阶段委托：先按卡片内坐标确认点击落在右下角 36×28 按钮区域，再阻止冒泡到覆盖链接 `.permalink-Wc76`，并调用卡片内原生 `[data-button="edit"]` 的 `click()`，走站点自己的编辑入口逻辑，避免整页跳转丢状态。
- 底部详情区 `.info-drai.info-H63s` 右侧留出 `52px`（`padding-inline-end`），避免 `⋯` 压住域名/日期。
- 原生操作按钮节点仍留在 DOM 里，但操作栏整体被 `display: none !important` 隐藏；脚本只触发原生编辑按钮，不改站点编辑按钮自身的点击逻辑。
- `z-index: 2` 保证 `⋯` 压在整卡覆盖链接 `.permalink-Wc76` 之上；选择模式不隐藏 `⋯`，它常驻可点。
- 编辑页把 `.close-kBsL` 常显、`.icon-IS5D` 隐藏，标签删除叉直接可见。

## 卡片点击与长按选中

卡片点击完全交回站点原生行为：

- 单击卡片任意区域（`.permalink-Wc76` 铺满整卡）：走站点原生覆盖链接，直接打开书签链接；脚本不拦截、不改覆盖链接的尺寸与样式。
- 长按卡片约 500ms（触屏或桌面鼠标左键，位移 ≤ 10px）：对卡片内原生选择复选框 `.select-BIuO input[type="checkbox"]` 调用 `click()`，切换选中并进入站点自己的 `.selectModeEnabled-RiCw` 选择模式，可继续长按其他卡片多选。
- 长按起点落在 `⋯` 按钮区域、原生选择框 `.select-BIuO`、标签区 `.description-G1ZJ .tags-J0JZ`、操作栏或表单控件上时不触发长按选中。
- 长按期间手指/鼠标移动超过 10px 视为滚动/拖动，取消计时；多指触摸、`touchend`、`touchcancel`、鼠标抬起（`pointerup`）和 `dragstart` 也会取消；边界场景下窗口失焦同样取消鼠标长按。
- 长按触发选中后，随后的那次 `click` 在捕获阶段被吞掉，避免同时打开书签链接；`contextmenu` 在长按期间被阻止，压住安卓长按链接预览/文本选择。
- 触屏媒体查询下给卡片关掉 `-webkit-touch-callout` 与 `user-select`，避免 iOS 长按弹出系统菜单或选中文本，干扰选中手势。

## 卡片 DOM 树

站点 class 是构建产物；节点显隐/额外分支会随视图和卡片设置变化，下面是当前版本的关键层级与职责：

```text
div.masonry-Z6Qr.hide-*.button-*              列表容器：hide-excerpt / hide-highlights / hide-note /
                                              hide-tags / hide-title / hide-info 控制区块显隐；
                                              button-new_tab / button-edit / button-select /
                                              button-remove 等控制悬停操作
└─ div.item-K3tx[style="grid-row-end: span N"] 网格/列表外层，控制跨行
   └─ article.element-DxJD[role="listitem"][data-id][draggable="true"]
      │  状态类：.checked-JJLX 选中、.selectModeEnabled-RiCw 选择模式
      │  布局类：masonry-hCrE（瀑布流）/ grid-fBOX（网格）
      │  脚本伪元素：::after 为卡片右下角 ⋯ 按钮
      ├─ picture.wrap-Qx8h.masonry-svdT[role="img"]
      │  └─ img.image-LAVC                     缩略图
      ├─ div.about-X3Q4
      │  ├─ div.title-yyxF                     标题
      │  ├─ div.description-G1ZJ               描述区
      │  │  ├─ div.note-hi1A                   备注（可含 p；随设置可能隐藏）
      │  │  ├─ div.excerpt-ddEH                摘要（随设置可能隐藏）
      │  │  ├─ div.highlights-EOy7             高亮（随设置可能隐藏）
      │  │  └─ div.tags-J0JZ > a               标签链接：站点官方链接（随设置可能隐藏）
      │  └─ div.info-drai.info-H63s            底部详情区：右侧留 52px
      │     ├─ section[data-inline="true"] > span.icon-VKRw > svg > use
      │     ├─ section                          域名
      │     └─ section                          日期
      ├─ div.actions-wrq5.actions-iba3         原生操作栏：脚本整体隐藏
      │  └─ a/div.button-dQdc[data-button="..."]
      │     // current_tab / new_tab / preview / web / copy / ask / important / tags / edit / remove
      ├─ label.select-BIuO[title="选择"]
      │  └─ input[type="checkbox"][readonly]   原生选择框：长按卡片时脚本触发它切换选中
      └─ a.permalink-Wc76.superLink-lGgz[href] 站点覆盖链接：铺满整卡，原样保留用于打开书签链接
```

- `.masonry-Z6Qr` 的 `hide-*` 类通过 `display: none` 隐藏对应区块：`hide-excerpt` → `.excerpt-ddEH`、`hide-highlights` → `.highlights-EOy7`、`hide-note` → `.note-hi1A`、`hide-tags` → `.tags-J0JZ`、`hide-title` → `.title-yyxF`、`hide-info` → `.info-H63s`；`button-*` 类控制悬停时显示的操作按钮。
- `.about-X3Q4` 内节点的重渲染会重建整块内容，所以 `⋯` 不插在这里，只挂在 `article` 的伪元素上。
- `.permalink-Wc76` 保持站点原生铺满整卡，脚本不改它的尺寸与样式，单击卡片直接由它打开书签链接；只有卡片右下角 `⋯` 区域被捕获阶段拦截并走 `[data-button="edit"]`。

## 选择器契约

站点 class 是构建产物，改版时先核对：

| 契约 | 用途 |
| --- | --- |
| `article.element-DxJD` | 书签卡片/列表行（`grid` 或 `flex` 两种布局）；`::after` 是卡片右下角 `⋯` 的挂载点 |
| `.actions-iba3` | 操作栏容器；整体隐藏 |
| `.permalink-Wc76` | 书签卡片覆盖链接；保持站点原样铺满整卡，负责单击打开书签链接 |
| `.about-X3Q4` | 文字块容器 |
| `.title-yyxF` | 卡片标题 |
| `.description-G1ZJ` | 描述区（备注/摘要/高亮） |
| `.info-drai.info-H63s` | 卡片底部详情区；右侧留 52px 避免被 `⋯` 压住 |
| `.description-G1ZJ .tags-J0JZ` | 描述下的标签区；长按不触发选中，点击走站点官方标签操作 |
| `[data-button="edit"]` | 站点原生编辑入口；点 `⋯` 时脚本触发它 |
| `.selectModeEnabled-RiCw` | 选择模式标记；脚本不隐藏 `⋯` |
| `.select-BIuO input[type="checkbox"]` | 卡片原生选择复选框；触屏长按卡片时脚本触发它切换选中 |
| `.checked-JJLX` | 卡片选中状态类 |
| `.token-IUgz` / `.close-kBsL` / `.icon-IS5D` | 标签块及其删除叉 |
| `[data-rbd-drag-handle-draggable-id]` | 侧栏收藏夹行（rbd 拖拽把手），长按拖拽只认它 |
| `.superLink-lGgz` | 铺满整行的透明 `<a>` 点击覆盖层；真实触摸落点，不能当交互控件排除 |
| `.expand-Wpo0` | 收藏夹行的展开箭头，触发站点自己的展开/收起 |
| `collapsed-*` / `expanded-*` | 行有子收藏夹时的状态类；只有这种行才把选中后的点击改成展开 |
| `[data-rbd-draggable-id][style*="position: fixed"]` | rbd 抬起后的拖拽克隆，用来判断已进入 `DRAGGING` |

## 侧栏收藏夹长按拖拽的抖动容错

收藏夹的排序/嵌套由站点自带的 react-beautiful-dnd（rbd）触摸传感器驱动：`touchstart` 后等 120ms 进入 `DRAGGING`，但**等待期间收到任意一次 `touchmove` 就按「用户想滚动」取消**。手机上手指几乎不可能 120ms 一动不动，实测 60ms 时抖 3px 就再也拖不起来。

脚本不改 rbd，也不接管拖拽，只补这一段等待窗口：

- 触摸起点在收藏夹行上（包括铺满整行的 `<a class="superLink">` 覆盖层）时记下起点；行内的 `⋯` 菜单、表单控件、可编辑元素仍走普通触摸。rbd 自己只拦表单/媒体元素，不拦 `<a>`；真实手指基本都落在覆盖层上，把它当交互控件排除会让整段拖拽增强完全不生效。
- 等待窗口内累计位移 ≤ 8px：在 `document` 捕获阶段 `stopPropagation()` 掉 `touchmove`，rbd 收不到取消信号，它自己的 120ms 定时器照常把行抬起来。
- **不调用 `preventDefault`**：是否开始原生滚动仍由浏览器判断，侧栏的正常滚动不受影响。
- 位移 > 8px：视为确实要滚动，立即放行，rbd 照常取消。
- 已经抬起（出现 `position: fixed` 的拖拽克隆）或等待超过 250ms：放行，后续移动交给 rbd 跟手；250ms 是克隆判断失效时的兜底。
- 多指触摸、`touchend`、`touchcancel` 都会清空等待状态。
- 给行加 `-webkit-touch-callout: none; user-select: none`，避免 iOS 长按弹出文字选择/系统菜单。

监听与样式对所有屏幕宽度和设备生效。

### 虚拟列表抬起后事件目标被移除

收藏夹树是 rbd 的虚拟列表：长按抬起时它会把原行节点替换成拖拽克隆，原节点脱离文档。浏览器后续的 `touchmove` / `touchend` 仍以原节点为目标，事件不再冒泡到 `window`，rbd 挂在 `window` 上的监听收不到，表现为「第一次长按抬不起来」。

脚本在 `touchstart` 时给实际触摸目标挂 `touchmove` / `touchend` / `touchcancel`（`passive: false`）：

- 事件触发时目标还在文档里：正常冒泡，rbd 自己收得到，脚本不重复转发。
- 目标已被移除：先确认确实出现了拖拽克隆（`position: fixed`），再 `preventDefault()` 并把事件转发到 `document`（会继续冒泡到页面 `window`），rbd 的 `window` 监听继续收到移动/结束信号；转发时阻止原生滚动和拖拽后的 click。节点只是因列表重渲染被替换、并没有真正拖拽时，不转发也不吞点击。
- 转发事件带 `nsfwRdForwarded` 标记，脚本自己的捕获监听会跳过它，避免重复处理。
- `touchend` / `touchcancel` 或下一次落在收藏夹行上的 `touchstart` 时清掉桥接，避免残留监听。

### 拖拽时冻结侧栏滚动

rbd 在指针进入滚动容器边缘 25% 后会自动滚动，并且会随时间加速（实测 800ms 滚了 200+ px）。手机侧栏可视高度小，拖到边缘时列表容易被带着跑，落点很难控制；虚拟列表在滚动中还会回收行。

脚本在触摸收藏夹行时给最近的滚动容器（`.tree-iRkm`）挂一个 `scroll` 监听，把 `scrollTop` 钉回触摸开始时的位置：

- 长按拖拽期间列表不再自动滚动，落点稳定。
- 手指位移超过 8px 视为滚动意图，立刻移除监听，原生滚动照常接管。
- `touchend` / `touchcancel` / 清理时移除监听。
- 要拖到屏幕外的位置，先滚动到目标附近再开始拖；拖拽过程中不再自动滚动。

监听与样式一起安装，不限屏幕宽度或设备。

### 选中收藏夹后点图标/标题展开

侧栏行表面是一层铺满整行的透明 `<a class="superLink">`，正常点击是导航。脚本拦截**当前已选中的收藏夹**在行表面的点击：

- 用行内 `<a href>` 的 `pathname` 与 `location.pathname` 判断是否选中；只有选中的行才改行为。
- 行内有 `collapsed-` / `expanded-` 状态（说明有子收藏夹）且存在 `.expand-Wpo0` 时，阻止导航，并模拟完整的 `mousedown` → `mouseup` → `click` 去触发站点自己的展开/收起。
- `⋯` 菜单、表单控件、没有子收藏夹的行不拦截，保持原导航。
- 站点的展开箭头不响应裸 `click()`，所以必须补 mousedown/mouseup；模拟的 mousedown 在 `document` 冒泡阶段截住，避免继续冒泡到 `window` 触发 rbd 的鼠标拖拽。

## 已知取舍

- 卡片上只保留右下角 `⋯` 一个操作入口，点击直接进入编辑，不再平铺操作按钮。
- 单击卡片任何区域都打开书签链接；选中可靠长按卡片（触屏或桌面鼠标左键）或点左上角原生选择框。
- 依赖站点操作栏里仍渲染 `[data-button="edit"]`；站点若改按钮名或结构，`⋯` 点击会失效，需要同步选择器。
- `⋯` 固定在卡片右下角（8px 内边距），点击命中区域与按钮的 36×28 尺寸和 8px 边距绑定；列表/卡片视图下会盖住底部详情区右侧，已给 `.info-drai.info-H63s` 右侧留 52px。
- 长按选定 500ms 阈值和 10px 位移容差（触摸与鼠标共用，与 `search-engines-jumper` 的长按容差一致）；长按期间会阻止 `contextmenu` 并关闭卡片文字选择，卡片内不能长按选文本。
- 与 `search-engines-jumper` 共存：两者都会在卡片图片/链接上识别长按；它长按后抑制 click 只吞真实事件（`isTrusted`），脚本合成的 `checkbox.click()` 能穿透完成选中，两边同时生效。
- 站点自己的悬停态在触屏上仍可能「粘住」一次，脚本不干预。
- 抖动容错依赖 rbd 抬起后克隆带 `position: fixed` 这一实现；rbd 若改成纯 `transform` 克隆，会退回到 250ms 超时放行，拖拽仍能开始，只是等待窗口内的容错变短。

## 侧栏曾经「两列只剩数字」

手机（约 293 CSS 宽）打开抽屉时收藏夹树被挤成两列、只剩数量，**不是本 handler 造成的**：`photoGrid.js` 把它当图库接管了（每行都有图标 `<img>`，行又都是内联绝对定位）。`hasThumbnail()` 现在先看图片的**渲染尺寸**（48px 下限），只有图片还没排版成 0×0 时才看 `naturalWidth`——收藏夹图标显示 20px 左右、原图却有 128/256px，早先并列判断 `naturalWidth` 时仍会误判。细节见 `docs/known-issues.md`。排查这类「某块布局突然被排成两列」时，先看元素有没有 `data-photo-grid` 和 `--pg-*` 内联变量。

## 验证

打开 https://app.raindrop.io/my/-1 （任意屏幕宽度都生效）。注意 raindrop 的 CSP 会拦掉调试 loader 的 `eval`，看不到效果时按 `docs/known-issues.md` 的「调试版刷新后没有新改动」改用 TM 本地文件跟踪。

1. 列表、卡片、瀑布流三种视图下，卡片上不再平铺 新标签页 / 编辑 / 删除；`⋯` 按钮常驻卡片右下角，卡片子节点刷新后仍在原位，不压住底部详情区内容。
2. 点 `⋯` 直接进入站点编辑（与点原生编辑按钮一致，不整页刷新），不改变卡片选中状态；进入选择模式后 `⋯` 仍在。
3. 单击卡片任意区域（含描述区、底部详情区、标题）：直接打开书签链接，不切换选中；点 `.description-G1ZJ .tags-J0JZ` 标签仍执行站点官方标签操作。
4. 触屏（真机或 DevTools 触摸模拟）长按卡片 500ms 不动：卡片切换选中并进入站点选择模式；继续长按其他卡片可多选；长按后松手不会同时打开链接或弹出系统菜单；长按期间手指移动超过 10px 不会触发选中，可正常滚动。桌面鼠标左键按住卡片 500ms 不动同样切换选中，长按后松手不打开链接；按住移动超过 10px 或触发卡片拖拽不会误选，右键仍保持原行为。
5. 长按起点在 `⋯`、左上角选择框、标签区或表单控件上不触发选中。
6. 标签编辑页的标签块带 ✕。
7. 窗口拉宽到 768px 以上：`style[data-nsfw-rd]` 仍在，卡片继续显示右下角 `⋯` 且操作栏保持隐藏。
8. 安卓 UA / 真机：手指按在收藏夹行中间（覆盖层上）长按约 0.2s 后出现拖拽克隆，按住时手指抖动 3–5px 不会取消；拖到另一行可排序或嵌套。必须用真实触摸验证，DevTools 里对内部节点派发合成事件会绕过覆盖层，测不出问题。
9. 快速上下滑动侧栏仍正常滚动，不会误触拖拽。
10. 点行尾 `⋯` 仍打开菜单，不进入拖拽。
11. 长按拖到侧栏顶部/底部边缘：列表不再自己滚动，落点稳定；先滚动到目标附近再拖可以跨屏排序。
12. 选中一个有子收藏夹的收藏夹，再次点它的图标/标题区域：展开/收起，URL 不变；点未选中的行仍然导航；点 `⋯` 仍打开菜单；没有子收藏夹的选中行仍然导航。
