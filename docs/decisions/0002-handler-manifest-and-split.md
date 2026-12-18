# 0002 handler 清单与站点拆分

## 背景

站点 handler 会越来越成熟，成熟后应该能拆成独立脚本（体量小、只管一个站点、改版影响面小）。原结构里 handler 之间的边界已经干净（没有互相 import），但外围有 5 处「整仓只有一个脚本」的假设，直接拆会坏。

## 选项

- 保持现状、只写拆分文档：拆的时候手工改路径，靠人记。改动最小，但容易漏。
- 立刻做 monorepo（npm workspaces + 共享 core 包）：结构最正规，但每个产物都要走 workspace 构建，单文件产物和 3 处构建脚本都要重写。
- **加配置与清单层（选中）**：仓库仍是单项目，拆分靠「复制 + 生成」，成本压在一次性脚本上。

## 结论

- handler 入口导出 `manifest = { id, order, init }`；`src/main.js` 用 `import.meta.glob` 自动收集并按 `order` 排序，新增 handler 不改入口。
- `src/core/sites.js` 从一张平铺列表改成按 handler 分组的 `HANDLER_MATCHES`，`MATCH_PATTERNS` 取并集；顺带删掉从未被调用的 `isSupportedUrl()`（各 handler 一直自己判 URL，文档与代码不一致）。
- 新增 `project.config.js` 存放项目身份（`id`、`name`、`description`、产物名、仓库地址）；`vite.config.js` 与 `.dev/` 三个脚本都从它读，调试用环境变量统一为 `US_DEV_BUNDLE` / `US_DEV_PORT` / `US_NO_BUMP`。
- 清理协议的全局键从 `__USERSCRIPT_TEARDOWN__` 改成 `__<id>_teardown__`：同一页面上主脚本与拆分脚本同时安装时互不拆台。代价是升级瞬间旧实例不会被新版本拆掉，刷新一次即可。
- `npm run split <id> <目录> [显示名]` 生成独立项目：复制 `src/core`、目标 handler、`.dev/` 构建链与 `vite.config.js`，重写站点表、`project.config.js`、`package.json`、README。

> 后续：`vite.config.js` 已按 [0004](./0004-remove-vite-config.md) 移除，拆分项目不再复制该文件。

## 影响

- 现有行为不变：`@match` 仍是 19 条（构建产物逐行比对一致），初始化顺序按 `order` 与原来相同。
- 新增站点的动作从「改一处 `MATCH_PATTERNS`」变成「加 handler 导出 `manifest` + 在 `HANDLER_MATCHES` 登记一行」，但 handler 本来就要写。
- 拆分后站点的构建链与主仓库同源，后续修复可以直接复制 `.dev/` 下的改动。
- 已知残留：`photoGrid` 的 `LAYOUT_EXCLUDED_HOSTS` 仍是站点级排除知识，拆出去需要站点脚本自己维护，拆分文档里已注明。
