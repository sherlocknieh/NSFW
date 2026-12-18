/**
 * 调试服务：`npm run dev`。
 *
 * watch 构建自包含产物到 .dev/build/，由脚本管理器从本服务取安装脚本；
 * 安装脚本里同时内联了当前产物，因此严格 CSP 的站点也能先跑起来。
 * 页面加载时 loader 再拉一次最新产物，在自己的沙箱里 eval；改完代码刷新页面即可。
 * 若站点 CSP 连 eval 也拦，loader 会报错，安装时内联的那份仍然生效——
 * 此时改用 Tampermonkey 的本地文件跟踪（导入 .dev/build/ 下的调试产物并保持编辑器打开）。
 *
 * 构建带 dev 标记（见 .dev/userscript.mjs）：脚本名与正式版一致（安装后顶掉已装版本），
 * 额外授予 loader 用的 GM_xmlhttpRequest；主页与更新链接和正式版一致。
 */
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { Script } from 'node:vm';
import { build } from 'vite';
import { buildOptions } from './userscript.mjs';
import { readVersion } from './version.mjs';
import project from '../project.config.js';

const root = path.resolve(import.meta.dirname, '..');
const bundlePath = path.join(root, '.dev', 'build', project.fileName);

function readPort() {
    const flag = process.argv.indexOf('--port');
    const value = flag > -1 ? process.argv[flag + 1] : process.env.US_DEV_PORT;
    const port = Number(value);
    // 默认 5174，避开常见的本地开发端口
    return Number.isInteger(port) && port > 0 ? port : 5174;
}

// 端口被占用时向后顺延：调试服务常被上一次的 watch 占着，手动腾端口太啰嗦
const MAX_PORT_TRIES = 20;
let port = readPort();
// loader 与安装页在请求时才取 origin，顺延后自动跟随
let origin = `http://127.0.0.1:${port}`;
const noOpen = process.argv.includes('--no-open');
const noBuild = process.argv.includes('--no-build');

function openInBrowser(url) {
    const [command, args] =
        process.platform === 'darwin'
            ? ['open', [url]]
            : process.platform === 'win32'
                ? ['cmd', ['/c', 'start', '', url]]
                : ['xdg-open', [url]];
    // 打不开只影响这一下，服务继续跑；地址已经打印在终端里
    spawn(command, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
}

// 每次构建都换一个更大的版本号，脚本管理器的安装页才会认成「新版本」
const baseVersion = readVersion(path.join(root, '.dev', 'version.txt')) || '0.0.0.0';
const nextVersion = () => `${baseVersion}.${Math.floor(Date.now() / 1000)}`;

async function startBuild() {
    // 编程式 watch 构建：走 .dev/userscript.mjs，不读配置文件
    const instance = await build(
        buildOptions({ root, outDir: '.dev/build', dev: true, version: nextVersion }),
    );
    instance.on('event', (event) => {
        if (event.code === 'BUNDLE_END') console.log(`[${project.name}] 构建完成，刷新目标页即可`);
        if (event.code === 'ERROR') console.error(`[${project.name}] 构建失败：${event.error?.message ?? event.error}`);
    });
    return instance;
}

async function readBundle() {
    return readFile(bundlePath, 'utf8');
}

function loaderSource() {
    return `
(() => {
  const ORIGIN = '${origin}';
  let warned = false;

  function request(pathname, onload) {
    GM_xmlhttpRequest({
      method: 'GET',
      url: ORIGIN + pathname,
      onload,
      onerror() {
        if (warned) return;
        warned = true;
        console.error('[${project.name}] 无法连接 ' + ORIGIN + '，请确认 npm run dev 已启动');
      },
    });
  }

  request('/nsfw.dev.js?t=' + Date.now(), (res) => {
    if (res.status !== 200) {
      console.error('[${project.name}] 拉取调试产物失败：' + res.status);
      return;
    }
    try {
      // 直接 eval：和正常安装的脚本同一作用域，能看到 unsafeWindow / GM_*
      eval(res.responseText + '\\n//# sourceURL=nsfw.dev.bundle.js');
    } catch (e) {
      console.error('[${project.name}] 执行最新产物失败', e);
      console.error('[${project.name}] 若站点有严格 CSP，这次 eval 会被拦；安装时内联的版本仍然生效。');
      console.error('[${project.name}] 需要跟随磁盘改动更新时，改用 Tampermonkey 导入 .dev/build/${project.fileName} 并保持编辑器打开。');
    }
  });
})();
`;
}

const installHtml = `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>${project.name} 调试脚本</title>
    <style>body{font:14px/1.6 system-ui,sans-serif;margin:40px;max-width:42em}a{color:#2563eb}code{background:#f4f4f4;padding:2px 5px;border-radius:3px}</style>
  </head>
  <body>
    <h1>${project.name} 调试脚本</h1>
    <p>点击安装 <a href="/install.user.js">install.user.js</a>（脚本名与正式版一致，安装后会顶掉已装的正式版）。</p>
    <p>安装后每次打开/刷新页面都会拉取最新构建产物；改完代码手动刷新即可。</p>
    <p>如果目标站点有严格 CSP 导致刷新后报 eval 错误，请改用 Tampermonkey 的本地文件跟踪：导入 <code>.dev/build/${project.fileName}</code> 并保持编辑器标签页打开。</p>
  </body>
</html>`;

// 加载器由模板字符串拼出，转义写坏时只有在管理器里才会暴露成「语法错误」：启动时先解析一遍
function assertLoaderParses() {
    try {
        new Script(loaderSource());
    } catch (e) {
        console.error(`[${project.name}] 生成的加载器代码无法解析，请检查模板字符串里的转义：${e.message}`);
        process.exit(1);
    }
}

assertLoaderParses();

async function waitForBundle(timeout = 10000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
        try {
            await readBundle();
            return true;
        } catch {
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
    }
    return false;
}

const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, origin);
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', '*');
    res.setHeader('cache-control', 'no-store');
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    try {
        if (pathname === '/install.user.js') {
            const text = await readBundle();
            res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
            // 构建时已写入调试用的 @name，这里只需拼上 loader
            res.end(`${text}\n\n${loaderSource()}`);
            return;
        }
        if (pathname === '/nsfw.dev.js') {
            const text = await readBundle();
            res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
            res.end(text);
            return;
        }
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(installHtml);
    } catch {
        res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
        res.end(`构建产物还没生成（${bundlePath}），等 watch 构建完成后刷新本页。`);
    }
});

let watcher = null;
if (!noBuild) {
    try {
        watcher = await startBuild();
    } catch (error) {
        console.error(`[${project.name}] 首次构建失败：${error?.message ?? error}`);
        process.exit(1);
    }
}

async function onListening() {
    const ready = await waitForBundle();
    const installUrl = `${origin}/install.user.js`;
    console.log(`\n[${project.name}] 安装地址：${installUrl}`);
    console.log(`[${project.name}] 产物：${bundlePath}`);
    if (!ready) console.log(`[${project.name}] 首次构建还没完成，等构建结束后刷新安装页即可。`);
    console.log(`[${project.name}] 首次安装后无需重装，改完代码刷新页面即可；严格 CSP 站点见安装页说明。\n`);
    if (noOpen) return;
    openInBrowser(installUrl);
}

let portTries = 0;

// 不把回调传给 listen：失败重试时回调会累积，成功那次会被调用多次
server.once('listening', onListening);

server.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && portTries < MAX_PORT_TRIES) {
        portTries += 1;
        const busy = port;
        port += 1;
        origin = `http://127.0.0.1:${port}`;
        console.log(`[${project.name}] 端口 ${busy} 已被占用，改用 ${port}`);
        server.listen(port, '127.0.0.1');
        return;
    }
    console.error(`[${project.name}] 端口 ${port} 不可用：${e.message}（已尝试 ${portTries + 1} 个端口，用 --port 或 US_DEV_PORT 指定）`);
    watcher?.close();
    process.exit(1);
});

server.listen(port, '127.0.0.1');

function shutdown() {
    watcher?.close();
    server.close();
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
