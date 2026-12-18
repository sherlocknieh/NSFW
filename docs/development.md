# 开发环境与发布

源码入口 `src/main.js`，用 Vite 构建；原生 ES module + 单引号，不引入前端框架。构建链自带 `.dev/userscript.mjs` 生成 IIFE 与 `==UserScript==` 元数据块。

## 开发环境

- [Node.js](https://nodejs.org/) 与 npm
- 依赖只有 `vite`，由 `npm install` 安装

```shell
npm install
npm run hooks   # 指向 .dev/githooks，启用提交前自动升版本 + 构建
npm run dev     # 等同 npm run dev:csp
```

调试用本地服务：watch 构建到 `.dev/build/nsfw-tools.user.js`，并自动打开 `http://127.0.0.1:5174/install.user.js`（5174 被占用时自动顺延到下一个空闲端口）。脚本名与正式版相同，安装后会顶掉已装的正式版；构建只写到 `.dev/build/`，不覆盖 `dist/`，也不改版本号。首次安装后，打开/刷新目标页会从服务拉最新产物；改完代码刷新即可。

- `--no-open` 不自动开浏览器，`--port 5180` / `US_DEV_PORT=5180` 换起始端口，`--no-build` 只起服务（已有 build watch 时）。
- 端口从起始值向上最多试 20 个，占用时打印实际使用的端口；全被占用才报错退出。
- 想换回发布版：停掉本服务，从发布页重新安装即可。

### 严格 CSP 站点（如 raindrop.io）

loader 拉取最新产物后是在页面沙箱里 `eval`；站点若连 `eval` 也拦（raindrop 就是），刷新时只有安装脚本里内联的那一份生效。

需要持续更新时改用 Tampermonkey 的本地文件跟踪：导入 `.dev/build/nsfw-tools.user.js` 并保持编辑器标签页打开（TM 只在编辑器打开时跟踪磁盘改动）。

## 注入验证

已有共享的目标页面（如 `sichang.xyz`）时，`npm run build` 后直接把 `dist/nsfw-tools.user.js` 注入页面，不新开浏览器：

```js
await page.addScriptTag({ path: 'dist/nsfw-tools.user.js' });
```

- `main.js` 会先调用 `window.__nsfw-tools_teardown__`（键名来自 `project.config.js` 的 `id`）拆掉上一实例，可重复注入；拆分出去的脚本用各自的键，互不拆台。
- 注入只对当前页面生效，刷新后回到脚本管理器安装的版本。
- 只做只读检查（按钮、菜单、控制台）；插入/删除/发送等会写会话的操作先征得用户同意。

## 拆分站点

某个站点的 handler 成熟后可以拆成独立项目：

```shell
npm run split tekjam ../tekjam-tools "Tekjam Tools"
```

生成的项目包含 `src/core`、目标 handler、同一套 `.dev/` 构建链和写好的 `project.config.js`，`@match` 只保留该 handler 的站点；进去 `npm install && npm run build` 即可。拆分后主脚本和独立脚本可以同时安装，清理协议按 `project.config.js` 的 `id` 隔离。

拆分前提是 handler 只依赖 `src/core`，没有跨 handler 依赖；像 `photoGrid` 的 `LAYOUT_EXCLUDED_HOSTS` 这种站点级排除知识，拆出去后要由对应站点脚本自己维护。

## 版本号与发布

版本号在 `vite.config.js` 的 `userscript.version`，由 `.dev/build.mjs` 在构建时按本地时间生成 `YYYY.MM.DD.HHmm`，不要手改，也不要手改 `dist`。

元数据里的 `@homepageURL` / `@downloadURL` / `@updateURL` 统一由 `project.config.js` 的 `repository` 拼出（主页为仓库地址，下载与更新指向 `raw/main/dist/` 下的产物）；正式版与 `dev:csp` 调试版都输出这三项，不在别处另写链接。

- `npm run build`：升版本 → 构建 → 核对产物 `@version`，失败还原配置；日常构建默认就走这条
- `npm run build -- --no-bump`：不改版本号，按现有版本构建（只验证改动、不想留版本 diff 时用）
- `npm run build -- --dry-run`：只打印将要使用的版本号
- 提交前钩子 `.dev/githooks/pre-commit` → `.dev/build.mjs`：升版本 → 构建，失败中断提交
- `npm run release "feat: …"`：升版本 → 构建 → commit → tag → push；`npm run release "feat: …" -- --no-push` 只做本地提交与标签（`--` 让 npm 把参数透传给脚本），`--dry-run` 只预览版本号
- 调试用的 `dev:csp` 直接调 `vite build --watch`，不经过升版本，避免每次重编译都改版本号

源码、版本号与 `dist/nsfw-tools.user.js` 永远在同一个提交里。

## 相关文档

- 目录与文件职责、受支持站点：`architecture.md`
- 编码约定：`conventions.md`
- 站点改版与调试坑：`known-issues.md`
- 思畅 AI 的按钮/类名/文案反查：`anchors/sichang.md`
