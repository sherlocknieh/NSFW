# 0004 移除 vite.config.js，构建配置内聚到 .dev

## 背景

`dev-rules` 技能的用户脚本模板不依赖 `vite.config.js`：`.dev/userscript.mjs` 暴露 `buildOptions`，构建与调试脚本用 Vite 编程式 API 直接加载插件（`configFile: false`），版本号存 `.dev/version.txt`，元数据来自 `project.config.js`。本仓库此前仍保留 `vite.config.js` 并用 `vite build` 子进程构建，版本号要正则读写配置文件，构建与调试脚本各自拼参数，与模板结构分叉。

## 选项

- 保留 `vite.config.js`：零改动，但与 dev-rules 模板分叉，版本号仍需正则读写。
- **迁移到模板结构（选中）**：删除 `vite.config.js`，`build.mjs` 与 `dev.mjs` 都走 `buildOptions`，版本号改存 `.dev/version.txt`；站点列表仍以 `src/core/sites.js` 为唯一真源，由 `.dev/userscript.mjs` 直接导入，不重复写进 `project.config.js`。

## 结论

- 删除 `vite.config.js`；`project.config.js` 补齐 `namespace`、`grant`、`runAt`，继续保留 `id` / `repository`。
- `.dev/userscript.mjs` 直接导入 `src/core/sites.js` 的 `MATCH_PATTERNS`；元数据链接仍由 `repository` 拼出；`dev` 标记额外授予 `GM_xmlhttpRequest` 与 `@connect`。
- `.dev/version.mjs` 改为读写 `.dev/version.txt`；`build.mjs`、`dev.mjs` 走编程式 API；`githooks/pre-commit` 改为 `git add .dev/version.txt dist`。

## 影响

- 仓库不再有 `vite.config.js`；调试构建不再 spawn `vite build --watch`。
- 产物新增 `@run-at document-idle`（与模板默认一致，脚本管理器原本也默认这个时机）。
- 拆分站点脚本仍以 `src/core/sites.js` 为站点表来源。
