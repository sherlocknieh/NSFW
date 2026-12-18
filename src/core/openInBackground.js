// 让链接在后台新标签打开：GM_openInTab 是唯一能指定后台标签的接口（grant 见 project.config.js）；
// 没有脚本管理器环境时退回 window.open，此时由浏览器决定是否切到新标签。
export default function openInBackground(url) {
    if (typeof GM_openInTab === 'function') {
        GM_openInTab(url, { active: false });
        return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
}
