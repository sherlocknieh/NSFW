# 惯用词索引（查找锚点）

改功能前先用这一页把「用户说的词」翻译成代码里的稳定锚点，再去 `src/` 里搜。这里只记**能 grep 到的名字**（类名、`data-*`、函数、文案、常量），不记行号，避免改一行就过期。

搜索方式：拿到锚点后直接 `rg -n "锚点" src`。多个词命中时，先看下文的分工表。下面表格里的文件名均指 `src/handlers/sichang/` 下的模块；`index.js` 是该 handler 的装配入口。

## 1. 用户意图 → 锚点

### 面板与语音合成

| 用户说 | 锚点（优先搜这个） | 位置 |
| --- | --- | --- |
| 面板 / 语音合成面板 | `createPanel`、`PANEL_ID`（`sichang-tts-capture`）、`PANEL_CSS` | `panel.js`、`constants.js`、`styles.js` |
| 面板标题「语音合成」 | `<span class="title">` | `panel.js` |
| 面板折叠 / 收起 / 展开 | `.fold`、`folded`、`FOLD_STORE_KEY`（`sichang-tts-folded`） | `panel.js`、`panel-layout.js` |
| 面板挂载位置 / 输入框上方 | `placePanel`、`findComposer`、`canMutate` | `panel-layout.js`、`official-page.js` |
| 面板不显示 / 被 React 清掉 | `onSettled`、`hasReactFiber`、`MutationObserver` | `hydration.js`、`panel-layout.js` |
| 音色下拉 | `.voice`、`VOICE_GROUPS`、`VOICE_LABELS`、`VOICE_STORE_KEY`（`sichang-tts-voice`） | `panel.js`、`voices.js`、`constants.js` |
| 音色短名（去掉「女声」） | `voiceName` | `voices.js` |
| 清空 / 清空语音 / 清空文本 | `.clear`、`.clearOptions`、`.clearVoice`、`.clearText`、`openClearOptions`、`hasClearableContent`、`syncClearEntry` | `panel.js`、`record-view.js`、`compose.js` |
| 播放倍速 / 1× / 2× | `.rateCycle`、`PLAYBACK_RATES`、`PLAYBACK_RATE_STORE_KEY`（`sichang-tts-playback-rate`） | `panel.js`、`index.js`、`constants.js` |
| 顶栏播放/暂停（有声音才出现） | `.playToggle`、`syncPlaybackBar`、`findPlayback` | `panel.js`、`playback-bar.js` |
| 生成语音按钮 / 合成入口 | `data-sichang-go`、`COMPOSE_BUTTON_LABEL`（`合成语音`）、`ensureGoButton`、`syncGoButton` | `compose.js`、`constants.js` |
| 暂停合成 / 继续合成 | `submitCompose`、`synthesisPaused`、`toggleSynthesisPause` | `compose.js`、`synthesis.js` |
| 输入框读写 / 选中文字 | `bindInput`、`getInputText`、`setInputText`、`setNativeValue` | `compose.js`、`official-page.js` |
| 播放时输入框自动跟随 | `mirrorPlayingText`、`hasPendingInput`、`inputTyping` | `index.js` |

### 记录列表（面板里的每一条）

| 用户说 | 锚点（优先搜这个） | 位置 |
| --- | --- | --- |
| 记录 / 条目 / 列表行 | `.item`、`beginRecord`、`host.records`、`MAX_RECORDS` | `record-view.js`、`index.js`、`constants.js` |
| 记录头 | `.itemHead`、`record.head` | `record-view.js`、`styles.js` |
| **下载按钮** | **`.itemDownload`**、`downloadRecord`、`ICONS.download` | `record-view.js`、`icons.js` |
| 下载文件名 | `link.download`、`sichang-tts-${...}.wav` | `record-view.js` |
| 删除整条记录 | `.itemDelete`、`removeRecord`、`ICONS.close` | `record-view.js` |
| 折叠 / 展开分段 | `.itemCaret`、`setRecordFold`、`toggleRecordFold`、`aria-expanded` | `record-view.js` |
| 共几段 | `.segCount`、`[共N段]` | `record-view.js` |
| 记录时长 / 捕获中 | `.dur`、`updateRecordTime`、`resetRecordTime`、`capturing` | `record-view.js`、`segments.js` |
| 记录摘要 / 预览文字 | `.txt`、`refreshRecordText`、`previewText` | `record-view.js`、`segments.js`、`text.js` |
| 选中整条 / 选中高亮 | `selected`、`applySelection`、`selectRecord` | `index.js`、`styles.js` |
| 整条播放 | `.itemPlay`、`toggleRecordPlayback`、`syncRecordPlayButton` | `record-view.js`、`chain.js` |
| **整条重生成** | **`.itemRegen`**、`regenerateRecord`、`syncRecordRegenButton` | `record-view.js`、`regenerate.js` |

### 分段行

| 用户说 | 锚点（优先搜这个） | 位置 |
| --- | --- | --- |
| 分段 / 段 / segment | `.seg`、`.segBox`、`.segList`、`createSegment` | `record-view.js`、`styles.js` |
| 段号 | `.idx`、`renumberSegments` | `record-view.js`、`segments.js` |
| 段音色标签 | `.segVoice`、`setSegmentVoice`、`segment.voiceEl` | `segments.js` |
| 段预览文字 | `.segText`、`setSegmentLabel` | `segments.js` |
| 段时长 / 已播/总长 | `.segDur`、`updateSegmentTime`、`idleSegmentTime`、`formatSegmentDuration` | `segments.js`、`text.js` |
| 段内进度条 | `.segBar`、`.fill`、`showProgress` | `record-view.js`、`styles.js`、`segments.js` |
| 播放本段 / 暂停本段 | `.segAction`、`syncSegmentPlayState`、`playbackModeFor` | `segments.js` |
| **单段重生成** | **`.segRegen`**、`regenerateSegment`、`flashSegmentRegenButton` | `record-view.js`、`regenerate.js` |
| **单段下载** | **`.segDownload`**、`downloadSegment`、`ICONS.download` | `record-view.js`、`styles.js` |
| 删除这一段 | `.segDelete`、`deleteSegment` | `record-view.js` |
| 分段状态（待合成/失败） | `setSegmentState`、`data-state`、`pending`/`active`/`done`/`failed`/`skipped` | `segments.js` |
| 等待下一段 | `waitingFor`、`ICONS.waiting`、`advanceChain` | `chain.js`、`segments.js` |

### 播放通道

| 用户说 | 锚点（优先搜这个） | 位置 |
| --- | --- | --- |
| 顺序播放 / 自动接下一段 | `createChain`、`playChainSegment`、`advanceChain`、`record.chain` | `chain.js` |
| 实时时间线 / 边下边播 | `createTimeline`、`rescheduleTimeline`、`record.session`、`record.timelineTicker` | `timeline.js` |
| 暂停 / 继续 / 停止播放 | `pauseChain`、`resumeChain`、`stopChain`、`pauseTimeline`、`resumeTimeline`、`stopTimeline` | `chain.js`、`timeline.js` |
| 拖动进度 / 跳转 | `seekSegment`、`seekTimeline`、`rescheduleTimeline` | `chain.js`、`timeline.js` |
| 从时间线切到分段播放 | `switchToChainAt` | `chain.js` |
| 当前播放位置 | `livePosition`、`segmentSpans`、`segmentAt` | `timeline.js`、`segments.js` |
| 两路声音冲突 / 串音 | `stopOtherChains`、`stopActive`、`activeAudio`、`activeTimeline` | `chain.js`、`index.js` |

### 官方页面接入

| 用户说 | 锚点（优先搜这个） | 位置 |
| --- | --- | --- |
| 官方删除按钮 / 删除消息菜单 | `OFFICIAL_MESSAGE_DELETE_SELECTOR`、`.sichang-delete-menu`、`data-sichang-delete-mode` | `constants.js`、`delete-message.js` |
| 删除本条 / 删除后续 / 最后一条直接走官方 | `删除本条`、`删除后续`、`officialDeleteButtons`、`passthrough` | `delete-message.js`、`logic/message-delete.md` |
| 克隆会话 | `data-sichang-clone`、`CLONE_BUTTON_LABEL`（`克隆会话`）、`CLONE_TITLE_SUFFIX`（`（副本）`）、`cloneTitle` | `clone-conversation.js`、`constants.js` |
| 合并会话 / 把当前会话追加到另一条 | `data-sichang-merge`、`MERGE_BUTTON_LABEL`（`合并会话`）、`data-sichang-merge-dialog`、`data-sichang-merge-id`、`mergeIntoConversation`、`rollbackMerge` | `merge-conversation.js`、`constants.js` |
| 添加消息气泡 / 加号 | `data-sichang-add-bubble`、`ADD_BUBBLE_BUTTON_LABEL`、`.sichang-add-menu`、`data-sichang-add-role`、`data-sichang-add-duplicate`、`data-sichang-add-other` | `add-bubble.js`、`constants.js` |
| 输入区图片 / 待发送图片 / 图片加到气泡 | `composerAttachments`、`pendingImages`、`withImages`、`releaseImages`、`UPLOAD_MEDIA_PATH` | `official-page.js`、`add-bubble.js` |
| 在下方插入消息 / 复刻此消息 | `data-sichang-insert-bubble`、`INSERT_BUBBLE_BUTTON_LABEL`、`在下方插入提问/回答`、`在下方复刻此消息`、`duplicateTargetMessage`、`messageAt` | `add-bubble.js`、`constants.js` |
| 在下方插入其它消息 / 选其它会话的消息 | `data-sichang-add-other`、`insertOtherMessage`、`pickMessage`、`.sichang-picker-dialog`、`data-sichang-picker-cid`、`data-sichang-picker-message` | `add-bubble.js`、`message-picker.js` |
| 复刻 / fork | `data-sichang-fork`、`FORK_BUTTON_LABEL`（`复刻到这条消息`） | `fork-message.js`、`constants.js` |
| Imagefree / 在 Imagefree 中打开回答 / 代码块转提示词 | `data-sichang-imagefree`、`IMAGEFREE_BUTTON_LABEL`（`在 Imagefree 中打开这条回答`）、`promptsOf`、`buildImagefreePromptUrl` | `imagefree.js`、`constants.js` |
| 生成图片提示词 / 转写提示词 / 图片模型 | `CHAT_IMAGE_PATH`（`/api/chat/image`）、`GENERATED_IMAGE_SELECTOR`、`IMAGE_MODEL_STORE_KEY`、`createImagePrompt`、`data-sichang-image-prompt` | `image-prompt.js`、`constants.js` |
| 图片建议 / 自动建议 / 自拍 / 改图 | `createMessageInsights`、`collectSuggestions`、`data-sichang-image-suggestions`、`sis-head` | `message-insights.js` |
| 多图排列 / 图片并排 / 回答里图片挤一起 | `markMediaRows`、`data-sichang-media-row`、`data-sichang-media-cell`、`MEDIA_CSS` | `add-bubble.js` |
| 点击查看大图 / 放大图片 / 灯箱 / 上一张下一张 / 滑动切换 | `createImageViewer`、`data-sichang-image-viewer`、`.sichang-image-viewer`、`.sichang-image-viewer-prev`、`.sichang-image-viewer-next`、`stepImage`、`SWIPE_THRESHOLD`、`onPointerDown` | `image-viewer.js` |
| 分支模型 / 1/2 变体模型 | `variantInfo`、`data-sichang-variant-model`、`fiberMessage` | `message-insights.js`、`official-page.js` |
| 积分 / 余额 / 模型消耗 | `.credits`、`createAccountStatus`、`BILLING_PATH`、`MODELS_PATH`、`creditCost` | `account-status.js`、`panel.js`、`constants.js` |
| 对话代码块折叠、复制 / 展开代码 / 默认一行 | `CHAT_CODE_BLOCK_SELECTOR`（`pre` + `.chat-status-panel`）、`CODE_ACTIONS_SELECTOR`、`CODE_COPY_SELECTOR`、`CODE_FOLD_TOGGLE_SELECTOR`、`data-sichang-code-fold`、`sichang-code-collapsed`、`peekHeight`、`syncBlock` | `code-fold.js`、`constants.js` |
| 官方 TTS 偏好 / 默认音色 / 语速 | `createOfficialPrefs`、`PREFERENCES_PATH`、`host.synthesisRate` | `official-prefs.js`、`compose.js` |
| 操作中旋转箭头 | `data-sichang-busy`、`setBusyIcon`、`clearBusyIcons`、`ensureBusyIconStyle` | `busy-icon.js` |
| 官方顶栏定位 | `OFFICIAL_CHAT_HEADER_SELECTOR`（`div.h-14`）、`OFFICIAL_HEADER_HISTORY_SELECTOR`、`OFFICIAL_NEW_CHAT_SELECTOR` | `constants.js` |
| 打开会话自动跳转顶部 / 切换会话回顶 | `OFFICIAL_CHAT_SCROLL_VIEWPORT_SELECTOR`、`OFFICIAL_SIDEBAR_SELECTOR`、`createScrollTopOnOpen`、`findMessageScroller` | `scroll-top-on-open.js`、`constants.js` |
| 官方发送/附件按钮 | `OFFICIAL_SEND_SELECTOR`、`OFFICIAL_ATTACH_SELECTOR` | `constants.js` |
| 每条消息操作行锚点 | `OFFICIAL_COPY_SELECTOR`（`复制消息`/`Copy message`）、`actionRowOf`、`copyButtons` | `constants.js`、`fork-message.js`、`add-bubble.js` |
| 官方输入卡片 | `findComposer`、`textarea`、`composer.row`、`composer.send` | `official-page.js` |
| 输入区待发送图片 | `composerAttachments`、`pendingImages`、`pendingImageCount`、`UPLOAD_MEDIA_PATH`、`removePending` | `official-page.js`、`add-bubble.js` |
| 官方 React context | `officialContext`、`upsertConversation`、`__reactFiber$` | `official-page.js`、`delete-message.js` |
| 水合门禁 | `canMutate`、`onSettled`、`hasReactFiber`、`FALLBACK_MS` | `hydration.js` |

### 会话接口与复制

| 用户说 | 锚点（优先搜这个） | 位置 |
| --- | --- | --- |
| 会话 ID / 当前会话 | `readConversationId`、`CHAT_PATH_RE`（`/chat/conv__...`） | `conversation-api.js` |
| 读会话 / 读消息 | `loadConversation`、`CONVERSATION_MESSAGE_PAGE_SIZE` | `conversation-api.js` |
| 云端会话列表 / 合并弹窗列表 | `listConversations`、`loadConversationsByScope`、`CONVERSATION_LIST_PAGE_SIZE` | `conversation-api.js` |
| 新建会话 | `createConversation` | `conversation-api.js` |
| 删除会话 | `deleteConversation` | `conversation-api.js` |
| 导入消息 / import | `importMessages`、`toImportMessage`、`CONVERSATION_IMPORT_BATCH`、`CONVERSATION_IMPORT_MAX_MESSAGES`、`CONVERSATION_IMPORT_MAX_CHARS` | `conversation-api.js`、`constants.js` |
| 复制消息正文 | `copyMessageText`、`messageText`、`EMPTY_MESSAGE_TEXT`、`validateCopyMessages` | `conversation-copy.js` |
| 图片/附件转 Markdown | `messageMediaMarkdown`、`mediaItemsOf`、`MEDIA_FIELDS` | `conversation-copy.js` |
| 新消息 ID / 序号 | `newId`、`nextSeq`、`conversationOwner` | `conversation-api.js` |
| 删除失败自动备份 | `sichang-message-backup-`、`link.download` | `delete-message.js`、`add-bubble.js` |
| 接口错误提示 | `errorMessage`、`requestJson` | `conversation-api.js` |

### 音频与文本

| 用户说 | 锚点（优先搜这个） | 位置 |
| --- | --- | --- |
| TTS 接口 / 朗读请求 | `TTS_PATH`（`/api/tts`）、`SEGMENT_HEADER`（`X-Sichang-Segment`） | `constants.js`、`synthesis.js` |
| 流式接管 fetch | `pageWindow.fetch`、`createSynthesis`、`startSession` | `synthesis.js` |
| 分段规则 / 160 字 | `MAX_SEGMENT_CHARS`、`splitText`、`splitInHalf`、`MAX_ATTEMPTS` | `constants.js`、`text.js`、`synthesis.js` |
| 链接 / 图片跳过 / 网址不朗读 | `cleanSpeechText` | `text.js`、`synthesis.js`、`compose.js`、`regenerate.js` |
| 首段起播等待 | `MIN_START_SECONDS`、`flushPending`、`schedulePcm` | `constants.js`、`timeline.js` |
| PCM / WAV / 拼接 | `pcmToWav`、`pcmToSamples`、`joinedPcm`、`DEFAULT_SAMPLE_RATE` | `audio.js`、`constants.js` |
| 重生成单段请求 | `requestSegmentAudio`、`tts.js`、`regenerateSegment` | `tts.js`、`regenerate.js` |
| 时长/预览格式化 | `formatDuration`、`formatSegmentDuration`、`previewText` | `text.js` |
| 音频内存上限 | `MAX_PCM_BYTES`、`record.bytes` | `constants.js`、`timeline.js` |
| 图标 | `ICONS`、`SEGMENT_ICONS` | `icons.js`、`segments.js` |

## 2. 面板 DOM 类名速查

都在 Shadow DOM 里，样式见 `styles.js`。

```text
.panel                 面板根（折叠时加 .folded，无记录时加 .empty）
  .head                标题栏
    .fold              收起/展开按钮
    .title             「语音合成」
    .spacer
    .playToggle        顶栏播放/暂停（有声音才显示）
    .rateCycle         倍速按钮
    .voice             音色下拉
    .clear             清空按钮（有可清空内容才显示）
    .clearOptions      展开的清空选项容器
      .clearVoice / .clearText
  .body
    .list              记录列表
      .item            一条记录（.selected；折叠时 .folded）
        .itemHead
          .itemCaret   折叠箭头
          .segCount    共 N 段
          .txt         摘要
          .dur         时长 / 捕获中
          .itemDownload 下载整条 WAV
          .itemPlay    播放整条
          .itemRegen   整条重生成
          .itemDelete  删除整条
        .segList
          .segBox
            .seg       （.selected；.showProgress；[data-state]）
              .idx
              .segVoice
              .segText
              .segBar > .fill
              .segDur
              .segAction
              .segRegen
              .segDownload
              .segDelete
              .segAction  播放/暂停本段
              .segRegen   重生成这一段
              .segDelete  删除这一段
```

非 Shadow DOM 的独立菜单/按钮：

| 类名 / 属性 | 用途 | 位置 |
| --- | --- | --- |
| `.sichang-delete-menu` | 官方删除按钮弹出的二选一菜单 | `delete-message.js` |
| `.sichang-add-menu` | 加号/插入按钮弹出的角色菜单 | `add-bubble.js` |
| `.sichang-add-hint` | 菜单底部的「图片只会加到回答气泡」提示 | `add-bubble.js` |
| `.sichang-add-sep` | 插入菜单里角色项与「复刻/插入其它消息」的分隔线 | `add-bubble.js` |
| `.sichang-picker-dialog` / `.sichang-picker-panel` | 「在下方插入其它消息」的会话/消息选择弹窗 | `message-picker.js` |
| `.sichang-image-prompt` | 生成图**上方**的「图片提示词」说明（`.collapsed` 折叠两行） | `image-prompt.js` |
| `.sichang-image-prompt-model` | 说明行标题旁的图片模型标签 | `image-prompt.js` |
| `.sichang-image-viewer` | 全屏大图灯箱遮罩 | `image-viewer.js` |
| `.sichang-image-viewer-image` | 灯箱内按原图比例显示的大图 | `image-viewer.js` |
| `.sichang-image-viewer-close` | 灯箱右上角关闭按钮 | `image-viewer.js` |
| `.sichang-image-viewer-prev` / `.sichang-image-viewer-next` | 灯箱上一张 / 下一张按钮 | `image-viewer.js` |
| `.sichang-image-suggestions` | 助手消息末尾的「图片建议 N」块（`[data-open]` 控制展开） | `message-insights.js` |
| `.sichang-variant-model` | `1/2` 翻页组后的当前分支模型标签 | `message-insights.js` |
| `.credits` | 面板标题栏的积分位（`.low` 表示不足） | `panel.js`、`account-status.js` |
| `#sichang-add-media-style` | 约束 Markdown 里上传图/复刻生成图尺寸（最大 320×320） | `add-bubble.js` |
| `button[data-sichang-go]` | 官方输入行里的「生成语音」 | `compose.js` |
| `button[data-sichang-add-bubble]` | 输入行加号 | `add-bubble.js` |
| `button[data-sichang-add-other]` | 插入菜单项：在下方插入其它消息 | `add-bubble.js` |
| `button[data-sichang-insert-bubble]` | 每条消息下方的插入加号 | `add-bubble.js` |
| `button[data-sichang-clone]` | 顶栏「克隆会话」 | `clone-conversation.js` |
| `button[data-sichang-merge]` | 顶栏「合并会话」 | `merge-conversation.js` |
| `.sichang-merge-dialog` | 合并目标选择/确认弹窗（`[data-sichang-merge-id]` 是列表项） | `merge-conversation.js` |
| `button[data-sichang-fork]` | 每条消息的 fork | `fork-message.js` |
| `button[data-sichang-imagefree]` | 每条回答的 Imagefree 入口 | `imagefree.js` |
| `button[data-sichang-code-toggle]` | 代码块上方的「展开代码 / 收起代码」 | `code-fold.js` |
| `button[data-sichang-code-copy]` | 代码块上方的「复制」 | `code-fold.js` |
| `[data-sichang-code-actions]` | 代码块上方的操作行（复制 + 折叠） | `code-fold.js` |
| `[data-sichang-busy]` | 操作中按钮（旋转箭头） | `busy-icon.js` |

## 3. `data-*` 与存储键

| 名字 | 值 / 含义 |
| --- | --- |
| `data-sichang-go` | 生成语音按钮 |
| `data-sichang-add-bubble` | 输入行加号 |
| `data-sichang-insert-bubble` | 消息下方插入加号 |
| `data-sichang-add-menu` | 加号菜单容器 |
| `data-sichang-add-role` | 菜单项：`user` / `assistant` |
| `data-sichang-add-duplicate` | 菜单项：在下方复刻此消息 |
| `data-sichang-add-other` | 菜单项：在下方插入其它消息 |
| `data-sichang-picker-cid` | 选择弹窗里的会话列表项，值为会话 ID |
| `data-sichang-picker-message` | 选择弹窗里的消息列表项，值为消息下标 |
| `data-sichang-delete-menu` | 删除菜单容器 |
| `data-sichang-delete-mode` | 菜单项：`one` / `after` |
| `data-sichang-clone` | 克隆会话按钮 |
| `data-sichang-merge` | 合并会话按钮 |
| `data-sichang-merge-id` | 合并弹窗里的目标会话列表项，值为会话 ID |
| `data-sichang-fork` | fork 按钮 |
| `data-sichang-imagefree` | 回答操作行的 Imagefree 按钮 |
| `data-sichang-busy` | 按钮正处于操作中 |
| `data-sichang-image-prompt` | 生成图上方的提示词说明（`data-log-ids` 对应 logId） |
| `data-sichang-image-suggestions` | 图片建议块，值为消息 ID |
| `data-sichang-media-row` | 两张以上正文图所在的块（`display: flex` 并排） |
| `data-sichang-media-cell` | 正文图所在的 `<p>`（等分当前行，随宽度缩小） |
| `data-sichang-image-viewer` | 全屏大图灯箱遮罩 |
| `data-sichang-variant-model` | 分支模型标签 |
| `data-sichang-code-fold` | 代码块折叠状态：`collapsed` / `expanded` |
| `data-sichang-code-id` | 代码块编号，操作行靠它反查 `pre` |
| `data-sichang-code-toggle` | 代码块折叠按钮 |
| `data-sichang-code-copy` | 代码块复制按钮 |
| `data-sichang-code-actions` | 代码块上方操作行 |
| `data-sichang-code-for` | 操作行对应的代码块编号 |
| `data-live` | 记录还在实时捕获（`.item[data-live]`） |
| `data-state` | 分段行状态：`pending` / `active` / `done` / `failed` / `skipped` |

| localStorage key | 存什么 |
| --- | --- |
| `sichang-tts-voice` | 上次选中的音色 |
| `sichang-tts-playback-rate` | 上次播放倍速 |
| `sichang-tts-folded` | 面板是否折叠（`0` 表示展开过） |
| `sichang-image-models` | 生成图 `logId → {model, variant, at}`，最近 100 条 |

## 4. 状态值字典

记录 `record.state`（`beginRecord` 创建，`synthesis.js` / `timeline.js` 改写）：

| 值 | 含义 |
| --- | --- |
| `capturing` | 正在流式合成/捕获，可边下边播 |
| `ready` | 合成完成，可播可下载 |
| `playing` | 实时时间线正在播 |
| `paused` | 实时时间线暂停 |
| `failed` | 合成失败 |

分段 `segment.status`（请求层）与 `segment.row.dataset.state`（展示层，由 `setSegmentState` 写入）基本一一对应：`pending`（待合成）、`active`（合成中）、`done`（完成）、`failed`（失败）、`skipped`（跳过）。另有 `segment.complete`（是否完成）、`segment.removed`（是否已删除）、`segment.busy`（单段重生成中）。

其它常用字段：`record.chain`（顺序播放队列）、`record.session`（实时流会话）、`record.autoSegment`（自动接播目标）、`record.url`（整条 WAV blob URL）、`record.bytes` / `record.seconds`（累计字节/秒）。

## 5. `host` API 速查

模块通过 `createX(host)` 取状态、返回 `api` 合并进 `host`；跨模块只调 `host.xxx()`。

| 模块 | 暴露的 API |
| --- | --- |
| `compose.js` | `currentTts`、`setInputText`、`getInputText`、`isInputFocused`、`hasPendingInput`、`bindInput`、`syncGoButton`、`ensureGoButton`、`submitCompose`、`activeSynthesis` |
| `record-view.js` | `updateCount`、`syncRecordRegenButton`、`beginRecord`、`createSegment`、`deleteSegment`、`removeRecord`、`downloadRecord`、`downloadSegment`、`rebuildRecord` |
| `segments.js` | `sampleRateOf`、`segmentIndex`、`syncSegmentRegenButton`、`flashSegmentRegenButton`、`segmentSpans`、`segmentAt`、`updateSegmentTime`、`idleSegmentTime`、`updateRecordTime`、`resetRecordTime`、`refreshSegmentControls`、`setSegmentLabel`、`setSegmentVoice`、`refreshRecordText`、`setSegmentState`、`renumberSegments`、`playbackModeFor`、`syncSegmentButtons`、`syncSegmentPlayState` |
| `chain.js` | `stopActive`、`recordIsPlaying`、`syncRecordPlayButton`、`toggleRecordPlayback`、`ensureSegmentUrl`、`clearSegmentAudio`、`ensureSegmentAudio`、`prepareRecordPlayback`、`playChainSegment`、`switchToChainAt`、`advanceChain`、`pauseChain`、`resumeChain`、`stopChain`、`stopOtherChains`、`seekSegment` |
| `timeline.js` | `ensureAudioContext`、`stopTimeline`、`livePosition`、`showLiveSegment`、`startTimelineTicker`、`armTimelineEnd`、`pcmFromBytes`、`rescheduleTimeline`、`pauseTimeline`、`resumeTimeline`、`pauseLiveCapture`、`resumeLiveCapture`、`seekTimeline`、`startSource`、`flushPending`、`schedulePcm`、`stopSources` |
| `synthesis.js` | `startSession`、`updateProgress`、`markFailed`、`finalizeRecord`、`toggleSynthesisPause` |
| `panel-layout.js` | `applyFold`、`placePanel` |
| `playback-bar.js` | `syncPlaybackBar`、`togglePlayback` |
| `account-status.js` | `refresh` |
| `message-insights.js` / `official-prefs.js` | 无（直接读写面板与 DOM） |
| `index.js` | `applySelection`、`selectRecord`、`selectSegment`、`mirrorPlayingText` |

`regenerate.js` 不是 `adopt`，它导出的 `createRegenerator(host)` 由 handler 显式注入依赖，提供 `regenerateSegment`、`regenerateRecord`。

## 6. 文案 → 代码

界面上看到的中文，直接搜原文案：

| 文案 | 出现处 |
| --- | --- |
| `语音合成` | `panel.js` |
| `合成语音` | `constants.js`（`COMPOSE_BUTTON_LABEL`） |
| `读取官方输入框文字合成语音` | `compose.js` |
| `暂停合成` / `继续合成` | `compose.js` |
| `清空` / `清空语音` / `清空文本` | `panel.js`、`record-view.js` |
| `播放整条` / `暂停整条` | `record-view.js`、`chain.js` |
| `播放本段` / `暂停播放` / `继续播放` | `record-view.js`、`segments.js` |
| `等待下一段` | `chain.js`、`segments.js` |
| `重新生成` / `重新生成这一段` | `record-view.js` |
| `正在重新生成第 N 段` | `segments.js` |
| `下载整条 WAV` | `record-view.js` |
| `下载本段 WAV` / `下载第 N 段 WAV` | `record-view.js`、`segments.js` |
| `删除这条记录` / `删除这一段` | `record-view.js` |
| `待合成` / `未合成` / `失败` / `捕获中` | `record-view.js`、`segments.js` |
| `（无文本）` | `segments.js`、`record-view.js` |
| `[共N段]` | `record-view.js`、`segments.js` |
| `克隆会话` / `（副本）` | `constants.js`、`clone-conversation.js` |
| `合并会话` / `合并到会话` / `确认合并` / `开始合并` / `正在合并` | `constants.js`、`merge-conversation.js` |
| `添加提问` / `添加回答` | `add-bubble.js` |
| `在下方插入提问` / `在下方插入回答` | `add-bubble.js` |
| `在下方插入其它消息` / `复刻此消息` | `add-bubble.js`、`message-picker.js` |
| `复刻到这条消息` | `constants.js` |
| `在 Imagefree 中打开这条回答` | `constants.js`（`IMAGEFREE_BUTTON_LABEL`） |
| `删除本条` / `删除后续` | `delete-message.js` |
| `图片提示词` | `image-prompt.js` |
| `图片建议` / `场景` / `自拍` / `改图` / `自动` / `已生成` | `message-insights.js` |
| `模型 ...` / `分支 N：...` | `message-insights.js` |
| `N 积分` / `未登录` / `生图 N` | `account-status.js` |
| `生成中…` / `已生成` / `生成失败` | `image-prompt.js` |
| `点击收起分段` / `点击展开分段` | `record-view.js` |

## 7. 同义词对照

用户可能不会说代码里的词，按这张表换一下再搜：

| 用户可能说 | 代码里的词 |
| --- | --- |
| 朗读、配音、TTS、合成、发音 | `tts`、`synthesis`、`compose`、`voice` |
| 记录、历史、条目、那一条 | `record`、`item` |
| 分段、段、句子、一块 | `segment`、`seg` |
| 下载、导出、保存音频 | `download`、`downloadRecord`、`wav` |
| 重生成、重做、重读、换音色重播 | `regenerate`、`regen` |
| 克隆、复制会话、备份会话 | `clone`、`copy`、`conversation-copy` |
| 合并、拼接、追加会话、把两个会话并起来 | `merge`、`listConversations` |
| 复刻、fork、分叉、从这里另开 | `fork`、`fork-message` |
| Imagefree、生成器、用回答当提示词 | `imagefree`、`promptsOf`、`buildImagefreePromptUrl` |
| 加号、加一条、插入消息、手动加气泡 | `add-bubble`、`plus`、`insert` |
| 删除消息（官方那条） | `delete-message`、`OFFICIAL_MESSAGE_DELETE_SELECTOR` |
| 进度条、播放到哪了 | `segBar`、`fill`、`showProgress`、`livePosition` |
| 倍速、语速、快放 | `rateCycle`、`playbackRate`、`PLAYBACK_RATES`、`synthesisRate` |
| 建议、提示词候选、自动生图 | `imageSuggestions`、`message-insights` |
| 分支、变体、1/2、模型 | `variants`、`activeVariant`、`variant-model` |
| 积分、余额、消耗、充值 | `credits`、`billing`、`creditCost` |
| 官方音色、默认音色、偏好 | `preferences`、`official-prefs` |
| 按钮转圈、操作中 | `busy`、`data-sichang-busy`、`setBusyIcon` |
| 按钮消失了、React 重绘 | `hydration`、`canMutate`、`onSettled` |

## 8. 按文档找

锚点只能定位代码；机制和契约看这些：

- 功能行为：`features/sichang.md`（索引，按功能分文件）
- 接管与流式播放：`logic/pcm-stream-capture.md`
- 单条删除：`logic/message-delete.md`
- 克隆会话：`logic/conversation-clone.md`
- 合并两个会话：`logic/conversation-merge.md`
- 加气泡/插入：`logic/add-bubble.md`
- fork：`logic/fork-message.md`
- 站点改版/选择器失效：`known-issues.md`
- 文件职责：`architecture.md`
