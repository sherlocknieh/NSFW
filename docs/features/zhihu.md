---
audience: [developer, agent]
---

# 知乎私信提醒移除

`src/handlers/zhihu.js`，在 `zhihu.com` 及其子域生效。2026-12-17 需求：去掉页头私信未读数字提醒，并去掉标签栏标题里的私信条数前缀。

## 实现要点

| 符号 | 职责 |
| --- | --- |
| `MESSAGE_ENTRY_SELECTOR` | 私信入口（`a` / `button` 的 `href` 以 `/messages` 结尾），不依赖 hashed class |
| `MESSAGE_BADGE_SELECTOR` | 入口首个图标容器内 `svg + div` 的数字徽标，只隐藏这一层，保留「私信」入口 |
| `MESSAGE_LABEL_RE` | 匹配 `N条私信` 的 `aria-label`，命中时改为 `私信` 并记录原值 |
| `TITLE_NOTICE_RE` | 匹配标题前缀 `(N 封私信)`（兼容全角括号与 `N+`） |
| `initZhihuHandler()` | 注入隐藏徽标的 `<style>`，用 `ElementTracker` + `aria-label` 属性观察器处理入口，用 `<head>` 的 `MutationObserver` 动态剥离标题前缀；清理时恢复标题、标签并移除样式 |

## 验证

打开 https://www.zhihu.com/people/sherlocknieh/collections ：

1. 页头「私信」图标上的红色未读数字消失，图标与「私信」文字仍在，点击仍进入私信页。
2. 浏览器标签标题由 `(3 封私信) 夏洛克 - 知乎` 变为 `夏洛克 - 知乎`；未读数更新后也不应再出现前缀。
3. 重复注入或清理后，样式节点与观察器不残留；清理时若当前仍是脚本写入的干净标题，应恢复为原始标题。
