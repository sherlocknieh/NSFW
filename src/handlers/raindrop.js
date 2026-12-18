// raindrop.io 触屏增强：书签卡片的操作栏只在 `.element-DxJD:hover` 下 display: grid，
// 触屏没有悬停态，手机上等于无法管理书签；标签编辑页的删除叉同理。
// 窄屏下卡片操作栏收成文字块 `.about-X3Q4` 右上角的 `⋯` 按钮，点它直接进入编辑页，
// 不再平铺三个操作按钮。用站点操作栏容器上的伪元素做按钮、事件委托处理点击，
// 不往 React 管理的 about 里插节点（插进去会被重渲染抹掉）。
// 侧栏收藏夹的排序/嵌套由站点自带的 react-beautiful-dnd 长按驱动，这里补
// 长按窗口内的手指抖动容错、虚拟列表抬起后的触摸事件转发，以及拖拽时的滚动冻结。
// 只对触屏或窄屏生效，其余环境不注入样式。

const MOBILE_QUERY = '(hover: none), (pointer: coarse), (max-width: 767px)';

// 收藏夹树的拖拽由 react-beautiful-dnd 提供；这两个属性是库契约，不是站点 hash class
const RBD_HANDLE = '[data-rbd-drag-handle-draggable-id]';
// 收藏夹行的展开箭头（站点 class 是构建产物，改版时核对）
const RBD_EXPAND = '.expand-Wpo0';
// 抬起（DRAGGING）后 rbd 会在拖拽克隆上写 position: fixed，用来判断长按已生效
const RBD_LIFTED = '[data-rbd-draggable-id][style*="position: fixed"]';

const STYLE = `
.element-DxJD .about-X3Q4 {
    /* 给文字块右侧的 ⋯ 按钮留位，避免压住文字 */
    padding-inline-end: 52px;
}
.element-DxJD .actions-iba3 {
    /* 站点原本 position: absolute; top/right: var(--padding-medium)，只在悬停时 display: grid */
    position: absolute;
    inset: auto;
    top: var(--nsfw-rd-top, var(--padding-medium, 16px));
    right: var(--nsfw-rd-right, var(--padding-medium, 16px));
    z-index: 1;
    display: block !important;
    width: 36px;
    height: 28px;
    margin: 0;
    padding: 0;
}
/* 窄屏不再平铺操作按钮，统一走右上角 ⋯ 进编辑页 */
.element-DxJD .actions-iba3 > * { display: none !important; }
.element-DxJD .actions-iba3::after {
    content: '⋯';
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    border: 1px solid rgba(128, 128, 128, 0.35);
    border-radius: 4px;
    color: inherit;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
}

/* 标签编辑页：删除叉同样只在 :hover 下出现，触屏上换成常显 */
.token-IUgz .close-kBsL { display: block !important; }
.token-IUgz .icon-IS5D { display: none !important; }
`;

// 侧栏收藏夹排序/嵌套走 react-beautiful-dnd 的触摸传感器：长按 120ms 后进入
// DRAGGING，但等待期间只要收到一次 touchmove 就当作「用户想滚动」取消拖拽。
// 手机上手指几乎不可能 120ms 一动不动，于是长按总被这一下抖动取消。
// 做法：在长按窗口内、位移还很小的时候只在捕获阶段截住 touchmove，rbd 收不到
// 取消信号；不 preventDefault，原生滚动的判断和滚动本身完全不受影响。
// 位移超过阈值（确实想滚动）或 rbd 已经抬起（出现 fixed 克隆）就立刻放行。
const JITTER_PX = 8;
const PENDING_SAFETY_MS = 250;
const BRIDGE_EVENTS = ['touchmove', 'touchend', 'touchcancel'];

let cleanup = null;

function isDragLifted() {
    return Boolean(document.querySelector(RBD_LIFTED));
}

function findScrollParent(el) {
    let node = el?.parentElement;
    while (node && node !== document.body) {
        const style = getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) return node;
        node = node.parentElement;
    }
    return null;
}

function enable() {
    const style = document.createElement('style');
    style.dataset.nsfwRd = '1';
    // 整个规则包在媒体查询里，样式只在该环境生效，注入本身不改变桌面布局
    style.textContent = `@media ${MOBILE_QUERY} {${STYLE}
/* 长按时不要弹出文字选择/系统菜单（iOS 的 callout），拖拽由 rbd 接管 */
${RBD_HANDLE} {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
}}`;
    document.head.appendChild(style);

    let pending = null;
    let bridge = null;
    let scrollFreeze = null;

    // ⋯ 按钮锚定到文字块 .about-X3Q4 的右侧并垂直居中：不同视图里文字块
    // 可能在图片下方（卡片）或图片右侧（列表），高度也随文案变化，所以按实际几何位置算。
    const menuHeight = 28;
    const placeMenu = (card, about, actions) => {
        const cardRect = card.getBoundingClientRect();
        const aboutRect = about.getBoundingClientRect();
        if (!aboutRect.height) return;
        const top = aboutRect.top - cardRect.top + (aboutRect.height - menuHeight) / 2;
        const right = cardRect.right - aboutRect.right + 8;
        actions.style.setProperty('--nsfw-rd-top', `${Math.max(4, top)}px`);
        actions.style.setProperty('--nsfw-rd-right', `${Math.max(8, right)}px`);
    };
    const positioned = new WeakSet();
    const resizeObserver = typeof ResizeObserver === 'function'
        ? new ResizeObserver((entries) => {
            for (const entry of entries) {
                const card = entry.target.closest('.element-DxJD') || entry.target;
                const about = card.querySelector('.about-X3Q4');
                const actions = card.querySelector('.actions-iba3');
                if (about && actions) placeMenu(card, about, actions);
            }
        })
        : null;
    const syncMenus = () => {
        for (const card of document.querySelectorAll('.element-DxJD')) {
            if (positioned.has(card)) continue;
            const about = card.querySelector('.about-X3Q4');
            const actions = card.querySelector('.actions-iba3');
            if (!about || !actions) continue;
            positioned.add(card);
            placeMenu(card, about, actions);
            resizeObserver?.observe(card);
            resizeObserver?.observe(about);
        }
    };
    let menuFrame = 0;
    const scheduleSyncMenus = () => {
        if (menuFrame) return;
        menuFrame = requestAnimationFrame(() => {
            menuFrame = 0;
            syncMenus();
        });
    };
    syncMenus();
    const menuObserver = new MutationObserver(scheduleSyncMenus);
    menuObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', scheduleSyncMenus, { passive: true });

    // rbd 在指针进入容器边缘 25% 后开始加速自动滚动，手机上会越滚越快，
    // 落点很难控制，虚拟列表滚动还会回收行。触摸一开始就把列表滚动位置钉住，
    // 要拖到更远的位置先滚动再开始拖；手指移动超过阈值时放开，正常滚动不受影响。
    const releaseScrollFreeze = () => {
        if (!scrollFreeze) return;
        scrollFreeze.el.removeEventListener('scroll', scrollFreeze.onScroll);
        scrollFreeze = null;
    };

    const freezeScroll = (el) => {
        if (scrollFreeze || !el) return;
        const top = el.scrollTop;
        let locked = false;
        const onScroll = () => {
            if (locked) return;
            if (el.scrollTop === top) return;
            locked = true;
            el.scrollTop = top;
            requestAnimationFrame(() => {
                locked = false;
            });
        };
        el.addEventListener('scroll', onScroll, { passive: true });
        scrollFreeze = { el, onScroll };
    };

    const clearBridge = () => {
        if (!bridge) return;
        for (const type of BRIDGE_EVENTS) bridge.target.removeEventListener(type, onBridgedEvent);
        bridge = null;
    };

    const onBridgedEvent = (event) => {
        if (!bridge) return;
        const target = bridge.target;
        const ended = event.type !== 'touchmove';
        // 节点还在文档里：事件会正常冒泡到 window，rbd 已经能收到，不重复转发
        if (target.isConnected) {
            if (ended) clearBridge();
            return;
        }
        // 节点被移除但不是拖拽抬起（例如列表重渲染）：不要吞掉点击，直接放弃转发
        if (!isDragLifted()) {
            if (ended) clearBridge();
            return;
        }
        // rbd 虚拟列表抬起时会把原节点克隆替换掉，真实 touchmove/touchend 仍以被移除的
        // 节点为目标，不再冒泡到 window，rbd 的 window 监听收不到，第一次长按就拖不动。
        // 这里手动把事件转发到 document（会继续冒泡到 window），并阻止原生滚动和拖拽后的 click。
        freezeScroll(bridge.scrollEl);
        event.preventDefault();
        const forwarded = new TouchEvent(event.type, {
            touches: Array.from(event.touches),
            targetTouches: Array.from(event.targetTouches),
            changedTouches: Array.from(event.changedTouches),
            bubbles: true,
            cancelable: true,
            composed: true,
        });
        // 标记一下，避免下面自己的捕获监听再把它当成新的触摸处理
        forwarded.nsfwRdForwarded = true;
        document.dispatchEvent(forwarded);
        if (ended) {
            clearBridge();
            releaseScrollFreeze();
        }
    };

    const watchTarget = (target, scrollEl) => {
        clearBridge();
        bridge = { target, scrollEl };
        for (const type of BRIDGE_EVENTS) {
            target.addEventListener(type, onBridgedEvent, { passive: false });
        }
    };

    const onTouchStart = (event) => {
        pending = null;
        if (event.touches.length !== 1) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        const handle = target.closest(RBD_HANDLE);
        if (!handle) return;
        // 行内的 ⋯ 菜单、表单控件仍走普通触摸；行表面那层铺满整行的
        // <a class="superLink"> 点击链接不算交互控件——rbd 自己也不拦 <a>，
        // 而且真实手指落点基本都是这层链接，排除它会让整段拖拽增强全部失效。
        const interactive = target.closest('button, input, textarea, select, [contenteditable], [role="button"]');
        if (interactive && interactive !== handle) return;
        const touch = event.touches[0];
        const scrollEl = findScrollParent(handle);
        // 上一次手势如果没收到结束事件，先清掉旧冻结；正在拖拽时不要动
        if (!isDragLifted()) releaseScrollFreeze();
        freezeScroll(scrollEl);
        pending = { x: touch.clientX, y: touch.clientY, at: performance.now(), scrollEl };
        watchTarget(target, scrollEl);
    };

    const onTouchMove = (event) => {
        if (event.nsfwRdForwarded) return;
        if (!pending) return;
        if (event.touches.length !== 1) {
            pending = null;
            return;
        }
        const touch = event.touches[0];
        // 滚动意图：放行，让 rbd 照常取消 pending，原生滚动接管
        if (Math.hypot(touch.clientX - pending.x, touch.clientY - pending.y) > JITTER_PX) {
            if (!isDragLifted()) releaseScrollFreeze();
            pending = null;
            return;
        }
        // 已经抬起：后续移动必须交给 rbd，并冻结列表滚动
        if (isDragLifted()) {
            freezeScroll(pending.scrollEl);
            pending = null;
            return;
        }
        // 等待超时：不再拦截，交给 rbd
        if (performance.now() - pending.at > PENDING_SAFETY_MS) {
            pending = null;
            return;
        }
        // 只截断 rbd 的取消信号；不 preventDefault，浏览器滚动判断不受影响
        event.stopPropagation();
    };

    const onTouchEnd = (event) => {
        if (event.nsfwRdForwarded) return;
        pending = null;
        releaseScrollFreeze();
    };

    const onCardMenuClick = (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const actions = target.closest('.element-DxJD .actions-iba3');
        // 只有点在容器本身（即 ⋯ 伪元素）时接管；站点原生按钮保持原行为
        if (!actions || target !== actions) return;
        const edit = actions.querySelector('[data-button="edit"]');
        if (!edit) return;
        event.preventDefault();
        event.stopPropagation();
        if (edit instanceof HTMLAnchorElement && edit.href) {
            window.location.href = edit.href;
        } else if (edit instanceof HTMLElement) {
            edit.click();
        }
    };

    const onRowClick = (event) => {
        if (event.defaultPrevented) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        const handle = target.closest(RBD_HANDLE);
        if (!handle) return;
        // 展开箭头、⋯ 菜单、表单控件保持原行为
        const control = target.closest(`${RBD_EXPAND}, [role="button"], button, input, textarea, select, [contenteditable]`);
        if (control && control !== handle) return;
        // 只有带子收藏夹的行才有 collapsed-/expanded- 状态；没有子目录的收藏夹
        // 再次点击仍按原逻辑导航，不吞掉点击。
        const item = handle.querySelector('[role=listitem]');
        if (!item) return;
        const expandable = item.className.split(/\s+/).some((name) => name.startsWith('collapsed-') || name.startsWith('expanded-'));
        if (!expandable) return;
        const expand = handle.querySelector(RBD_EXPAND);
        if (!expand) return;
        const link = handle.querySelector('a[href]');
        if (!link) return;
        let path;
        try {
            path = new URL(link.href, location.href).pathname;
        } catch {
            return;
        }
        // 只改「当前已选中的收藏夹」：再次点击图标/标题区域切换展开/收起，
        // 未选中的行仍然正常导航。行表面是铺满整行的覆盖链接，所以点击图标和标题都会走到这里。
        if (path !== location.pathname) return;
        event.preventDefault();
        event.stopPropagation();
        // 站点的展开箭头要完整 mousedown → mouseup → click 才会切换；
        // 直接用 expand.click() 不会响应。mousedown 在 document 冒泡阶段截住，
        // 让 React 的处理先跑、但不要冒泡到 window 触发 rbd 的鼠标拖拽。
        const swallowMouseDown = (downEvent) => downEvent.stopPropagation();
        const fire = (type, buttons) => expand.dispatchEvent(new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            view: document.defaultView,
            button: 0,
            buttons,
        }));
        document.addEventListener('mousedown', swallowMouseDown);
        try {
            fire('mousedown', 1);
        } finally {
            document.removeEventListener('mousedown', swallowMouseDown);
        }
        fire('mouseup', 0);
        fire('click', 0);
    };

    const options = { capture: true, passive: true };
    document.addEventListener('click', onCardMenuClick, true);
    document.addEventListener('click', onRowClick, true);
    document.addEventListener('touchstart', onTouchStart, options);
    document.addEventListener('touchmove', onTouchMove, options);
    document.addEventListener('touchend', onTouchEnd, options);
    document.addEventListener('touchcancel', onTouchEnd, options);

    return () => {
        style.remove();
        document.removeEventListener('click', onCardMenuClick, true);
        document.removeEventListener('click', onRowClick, true);
        document.removeEventListener('touchstart', onTouchStart, options);
        document.removeEventListener('touchmove', onTouchMove, options);
        document.removeEventListener('touchend', onTouchEnd, options);
        document.removeEventListener('touchcancel', onTouchEnd, options);
        clearBridge();
        releaseScrollFreeze();
        menuObserver.disconnect();
        resizeObserver?.disconnect();
        if (menuFrame) cancelAnimationFrame(menuFrame);
        window.removeEventListener('resize', scheduleSyncMenus);
        pending = null;
    };
}

export const manifest = { id: 'raindrop', order: 90, init: initRaindropHandler };

export default function initRaindropHandler() {
    if (window.location.hostname !== 'app.raindrop.io') return;
    const media = window.matchMedia(MOBILE_QUERY);
    const sync = () => {
        if (media.matches) {
            if (!cleanup) cleanup = enable();
        } else if (cleanup) {
            cleanup();
            cleanup = null;
        }
    };
    sync();
    // 旧版 Safari 只有 addListener/removeListener
    const listen = media.addEventListener ? 'addEventListener' : 'addListener';
    const unlisten = media.addEventListener ? 'removeEventListener' : 'removeListener';
    media[listen]('change', sync);
    return () => {
        media[unlisten]('change', sync);
        cleanup?.();
        cleanup = null;
    };
}
