import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import userscript from './.dev/userscript.mjs';
import { MATCH_PATTERNS } from './src/core/sites.js';
import project from './project.config.js';

const ICON_SVG = readFileSync(new URL('./src/assets/icon.svg', import.meta.url), 'utf8');

// `npm run dev` / `dev:csp` 的构建：脚本名与正式版一致，安装后顶掉已装的那份；
// 额外授予 GM_xmlhttpRequest 供 dev.mjs 的 loader 拉取最新产物。
// 不写 downloadURL/updateURL，避免脚本管理器把调试版更新成正式版。
const devBundle = process.env.US_DEV_BUNDLE === '1';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    userscript({
      entry: 'src/main.js',
      build: { fileName: project.fileName },
      userscript: {
        name: project.name,
        namespace: 'https://github.com/sherlocknieh/',
        // 版本号由 .dev/version.mjs 用正则读写，必须保留这行字面量
        version: '2026.12.17.2301',
        description: project.description,
        icon: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ICON_SVG),
        match: MATCH_PATTERNS,
        ...(devBundle
          ? {
              // loader 拉取最新产物用；不写 downloadURL/updateURL，避免调试版被正式版覆盖
              grant: ['GM_openInTab', 'GM_xmlhttpRequest'],
              connect: ['127.0.0.1', 'localhost'],
            }
          : {
              grant: ['GM_openInTab'],
              downloadURL: `${project.repository}/raw/main/dist/${project.fileName}`,
              updateURL: `${project.repository}/raw/main/dist/${project.fileName}`,
            }),
      },
    }),
  ],
});
