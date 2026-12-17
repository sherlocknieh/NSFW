import ElementTracker from '../core/ElementTracker.js';

// 知乎站点 class 是 hashed 构建产物；私信入口以 href 为稳定契约。
// 入口第一个子项是图标容器，未读数字徽标是紧跟在 svg 后的绝对定位 div。
const MESSAGE_ENTRY_SELECTOR = ':is(a, button)[href$="/messages"]';
const MESSAGE_BADGE_SELECTOR = `${MESSAGE_ENTRY_SELECTOR} > div:first-child > svg + div`;
const MESSAGE_LABEL_RE = /^\d+\+?条私信$/;
const TITLE_NOTICE_RE = /^\s*[（(]\s*\d+\+?\s*封私信\s*[)）]\s*/;

const STYLE = `${MESSAGE_BADGE_SELECTOR} {
    display: none !important;
}`;

export const manifest = { id: 'zhihu', order: 110, init: initZhihuHandler };

export default function initZhihuHandler() {
    const { hostname } = window.location;
    if (hostname !== 'zhihu.com' && !hostname.endsWith('.zhihu.com')) return;

    // 只隐藏数字徽标，保留「私信」入口与点击跳转。
    const style = document.createElement('style');
    style.dataset.nsfwZhihu = '1';
    style.textContent = STYLE;
    document.head.appendChild(style);

    // aria-label 里也带未读条数；按钮保留，只把无障碍名称还原为「私信」。
    const originalLabels = new Map();
    const normalizeLabel = (entry) => {
        const label = entry.getAttribute('aria-label');
        if (!label || !MESSAGE_LABEL_RE.test(label)) return;
        originalLabels.set(entry, label);
        entry.setAttribute('aria-label', '私信');
    };
    new ElementTracker().track(MESSAGE_ENTRY_SELECTOR, normalizeLabel);
    const labelObserver = new MutationObserver(mutations => {
        for (const mutation of mutations) normalizeLabel(mutation.target);
    });
    labelObserver.observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-label'],
    });

    // 知乎随未读私信数重写 <title>；每次变化都剥掉前缀，保留原始标题供清理时还原。
    let lastRawTitle = null;
    let lastCleanTitle = null;
    function syncTitle() {
        const current = document.title;
        // 自己写入的干净标题会再触发一次 observer，不能把还原用的原始标题清掉。
        if (lastRawTitle && current === lastCleanTitle) return;
        if (!TITLE_NOTICE_RE.test(current)) {
            lastRawTitle = null;
            lastCleanTitle = null;
            return;
        }
        const clean = current.replace(TITLE_NOTICE_RE, '');
        if (!clean) return;
        lastRawTitle = current;
        lastCleanTitle = clean;
        document.title = clean;
    }
    const titleObserver = new MutationObserver(syncTitle);
    titleObserver.observe(document.head, { subtree: true, childList: true, characterData: true });
    syncTitle();

    return () => {
        style.remove();
        labelObserver.disconnect();
        titleObserver.disconnect();
        for (const [entry, label] of originalLabels) {
            if (entry.getAttribute('aria-label') === '私信') entry.setAttribute('aria-label', label);
        }
        if (lastRawTitle && document.title === lastCleanTitle) document.title = lastRawTitle;
    };
}
