// 站点列表按 handler 归属登记，构建时的 @match 取下面的并集。
// 新增站点：在对应 handler 的数组里加一条 @match 语法；新站点优先扩展现有 handler。
// 拆分某站点为独立脚本时，只摘它自己那几条即可（`npm run split` 会自动复制）。
export const HANDLER_MATCHES = {
    // 通用 <video> 增强：没有专属 handler 的视频站点挂在这里
    video: [
        'https://musedam.cc/*',
        'https://nsfw.xxx/*',
        'https://rule34.xxx/*',
        'https://anacams.com/post/*',
    ],
    pornhub: ['https://*.pornhub.com/*'],
    greasyfork: ['https://greasyfork.org/*', 'https://sleazyfork.org/*'],
    tekjam: ['https://www.tekjam.com/album/*'],
    imagefree: ['https://*.imagefree.org/*'],
    chatImagefree: ['https://venice.ai/*', 'https://grok.com/*'],
    // 通用图库窄屏多列：结构识别，不针对具体站点名
    photoGrid: [
        'https://*.elitebabes.com/*',
        'https://*.hotnakedwomen.com/*',
        'https://*.hdpornpictures.com/*',
        'https://*.pornpics.com/*',
    ],
    sichang: ['https://sichang.xyz/*'],
    raindrop: ['https://app.raindrop.io/*'],
    createporn: ['https://*.createporn.com/*', 'https://*.createaiasian.com/*'],
    zhihu: ['https://*.zhihu.com/*'],
};

// @match 列表：去重后的并集。各 handler 运行期自己判断 URL，不依赖这张表。
export const MATCH_PATTERNS = [...new Set(Object.values(HANDLER_MATCHES).flat())];
