// 打开会话自动回顶：进入、刷新或 SPA 切到另一条会话时，把消息区滚回顶部。
import {
    OFFICIAL_CHAT_SCROLL_VIEWPORT_SELECTOR,
    OFFICIAL_SIDEBAR_SELECTOR,
} from './constants.js';
import { readConversationId } from './conversation-api.js';
import { onSettled } from './hydration.js';

// 官方用 Base UI ScrollArea 渲染消息区；侧栏复用同一个 data-slot，必须排除 aside。
function findMessageScroller() {
    const candidates = [...document.querySelectorAll(OFFICIAL_CHAT_SCROLL_VIEWPORT_SELECTOR)]
        .filter(el => !el.closest(OFFICIAL_SIDEBAR_SELECTOR) && el.getBoundingClientRect().width > 0);
    if (candidates.length) {
        return candidates.reduce((best, el) => (
            el.clientWidth * el.clientHeight > best.clientWidth * best.clientHeight ? el : best
        ));
    }
    // data-slot 消失时，退回到非侧栏 <main> 内可纵向滚动的区域
    return [...document.querySelectorAll('main div')].find(el => (
        !el.closest(OFFICIAL_SIDEBAR_SELECTOR)
        && el.getBoundingClientRect().width > 0
        && /(auto|scroll)/.test(getComputedStyle(el).overflowY)
    )) || null;
}

export function createScrollTopOnOpen() {
    let pending = false;
    let frame = 0;
    let lastCid = readConversationId();

    // 站点异步加载完消息后可能又把滚动位置恢复到底部；用户一操作就让位
    const cancelEvents = ['pointerdown', 'wheel', 'touchstart', 'keydown'];

    function applyTop() {
        const scroller = findMessageScroller();
        if (!scroller) return false;
        if (scroller.scrollTop !== 0) scroller.scrollTop = 0;
        return true;
    }

    function stopPending() {
        pending = false;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
    }

    // 首次加载时滚动容器可能晚于脚本挂载，等它出现后再回到顶部
    function beginTop() {
        stopPending();
        pending = true;
        const retry = () => {
            frame = 0;
            if (!pending || applyTop()) return;
            frame = requestAnimationFrame(retry);
        };
        retry();
    }

    function onScroll(event) {
        if (!pending) return;
        const target = event.target;
        if (!(target instanceof Element) || target !== findMessageScroller()) return;
        if (target.scrollTop !== 0) target.scrollTop = 0;
    }

    function onUserInput() {
        stopPending();
    }

    function syncConversation() {
        const cid = readConversationId();
        if (cid === lastCid) return;
        lastCid = cid;
        if (cid) beginTop();
        else stopPending();
    }

    const originalPush = history.pushState;
    const originalReplace = history.replaceState;
    const pushWrapper = function (...args) {
        const result = originalPush.apply(this, args);
        syncConversation();
        return result;
    };
    const replaceWrapper = function (...args) {
        const result = originalReplace.apply(this, args);
        syncConversation();
        return result;
    };
    history.pushState = pushWrapper;
    history.replaceState = replaceWrapper;

    for (const type of cancelEvents) {
        window.addEventListener(type, onUserInput, { capture: true, passive: true });
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('popstate', syncConversation);
    const unsubscribeSettled = onSettled(() => {
        if (lastCid) beginTop();
    });

    return {
        api: {},
        dispose: () => {
            unsubscribeSettled();
            stopPending();
            if (history.pushState === pushWrapper) history.pushState = originalPush;
            if (history.replaceState === replaceWrapper) history.replaceState = originalReplace;
            for (const type of cancelEvents) {
                window.removeEventListener(type, onUserInput, { capture: true });
            }
            document.removeEventListener('scroll', onScroll, { capture: true });
            window.removeEventListener('popstate', syncConversation);
        },
    };
}
