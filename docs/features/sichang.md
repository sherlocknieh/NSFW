# 思畅 AI

`https://sichang.xyz/*` 聊天页的增强脚本。行为按功能拆成下列文档：

| 功能 | 文档 |
| --- | --- |
| 朗读接管与音频保存：合成入口、分段规则、播放与重生成、`/api/tts` 契约、官方 TTS 偏好 | [sichang-tts.md](./sichang-tts.md) |
| 回答操作栏打开 Imagefree | [sichang-imagefree.md](./sichang-imagefree.md) |
| 生成图片提示词 | [sichang-image-prompt.md](./sichang-image-prompt.md) |
| 聊天图片点击查看大图 | [sichang-image-viewer.md](./sichang-image-viewer.md) |
| 回答中多张 Markdown 图片并排、按宽度缩小 | [sichang-media-layout.md](./sichang-media-layout.md) |
| 消息隐藏信息：图片建议与分支模型 | [sichang-message-insights.md](./sichang-message-insights.md) |
| 对话代码块折叠与复制：默认一行、展开/收起、复制 | [sichang-code-fold.md](./sichang-code-fold.md) |
| 积分与模型消耗 | [sichang-credits.md](./sichang-credits.md) |
| 会话操作：单条删除、克隆、合并、添加/插入气泡、复刻 | [sichang-conversation-ops.md](./sichang-conversation-ops.md) |
| 打开/切换会话自动回到顶部 | [sichang-scroll-top.md](./sichang-scroll-top.md) |

按钮/类名/文案反查与模块清单见 [anchors/sichang.md](../anchors/sichang.md)。

## 通用边界

- 只在 `@grant none` 直接注入页面世界时可用，否则碰不到页面的 `fetch` 与 AudioContext。
