// 项目身份的唯一真源：构建产物名、脚本名与仓库地址都从这里读。
// 把某个站点拆成独立脚本时，只改这个文件、src/core/sites.js 和 src/main.js 的注释即可，
// `.dev/` 下的构建链不用动；`npm run split` 生成的骨架也是这么组织的。
export default {
    // 清理协议的命名空间：同一页面上装了两份脚本时，各自拆各自的，不会互相拆台
    id: 'nsfw-tools',
    // 脚本管理器里显示的名字与命名空间；调试版与正式版共用，脚本管理器视为同一脚本
    name: 'NSFW Tools',
    namespace: 'https://github.com/sherlocknieh/',
    // 脚本描述
    description: '为各类网站修补浏览体验的油猴脚本集',
    // dist/ 下的产物文件名
    fileName: 'nsfw-tools.user.js',
    // 发布仓库，用来拼 @homepageURL / @downloadURL / @updateURL
    repository: 'https://github.com/sherlocknieh/NSFW',
    // 需要 GM_* 时在这里声明；产物里实际用到的 GM_* / unsafeWindow 由构建插件自动补齐
    grant: ['GM_openInTab'],
    // 注入时机：document-start / document-end / document-idle
    runAt: 'document-idle',
};
