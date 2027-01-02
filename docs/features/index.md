---
audience: [developer, agent]
---

# 功能总览


## 通用

- 自动取消静音: 视频元素初始音量设为 50%；
- 窄屏图库多列：按结构特征识别图库页，强制支持多列显示；

## PornHub

- 跳过年龄验证、替换标签栏图标、显示原始英文标题、补 GIF 链接、Video/GIF 搜索页互跳、切后台不暂停播放。
- [ ] 自动切换到英文站点。


## Imagefree（`imagefree.org` 及子域）

- 提示词框随内容长高（82–320px）、预览按图片原比例完整显示、标签栏显示生成中/成功/失败状态、支持从外站链接带入提示词。详见 [imagefree.md](./imagefree.md)。

## CreatePorn / CreateAIAsian

- 图片生成页的标签自动折叠;

## Venice / Grok

- 回答操作栏加 Imagefree 按钮：该回答的全部代码块各开一个后台 Imagefree 标签，没有代码块时用回答正文。详见 [chat-imagefree.md](./chat-imagefree.md)。
- Venice 对话代码块默认折叠成一行，点击展开/收起；保留站点语言标签与复制按钮。详见 [venice-code-fold.md](./venice-code-fold.md)。

## [思畅 AI](sichang.xyz)

- 接管官方「朗读」：按句分段请求、边下边播，官方播放器不出声；支持实时暂停/继续/跳转、已下载音频倍速、分段试听与单段/整条重生成。
- 输入区语音面板：读取官方输入框文字合成、记录最近结果、试听与下载 WAV、面板折叠。
- 会话增强：单条消息删除、会话克隆/合并、消息级 fork、手动添加提问/回答、在指定消息下方插入、打开/切换会话自动回顶。
- 信息增强：生成图片的真实提示词、全部图片建议与分支模型、积分余额与模型消耗、官方 TTS 默认音色/语速；聊天图片点击查看大图；回答里多张 Markdown 图片并排显示、按宽度缩小。
- Imagefree：回答操作栏一键把代码块（没有代码时用回答正文）在后台打开到 Imagefree 生成器。
- 详情见 [sichang.md](./sichang.md)。

## [Raindrop.io](app.raindrop.io)

- 书签卡片操作收成右下角常驻 `⋯`，点击直接进入编辑（所有屏幕宽度生效）；
- 单击卡片打开书签链接；触屏或桌面鼠标长按卡片切换原生选中（多选）；`⋯` 常驻卡片右下角、点击进入编辑；
- 给侧栏收藏夹的拖拽管理添加触屏支持；

## 知乎

- 移除页头私信未读数字与标签栏标题中的私信条数前缀，保留私信入口。详见 [zhihu.md](./zhihu.md)。

## 其余站点

- Elite Babes、Hot Naked Women、HD Porn Pictures、PornPics 等由通用图库增强处理（命中结构特征时）；NSFW.xxx、rule34、Anacams 帖子页等默认只走通用 `<video>` 增强。

## Musedam（`musedam.cc`）

- 视频自动播放（通用 `<video>` 增强的一部分）。

## Tekjam（`www.tekjam.com/album/*`）

- 相册页恢复移动端视图切换；图片响应式多列瀑布流;

## GreasyFork / SleazyFork

- 两个站点页面互链。

实现细节见各功能文档，文件职责见 [architecture.md](../architecture.md)。