---
audience: [developer, agent]
---

# Raindrop.io 书签管理增强

`src/handlers/raindrop.js`，只处理 `app.raindrop.io`，对所有屏幕宽度和设备生效：注入一段 `<style>`，并绑定点击/触摸监听。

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

## 做法：操作收成卡片右上角 ⋯，点击弹出站点右键菜单

卡片不再平铺书签操作按钮：整个 `.actions-iba3` 隐藏，`⋯` 由卡片自身 `article.element-DxJD::after` 伪元素生成，固定在卡片右上角（`top/right: 8px`，36×28），不再按文字块 `.about-X3Q4` 的几何位置计算。点 `⋯` 向卡片内的 `.permalink-Wc76` 覆盖链接派发 `contextmenu`，弹出站点自己的 `.menu-wUeI` 右键菜单，复用完整书签操作。

- 伪元素挂在稳定的卡片容器上，不往 React 管理的 `.about-X3Q4` / `.actions-iba3` 里插节点，也不依赖 `ResizeObserver` / `MutationObserver`；卡片子节点重渲染不会让按钮消失或失位。
- `⋯` 点击事件目标是卡片 `article.element-DxJD` 本身。脚本在 `document` 捕获阶段委托：先按卡片内坐标确认点击落在右上角 36×28 按钮区域，再阻止冒泡到卡片铺满整行的 `.permalink-Wc76`，并向该覆盖链接派发带点击位置的 `contextmenu` 事件，让站点弹出自己的 `.menu-wUeI` 右键菜单，避免整页跳转丢状态。站点把右键处理绑在覆盖链接上，向卡片本身派发不会触发；菜单位置来自卡片 `mousedown` 的坐标，真实点击已先触发过 `mousedown`。
- 菜单已打开时再次点击 `⋯` 关闭菜单：站点会在按下阶段先关掉已打开菜单，所以脚本在 `pointerdown` 捕获阶段（旧环境退回 `mousedown`）记录按下瞬间菜单是否可见，`click` 时据此不再重新派发 `contextmenu`；若按下后菜单仍可见则补发 `Escape`。
- 站点打开菜单时会同步把焦点落到 `.permalink-Wc76`，触发卡片 `:focus-within` 强调色导致 `⋯` 变色；脚本在派发后立即让该链接失焦，菜单保持打开，按钮与卡片保持原色。
- `.about-X3Q4` 右侧留出 `52px`（`padding-inline-end`），避免列表视图里 `⋯` 压住标题/文案。
- 原生操作按钮节点仍留在 DOM 里，但操作栏整体被 `display: none !important` 隐藏；脚本只派发 `contextmenu` 事件，不写死按钮清单，也不改站点菜单自身的逻辑。
- `z-index: 1` 保证 `⋯` 压在铺满卡片的 `.permalink-Wc76` 之上；选择模式用 `.selectModeEnabled-RiCw .element-DxJD::after { display: none !important }` 让 `⋯` 一起让位。
- 编辑页把 `.close-kBsL` 常显、`.icon-IS5D` 隐藏，标签删除叉直接可见。

## 卡片点击分区域处理

单击卡片不再统一走 `.permalink-Wc76` 跳转，按区域分别处理：

- 点击底部来源/日期信息区 `.info-drai.info-H63s`：放行 `.permalink-Wc76` 覆盖链接的原生点击，打开书签链接。
- 点击描述下的标签区 `.description-G1ZJ .tags-J0JZ`：不拦截、不切换选中，放行站点官方标签链接操作。
- 点击标题 `.title-yyxF`：阻止默认跳转并调用卡片内原生 `[data-button="edit"]` 点击，打开编辑。
- 点击卡片其余区域：切换该卡片选中状态，可连续点击多张卡片多选。在捕获阶段阻止默认跳转，再对卡片内原生选择复选框 `.select-BIuO input[type="checkbox"]` 调用 `click()`，复用站点自己的选中类 `.checked-JJLX` 与选择模式 `.selectModeEnabled-RiCw`。
- 原生选择框/标签 `.select-BIuO` 的点击不拦截，交给站点自己切换，避免重复触发。
- `⋯` 按钮区域照旧弹出右键菜单，不改变选中状态；进入选择模式后站点与脚本样式一起隐藏 `⋯`。
- 覆盖链接占满整张卡片，信息/标题/按钮区域都按点击坐标与元素矩形判断，不依赖事件目标。
- 选中与标题区域不在 `mousedown` 上 `preventDefault()`（否则卡片原生拖拽失效）：脚本记录按下区域，在覆盖链接 `focusin` 时同步失焦，避免触发卡片 `:focus-within` 强调色闪烁，`mouseup` 清理状态；底部信息区保留链接原生聚焦行为。

## 卡片 DOM 树

站点 class 是构建产物；节点显隐/额外分支会随视图和卡片设置变化，下面是当前版本的关键层级与职责：

```text
div.item-K3tx[style="grid-row-end: span N"]      网格/列表外层，控制跨行
└─ article.element-DxJD[role="listitem"][data-id][draggable="true"]
   │  状态类：.checked-JJLX 选中、.selectModeEnabled-RiCw 选择模式
   │  脚本伪元素：::after 为卡片右上角 ⋯ 按钮
   ├─ picture.wrap-Qx8h.masonry-svdT[role="img"]
   │  └─ img.image-LAVC                          缩略图
   ├─ div.about-X3Q4
   │  ├─ div.title-yyxF                         标题：点击打开编辑
   │  ├─ div.description-G1ZJ
   │  │  ├─ div.excerpt-ddEH                    摘要（随站点设置可能隐藏）
   │  │  └─ div.tags-J0JZ > a                  标签链接：点击放行官方操作（随设置可能隐藏）
   │  └─ div.info-drai.info-H63s                底部信息区：点击打开链接
   │     ├─ section[data-inline="true"] > span.icon-VKRw > svg > use
   │     ├─ section                             域名
   │     └─ section                             日期
   ├─ div.actions-wrq5.actions-iba3             原生操作栏：脚本整体隐藏
   │  └─ a/div.button-dQdc[data-button="..."]
   │     // current_tab / new_tab / preview / web / copy / ask / important / tags / edit / remove
   ├─ label.select-BIuO[title="选择"]
   │  └─ input[type="checkbox"][readonly]       原生选择框：点击切换选中
   └─ a.permalink-Wc76.superLink-lGgz[href]     铺满整卡的覆盖链接：按点击区域分流
```

- `.about-X3Q4` 内节点的重渲染会重建整块内容，所以 `⋯` 不插在这里，只挂在 `article` 的伪元素上。
- `.permalink-Wc76` 覆盖整张卡片；点击坐标先按 `.title-yyxF` / `.info-drai.info-H63s` / `⋯` 按钮区域判断，其余区域切换 `.select-BIuO input` 选中。
- `⋯` 的 `contextmenu` 绑定在 `.permalink-Wc76`，右键菜单本身渲染在 `.menu-wUeI`。

## 选择器契约

站点 class 是构建产物，改版时先核对：

| 契约 | 用途 |
| --- | --- |
| `article.element-DxJD` | 书签卡片/列表行（`grid` 或 `flex` 两种布局）；`::after` 是卡片右上角 `⋯` 的挂载点 |
| `.actions-iba3` | 操作栏容器；整体隐藏 |
| `.menu-wUeI` | 站点右键菜单容器；点击 `⋯` 派发 `contextmenu` 后弹出，脚本按可见性判断开关并用 `Escape` 关闭 |
| `.permalink-Wc76` | 书签卡片铺满整行的覆盖链接；站点右键菜单的 `contextmenu` 绑定目标，脚本向它派发事件 |
| `.about-X3Q4` | 文字块，右侧留 52px 避免被 `⋯` 压住 |
| `.title-yyxF` | 卡片标题；点击打开编辑 |
| `.info-drai.info-H63s` | 卡片底部来源/日期信息区；点击打开书签链接 |
| `.description-G1ZJ .tags-J0JZ` | 描述下的标签区；点击放行站点官方标签操作 |
| `[data-button="edit"]` | 站点原生编辑入口；标题点击时脚本触发它 |
| `.selectModeEnabled-RiCw` | 选择模式标记，隐藏卡片 `::after` 的 `⋯` |
| `.select-BIuO input[type="checkbox"]` | 卡片原生选择复选框；点击卡片时脚本触发它切换选中 |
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

- 卡片上只保留右上角 `⋯` 一个入口，操作统一从站点右键菜单里选择，不再直接平铺在卡片上。
- 点击卡片其余区域改为选中，不再直接打开书签链接；打开链接走底部信息区，编辑走标题，其余操作走 `⋯` 菜单。
- 依赖站点仍把右键菜单绑定在卡片的 `contextmenu` 事件上；站点若改事件入口或菜单容器，`⋯` 会打不开菜单，需要同步核对。
- `⋯` 固定在卡片右上角（8px 内边距），卡片/瀑布流视图会覆盖在图片右上角；点击命中区域与按钮的 36×28 尺寸和 8px 边距绑定。
- `.about-X3Q4` 右侧固定留 52px，极窄卡片下标题可用宽度会相应减少。
- 站点自己的悬停态在触屏上仍可能「粘住」一次，脚本不干预。
- 抖动容错依赖 rbd 抬起后克隆带 `position: fixed` 这一实现；rbd 若改成纯 `transform` 克隆，会退回到 250ms 超时放行，拖拽仍能开始，只是等待窗口内的容错变短。

## 侧栏曾经「两列只剩数字」

手机（约 293 CSS 宽）打开抽屉时收藏夹树被挤成两列、只剩数量，**不是本 handler 造成的**：`photoGrid.js` 把它当图库接管了（每行都有图标 `<img>`，行又都是内联绝对定位）。`hasThumbnail()` 现在先看图片的**渲染尺寸**（48px 下限），只有图片还没排版成 0×0 时才看 `naturalWidth`——收藏夹图标显示 20px 左右、原图却有 128/256px，早先并列判断 `naturalWidth` 时仍会误判。细节见 `docs/known-issues.md`。排查这类「某块布局突然被排成两列」时，先看元素有没有 `data-photo-grid` 和 `--pg-*` 内联变量。

## 验证

打开 https://app.raindrop.io/my/-1 （任意屏幕宽度都生效）。注意 raindrop 的 CSP 会拦掉调试 loader 的 `eval`，看不到效果时按 `docs/known-issues.md` 的「调试版刷新后没有新改动」改用 TM 本地文件跟踪。

1. 列表、卡片、瀑布流三种视图下，卡片上不再平铺 新标签页 / 编辑 / 删除；`⋯` 按钮固定在卡片右上角，卡片子节点刷新后仍在原位，不压住标题/文案。
2. 点 `⋯` 在卡片上弹出站点右键菜单 `.menu-wUeI`，按钮与卡片保持原色不变色，菜单内的操作可正常执行，不整页刷新；菜单打开时再次点 `⋯` 关闭菜单；点 `⋯` 不改变卡片选中状态。
3. 点卡片非 `⋯`、非底部信息区、非标题区域：卡片切换选中且 URL 不变、不出现全屏或强调色闪烁；可连续多选；再次点击取消选中；进入选择模式后 `⋯` 随操作栏一起消失；点左上角原生选择框只切换一次；卡片原生拖拽仍可用。
4. 点卡片底部 `.info-drai.info-H63s` 信息区：打开书签链接；点标题 `.title-yyxF`：打开站点编辑入口；点 `.description-G1ZJ .tags-J0JZ` 标签：执行站点官方标签操作且不切换选中。
5. 标签编辑页的标签块带 ✕。
6. 窗口拉宽到 768px 以上：`style[data-nsfw-rd]` 仍在，卡片继续显示 `⋯` 且操作栏保持隐藏。
7. 安卓 UA / 真机：手指按在收藏夹行中间（覆盖层上）长按约 0.2s 后出现拖拽克隆，按住时手指抖动 3–5px 不会取消；拖到另一行可排序或嵌套。必须用真实触摸验证，DevTools 里对内部节点派发合成事件会绕过覆盖层，测不出问题。
8. 快速上下滑动侧栏仍正常滚动，不会误触拖拽。
9. 点行尾 `⋯` 仍打开菜单，不进入拖拽。
10. 长按拖到侧栏顶部/底部边缘：列表不再自己滚动，落点稳定；先滚动到目标附近再拖可以跨屏排序。
11. 选中一个有子收藏夹的收藏夹，再次点它的图标/标题区域：展开/收起，URL 不变；点未选中的行仍然导航；点 `⋯` 仍打开菜单；没有子收藏夹的选中行仍然导航。
