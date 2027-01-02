// raindrop.io 书签管理增强：书签卡片的操作栏只在 `.element-DxJD:hover` 下 display: grid，
// 触屏没有悬停态，手机上等于无法管理书签；标签编辑页的删除叉同理。
// 卡片操作栏收成卡片右下角常驻的 `⋯` 按钮，点它触发站点原生编辑按钮进入编辑，
// 不再平铺操作按钮；点卡片任意区域走站点原生铺满整卡的 `.permalink-Wc76` 打开链接；
// 触屏长按卡片触发原生选择框，进入站点多选选择模式。
// 用卡片自身的伪元素做按钮、事件委托处理点击，不插 DOM 节点。
// 侧栏收藏夹的排序/嵌套由站点自带的 react-beautiful-dnd 长按驱动，这里补
// 长按窗口内的手指抖动容错、虚拟列表抬起后的触摸事件转发，以及拖拽时的滚动冻结。
// 样式与监听不对屏幕宽度或设备做限制，所有环境都生效。

// 收藏夹树的拖拽由 react-beautiful-dnd 提供；这两个属性是库契约，不是站点 hash class
const RBD_HANDLE = '[data-rbd-drag-handle-draggable-id]';
// 收藏夹行的展开箭头（站点 class 是构建产物，改版时核对）
const RBD_EXPAND = '.expand-Wpo0';
// 抬起（DRAGGING）后 rbd 会在拖拽克隆上写 position: fixed，用来判断长按已生效
const RBD_LIFTED = '[data-rbd-draggable-id][style*="position: fixed"]';

// 卡片右下角的 ⋯ 按钮：CSS 与点击命中区域共用同一组尺寸
const MENU_INSET = 8;
const MENU_WIDTH = 36;
const MENU_HEIGHT = 28;

// 长按卡片选中（触屏与鼠标左键共用）：按住不动超过该时长触发原生复选框；位移超过阈值视为滚动/拖动。
// 位移容差与 search-engines-jumper 的长按容差（10px）一致：两者同时监听长按，
// 超过该值一起取消，避免只弹出它的跳转条而没选中。
const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_PX = 10;

const STYLE = `
.element-DxJD .actions-iba3 {
    /* 不再平铺操作按钮，统一走卡片右下角 ⋯ 进编辑页 */
    display: none !important;
}
/* 底部详情区右侧留位，避免卡片右下角 ⋯ 压住域名/日期 */
.element-DxJD .info-drai.info-H63s {
    padding-inline-end: 52px;
}
/* ⋯ 挂在卡片自身伪元素上：卡片子节点被 React 重渲染也不会丢 */
.element-DxJD::after {
    content: '⋯';
    position: absolute;
    right: ${MENU_INSET}px;
    bottom: ${MENU_INSET}px;
    z-index: 2;
    display: grid;
    place-items: center;
    width: ${MENU_WIDTH}px;
    height: ${MENU_HEIGHT}px;
    color: inherit;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
}

/* 标签编辑页：删除叉同样只在 :hover 下出现，改为常显 */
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

function isDragLifted() {
    return Boolean(document.querySelector(RBD_LIFTED));
}

function isCardMenuPoint(card, clientX, clientY) {
    const rect = card.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    return !(
        x < rect.width - MENU_INSET - MENU_WIDTH
        || x > rect.width - MENU_INSET
        || y < rect.height - MENU_INSET - MENU_HEIGHT
        || y > rect.height - MENU_INSET
    );
}

function isCardMenuButtonClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return false;
    // 伪元素点击会落到卡片本身；只有卡片右下角按钮区域内的点击才算
    if (!target.matches('.element-DxJD')) return false;
    return isCardMenuPoint(target, event.clientX, event.clientY);
}

function triggerEdit(card) {
    const edit = card.querySelector('[data-button="edit"]');
    if (!(edit instanceof HTMLElement)) return false;
    edit.click();
    return true;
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
    style.textContent = `${STYLE}
/* 触屏长按卡片选中：关掉 iOS 长按链接预览/文字选择，避免和选中手势打架 */
@media (hover: none), (pointer: coarse) {
    .element-DxJD, .element-DxJD * {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
    }
}
/* 长按时不要弹出文字选择/系统菜单（iOS 的 callout），拖拽由 rbd 接管 */
${RBD_HANDLE} {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
}`;
    document.head.appendChild(style);

    let pending = null;
    let bridge = null;
    let scrollFreeze = null;
    let longPress = null;
    // 长按触发选中后吞掉随后的那次 click，避免同时打开书签链接
    let suppressCardClick = null;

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
        if (!isCardMenuButtonClick(event)) return;
        const target = event.target;
        if (!(target.querySelector('[data-button="edit"]') instanceof HTMLElement)) return;
        event.preventDefault();
        event.stopPropagation();
        triggerEdit(target);
    };

    // 长按触发选中后浏览器仍会派发一次 click，捕获阶段吞掉，避免同时打开书签链接
    const onCardSuppressClick = (event) => {
        if (!suppressCardClick) return;
        const active = performance.now() <= suppressCardClick.until
            && event.target instanceof Element
            && event.target.closest('.element-DxJD') !== null;
        suppressCardClick = null;
        if (!active) return;
        event.preventDefault();
        event.stopPropagation();
    };

    const cancelLongPress = () => {
        if (!longPress) return;
        clearTimeout(longPress.timer);
        longPress = null;
    };

    const beginCardLongPress = (target, clientX, clientY) => {
        if (!(target instanceof Element)) return;
        const card = target.closest('.element-DxJD');
        if (!card) return;
        // 原生选择框、标签区、操作栏、表单控件和 ⋯ 按钮不参与长按选中
        if (target.closest('.select-BIuO, .actions-iba3, .description-G1ZJ .tags-J0JZ, button, input, textarea, select, [contenteditable], [role="button"]')) return;
        if (isCardMenuPoint(card, clientX, clientY)) return;
        const checkbox = card.querySelector('.select-BIuO input[type="checkbox"]');
        if (!(checkbox instanceof HTMLInputElement)) return;
        const timer = setTimeout(() => {
            longPress = null;
            if (!card.isConnected || !checkbox.isConnected) return;
            // 触发站点原生复选框：切换选中并进入 .selectModeEnabled 选择模式
            checkbox.click();
            suppressCardClick = { card, until: performance.now() + 1000 };
        }, LONG_PRESS_MS);
        longPress = { x: clientX, y: clientY, timer };
    };

    const onCardTouchStart = (event) => {
        cancelLongPress();
        // 上一次长按没有派生 click 时残留的抑制标记，在新触摸开始时清掉
        suppressCardClick = null;
        if (event.touches.length !== 1) return;
        const touch = event.touches[0];
        beginCardLongPress(event.target, touch.clientX, touch.clientY);
    };

    const onCardTouchMove = (event) => {
        if (!longPress) return;
        if (event.touches.length !== 1) {
            cancelLongPress();
            return;
        }
        const touch = event.touches[0];
        if (Math.hypot(touch.clientX - longPress.x, touch.clientY - longPress.y) > LONG_PRESS_MOVE_PX) {
            cancelLongPress();
        }
    };

    const onCardTouchEnd = () => {
        cancelLongPress();
    };

    // 桌面鼠标左键长按卡片与触屏长按同义；触控产生的 pointerdown 交给上面的 touch 逻辑
    const onCardPointerDown = (event) => {
        if (event.pointerType !== 'mouse') return;
        suppressCardClick = null;
        if (event.button !== 0 || !event.isPrimary) return;
        cancelLongPress();
        beginCardLongPress(event.target, event.clientX, event.clientY);
    };

    const onCardPointerMove = (event) => {
        if (event.pointerType !== 'mouse' || !longPress) return;
        if (Math.hypot(event.clientX - longPress.x, event.clientY - longPress.y) > LONG_PRESS_MOVE_PX) {
            cancelLongPress();
        }
    };

    const onCardPointerEnd = (event) => {
        if (event.pointerType !== 'mouse') return;
        cancelLongPress();
    };

    const onCardDragStart = () => {
        cancelLongPress();
    };

    const onCardWindowBlur = () => {
        cancelLongPress();
    };

    // 长按触发选中时压住系统菜单（安卓长按链接预览/文本选择）
    const onCardContextMenu = (event) => {
        if (!longPress && !suppressCardClick) return;
        const target = event.target;
        if (!(target instanceof Element) || !target.closest('.element-DxJD')) return;
        event.preventDefault();
        event.stopPropagation();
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
    document.addEventListener('click', onCardSuppressClick, true);
    document.addEventListener('click', onRowClick, true);
    document.addEventListener('contextmenu', onCardContextMenu, true);
    document.addEventListener('touchstart', onCardTouchStart, options);
    document.addEventListener('touchmove', onCardTouchMove, options);
    document.addEventListener('touchend', onCardTouchEnd, options);
    document.addEventListener('touchcancel', onCardTouchEnd, options);
    document.addEventListener('pointerdown', onCardPointerDown, options);
    document.addEventListener('pointermove', onCardPointerMove, options);
    document.addEventListener('pointerup', onCardPointerEnd, options);
    document.addEventListener('pointercancel', onCardPointerEnd, options);
    document.addEventListener('dragstart', onCardDragStart, true);
    window.addEventListener('blur', onCardWindowBlur);
    document.addEventListener('touchstart', onTouchStart, options);
    document.addEventListener('touchmove', onTouchMove, options);
    document.addEventListener('touchend', onTouchEnd, options);
    document.addEventListener('touchcancel', onTouchEnd, options);

    return () => {
        style.remove();
        document.removeEventListener('click', onCardMenuClick, true);
        document.removeEventListener('click', onCardSuppressClick, true);
        document.removeEventListener('click', onRowClick, true);
        document.removeEventListener('contextmenu', onCardContextMenu, true);
        document.removeEventListener('touchstart', onCardTouchStart, options);
        document.removeEventListener('touchmove', onCardTouchMove, options);
        document.removeEventListener('touchend', onCardTouchEnd, options);
        document.removeEventListener('touchcancel', onCardTouchEnd, options);
        document.removeEventListener('pointerdown', onCardPointerDown, options);
        document.removeEventListener('pointermove', onCardPointerMove, options);
        document.removeEventListener('pointerup', onCardPointerEnd, options);
        document.removeEventListener('pointercancel', onCardPointerEnd, options);
        document.removeEventListener('dragstart', onCardDragStart, true);
        window.removeEventListener('blur', onCardWindowBlur);
        document.removeEventListener('touchstart', onTouchStart, options);
        document.removeEventListener('touchmove', onTouchMove, options);
        document.removeEventListener('touchend', onTouchEnd, options);
        document.removeEventListener('touchcancel', onTouchEnd, options);
        clearBridge();
        releaseScrollFreeze();
        cancelLongPress();
        pending = null;
        suppressCardClick = null;
    };
}

export const manifest = { id: 'raindrop', order: 90, init: initRaindropHandler };

export default function initRaindropHandler() {
    if (window.location.hostname !== 'app.raindrop.io') return;
    return enable();
}
