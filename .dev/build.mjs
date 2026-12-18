#!/usr/bin/env node
/**
 * 构建入口：把 .dev/version.txt 的版本号升到当前时间，再用 Vite 编程式 API 构建。
 * 构建失败时还原版本号，避免留下没发布的版本。产物输出到 dist/。
 *
 * 参数:
 *   --no-bump  不改版本号，按现有版本直接构建（只验证用）
 *   --dry-run  只打印将要使用的版本号，不改文件也不构建
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { buildOptions } from './userscript.mjs';
import { nextVersion, readVersion, writeVersion } from './version.mjs';
import project from '../project.config.js';

const root = path.resolve(import.meta.dirname, '..');
const VERSION_FILE = path.join(root, '.dev', 'version.txt');
const DIST_PATH = path.join(root, 'dist', project.fileName);

const argv = process.argv.slice(2);
const noBump = argv.includes('--no-bump') || process.env.US_NO_BUMP === '1';
const dryRun = argv.includes('--dry-run');

const current = readVersion(VERSION_FILE);
let version;
try {
    version = noBump ? current : nextVersion(current);
} catch (error) {
    // 版本文件比系统时间新时 nextVersion 会抛错；此时不能写盘，直接退出
    console.error(`\n✗ ${error.message}`);
    process.exit(1);
}
if (!version) {
    console.error('缺少版本号：.dev/version.txt 为空且使用了 --no-bump');
    process.exit(1);
}

console.log(`当前版本: ${current || '(首次)'}`);
console.log(`构建版本: ${version}${noBump ? ' (--no-bump，不改版本文件)' : ''}`);
if (dryRun) process.exit(0);

if (!noBump) writeVersion(VERSION_FILE, version);
try {
    await build(buildOptions({ root, outDir: 'dist', version }));
} catch (error) {
    if (!noBump) writeVersion(VERSION_FILE, current);
    console.error('\n✗ 构建失败，已还原版本号', error);
    process.exit(1);
}

// 产物头部版本号必须与版本文件一致，避免发布出旧版本
const distVersion = readFileSync(DIST_PATH, 'utf8').match(/\/\/ @version\s+(\S+)/)?.[1];
if (distVersion !== version) {
    if (!noBump) writeVersion(VERSION_FILE, current);
    console.error(`\n✗ 构建产物版本号不一致: 期望 ${version}, 实际 ${distVersion}`);
    process.exit(1);
}

console.log(`\n✓ 版本 ${version} 就绪`);
