// raindrop.io 书签管理增强：书签卡片的操作栏只在 `.element-DxJD:hover` 下 display: grid，
// 触屏没有悬停态，手机上等于无法管理书签；标签编辑页的删除叉同理。
// 卡片操作栏收成卡片右上角的 `⋯` 按钮，点它派发 contextmenu 打开站点的
// `.menu-wUeI` 右键菜单，不再平铺操作按钮；卡片点击默认切换原生选中状态（多选），
// 点底部来源/日期信息区打开书签链接，点标题打开编辑。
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

// 卡片右上角的 ⋯ 按钮：CSS 与点击命中区域共用同一组尺寸
const MENU_INSET = 8;
const MENU_WIDTH = 36;
const MENU_HEIGHT = 28;

const STYLE = `
.element-DxJD .about-X3Q4 {
    /* 给卡片右上角的 ⋯ 按钮留位，避免压住标题/文案 */
    padding-inline-end: 52px;
}
.element-DxJD .actions-iba3 {
    /* 不再平铺操作按钮，统一走卡片右上角 ⋯ 右键菜单 */
    display: none !important;
}
/* ⋯ 挂在卡片自身伪元素上：卡片子节点被 React 重渲染也不会丢 */
.element-DxJD::after {
    content: '⋯';
    position: absolute;
    top: ${MENU_INSET}px;
    right: ${MENU_INSET}px;
    z-index: 1;
    display: grid;
    place-items: center;
    width: ${MENU_WIDTH}px;
    height: ${MENU_HEIGHT}px;
    color: inherit;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
}
/* 选择模式自动连 ⋯ 一起让位 */
.selectModeEnabled-RiCw .element-DxJD::after {
    display: none !important;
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

function isContextMenuOpen() {
    return Array.from(document.querySelectorAll('.menu-wUeI')).some(
        (menu) => getComputedStyle(menu).visibility === 'visible'
    );
}

function isCardMenuButtonClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return false;
    // 伪元素点击会落到卡片本身；只有卡片右上角按钮区域内的点击才算
    if (!target.matches('.element-DxJD')) return false;
    if (target.closest('.selectModeEnabled-RiCw')) return false;
    const rect = target.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return !(
        x < rect.width - MENU_INSET - MENU_WIDTH
        || x > rect.width - MENU_INSET
        || y < MENU_INSET
        || y > MENU_INSET + MENU_HEIGHT
    );
}

function isPointInElement(event, el) {
    if (!(el instanceof Element)) return false;
    const rect = el.getBoundingClientRect();
    if (!rect.width && !rect.height) return false;
    return (
        event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom
    );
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
    let menuOpenAtPress = false;
    let suppressLinkFocus = false;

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

    const onMenuPress = (event) => {
        // 站点会在按下阶段先关闭已打开的右键菜单，必须在捕获阶段记下按下瞬间的状态
        menuOpenAtPress = isContextMenuOpen() && isCardMenuButtonClick(event);
    };

    const onCardMenuClick = (event) => {
        if (!isCardMenuButtonClick(event)) return;
        const target = event.target;
        event.preventDefault();
        event.stopPropagation();
        if (menuOpenAtPress) {
            menuOpenAtPress = false;
            // 站点通常已随按下关闭了菜单；若仍在，则补发 Escape 复用站点关闭逻辑
            if (isContextMenuOpen()) {
                document.dispatchEvent(new KeyboardEvent('keydown', {
                    key: 'Escape',
                    code: 'Escape',
                    keyCode: 27,
                    which: 27,
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                }));
            }
            return;
        }
        // 站点把右键菜单绑在铺满卡片的覆盖链接上，必须从它派发 contextmenu 才会触发
        const menuTarget = target.querySelector('.permalink-Wc76') ?? target;
        menuTarget.dispatchEvent(new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: document.defaultView,
            clientX: event.clientX,
            clientY: event.clientY,
            button: 2,
            buttons: 2,
        }));
        // 站点打开菜单时会同步把焦点落到覆盖链接，触发卡片 :focus-within 强调色让 ⋯ 变色；立即失焦恢复原色
        if (menuTarget instanceof HTMLElement && document.activeElement === menuTarget) menuTarget.blur();
    };

    const onCardMouseDown = (event) => {
        suppressLinkFocus = false;
        if (event.defaultPrevented || isCardMenuButtonClick(event)) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        // 原生选择框、站点操作按钮保持自己的按下行为
        if (target.closest('.select-BIuO, .actions-iba3')) return;
        const card = target.closest('.element-DxJD');
        if (!card) return;
        // 底部信息区和标签区是站点官方入口，保留原生按下/聚焦行为
        if (
            isPointInElement(event, card.querySelector('.info-drai.info-H63s'))
            || isPointInElement(event, card.querySelector('.description-G1ZJ .tags-J0JZ'))
        ) return;
        // 不能用 preventDefault 阻止聚焦，否则原生拖拽也会失效；只在随后 focusin 时立即失焦
        suppressLinkFocus = true;
    };

    const onCardLinkFocus = (event) => {
        if (!suppressLinkFocus) return;
        const target = event.target;
        if (!(target instanceof HTMLElement) || !target.matches('.permalink-Wc76')) return;
        // 覆盖链接聚焦会触发卡片 :focus-within 强调色闪烁，同步失焦不产生绘制且不拦原生拖拽
        target.blur();
        suppressLinkFocus = false;
    };

    const onCardMouseUp = () => {
        suppressLinkFocus = false;
    };

    const onCardSelectClick = (event) => {
        if (event.defaultPrevented || isCardMenuButtonClick(event)) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        // 原生选择框/标签自己会切换选中，交给站点处理
        if (target.closest('.select-BIuO')) return;
        // 站点操作按钮自身的点击（如标题触发的编辑按钮）不当作卡片选择
        if (target.closest('.actions-iba3')) return;
        const card = target.closest('.element-DxJD');
        if (!card) return;
        const info = card.querySelector('.info-drai.info-H63s');
        if (isPointInElement(event, info)) {
            // 链接区域：覆盖链接本身就是目标时直接放行，走站点原生打开行为
            if (target.closest('.permalink-Wc76')) return;
            const link = card.querySelector('.permalink-Wc76');
            if (link instanceof HTMLAnchorElement) {
                event.preventDefault();
                event.stopPropagation();
                window.location.assign(link.href);
            }
            return;
        }
        // 标签区保留站点官方点击逻辑，不拦截也不切换选中
        if (isPointInElement(event, card.querySelector('.description-G1ZJ .tags-J0JZ'))) return;
        const title = card.querySelector('.title-yyxF');
        if (isPointInElement(event, title)) {
            const edit = card.querySelector('[data-button="edit"]');
            if (!(edit instanceof HTMLElement)) return;
            event.preventDefault();
            event.stopPropagation();
            // 触发站点原生编辑入口，走站内编辑逻辑而不是卡片链接跳转
            edit.click();
            return;
        }
        const checkbox = card.querySelector('.select-BIuO input[type="checkbox"]');
        if (!(checkbox instanceof HTMLInputElement)) return;
        event.preventDefault();
        event.stopPropagation();
        // 触发站点原生复选框，复用多选状态与选择模式样式，不再走卡片链接跳转
        checkbox.click();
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
    const pressEvent = 'PointerEvent' in window ? 'pointerdown' : 'mousedown';
    document.addEventListener(pressEvent, onMenuPress, true);
    document.addEventListener('mousedown', onCardMouseDown, true);
    document.addEventListener('focusin', onCardLinkFocus, true);
    document.addEventListener('mouseup', onCardMouseUp, true);
    document.addEventListener('click', onCardMenuClick, true);
    document.addEventListener('click', onCardSelectClick, true);
    document.addEventListener('click', onRowClick, true);
    document.addEventListener('touchstart', onTouchStart, options);
    document.addEventListener('touchmove', onTouchMove, options);
    document.addEventListener('touchend', onTouchEnd, options);
    document.addEventListener('touchcancel', onTouchEnd, options);

    return () => {
        style.remove();
        document.removeEventListener(pressEvent, onMenuPress, true);
        document.removeEventListener('mousedown', onCardMouseDown, true);
        document.removeEventListener('focusin', onCardLinkFocus, true);
        document.removeEventListener('mouseup', onCardMouseUp, true);
        document.removeEventListener('click', onCardMenuClick, true);
        document.removeEventListener('click', onCardSelectClick, true);
        document.removeEventListener('click', onRowClick, true);
        document.removeEventListener('touchstart', onTouchStart, options);
        document.removeEventListener('touchmove', onTouchMove, options);
        document.removeEventListener('touchend', onTouchEnd, options);
        document.removeEventListener('touchcancel', onTouchEnd, options);
        clearBridge();
        releaseScrollFreeze();
        pending = null;
    };
}

export const manifest = { id: 'raindrop', order: 90, init: initRaindropHandler };

export default function initRaindropHandler() {
    if (window.location.hostname !== 'app.raindrop.io') return;
    return enable();
}
