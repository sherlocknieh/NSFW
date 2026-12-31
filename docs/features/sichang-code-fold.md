# 思畅 AI：对话代码块折叠与复制

所属站点见 [sichang.md](./sichang.md)。折叠核心在 `src/core/codeFold.js`，本页只记思畅的接入契约与行为。

- 官方消息里的代码块直接铺开，也没有复制入口。脚本给每个 `.chat-message-markdown pre` 和 `.chat-message-markdown .chat-status-panel` 上方补一行操作：「复制」，长内容再加「展开代码 / 收起代码」。
- 官方会把 fenced code 分两种渲染：识别为代码时用 `pre`，中文提示词模板等非代码文本会换成 `.chat-status-panel`；两种都按代码块处理。
- 长代码块默认收成一行；用 Range 量首行文字的实线位置，再加一行行高，让下边框落在第二行字的顶边（再退 1px 防止抗锯齿露出），不写死像素。
- 折叠时点代码块内容区也能展开（方便直接点正文）；按钮用于展开和收起。展开后恢复官方样式与横向滚动。
- 只有超过一行的代码块才显示折叠按钮；短代码只保留复制入口。操作行插在代码块前面，不改官方代码块 DOM 结构。
- 复制读取 `pre > code` 的文本，走 `clipboard.js` 的统一实现（Clipboard API 失败时退回隐藏 textarea），成功后按钮短暂显示「已复制」。
- 点折叠按钮只切换 `pre` 上的 `sichang-code-collapsed` 和 `data-sichang-code-fold`，展开后恢复官方样式与横向滚动。
- 消息流式输出或切换会话会重绘代码块：操作行被清掉后由 `MutationObserver` 补回，折叠状态随 `pre` 节点保留；新节点默认重新折叠。
- 清理时移除操作行、样式与 `pre` 上的折叠属性。
