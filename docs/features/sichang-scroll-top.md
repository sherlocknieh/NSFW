# 思畅 AI：打开会话自动回顶

所属站点见 [sichang.md](./sichang.md)。

- 首次打开、刷新 `/chat/conv__...`，或在站内切换到另一条会话时，把消息区滚回顶部。
- 只追随会话 ID 变化；同一条会话的 `replaceState`、`/chat` 新对话页内不重复触发。
- 站点异步加载消息后若又把滚动位置拉回底部，脚本继续压回顶部，直到用户滚轮、触摸、点击或按键。
- 消息区取非侧栏 `<aside>` 的 `[data-slot="scroll-area-viewport"]`；属性缺失时退回 `<main>` 内可纵向滚动的区域。
- 实现：`src/handlers/sichang/scroll-top-on-open.js`；选择器在 `constants.js`。
