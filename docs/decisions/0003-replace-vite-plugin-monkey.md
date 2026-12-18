# 0003 用自建构建插件替代 vite-plugin-monkey

## 背景

`vite-plugin-monkey` 的 serve 模式会把入口作为 `<script src="http://127.0.0.1:5173/...">` 注入页面，被严格 CSP 的站点（如 raindrop.io 的 meta `script-src 'self'`）直接拦掉，调试路径经常要先绕 CSP。另起 `dev:csp` 只能算绕行，默认的 `npm run dev` 仍然会踩。

本仓库实际只用到插件的两件事：把 ESM 打成单文件 IIFE、生成 `==UserScript==` 元数据块。源码没有 CSS、没有动态 import，`import.meta.glob` 与 SVG 内联都归 Vite 核心管，替代面很小。插件自身有 11 个直接依赖（`systemjs`、`htmlparser2`、`postcss-url`、`open` 等），安装时连带多出几十个包。

## 选项

- 保留插件、只用 `dev:csp`：零改动，但依赖链和 serve 陷阱都还在。
- 换其他 userscript 构建插件：仍引入第三方，serve 模式大概率同样受 CSP 约束。
- **自建 `.dev/userscript.mjs`（选中）**：只保留 IIFE 与元数据块两项能力，serve 注入一并移除。

## 结论

- 新增 `.dev/userscript.mjs`：`config` 钩子设 Vite lib 模式与 `formats: ['iife']`；`generateBundle` 前置元数据块，并扫描产物里实际引用的 `GM_*` / `unsafeWindow` 自动补 `@grant`。
- `vite.config.js` 的 `userscript` 配置对象保持原形状，`version` 字面量继续供 `.dev/version.mjs` 用正则读写。
- 删除 `vite-plugin-monkey` 与 `preview` 脚本；`dev` 改为 `dev:csp` 的别名，调试统一走本地服务 + 刷新页面。
- `.dev/split.mjs` 复制 `.dev/userscript.mjs`，拆分出来的项目拿到同一套构建链。

> 后续：`vite.config.js` 已按 [0004](./0004-remove-vite-config.md) 移除，元数据改由 `.dev/userscript.mjs` 从 `project.config.js` 与 `src/core/sites.js` 组装，版本号存 `.dev/version.txt`。

## 影响

- 少 11 个传递依赖；产物仍是单文件 IIFE，`@match`、`@grant`、版本校验的行为不变。
- 失去 serve 模式的热更新：改完代码刷新页面。严格 CSP 站点若连 loader 的 `eval` 也拦，改用 TM 本地文件跟踪（见 `known-issues.md`）。
- 元数据字段由自建插件维护：新增字段要加进 `ATTRIBUTE_ORDER`，未列出的键会追加在末尾。
- `npm run preview` 移除；它原本只是插件的安装页托管。
