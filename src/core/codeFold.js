// 共用代码块折叠：默认把长代码块收成一行，点「展开代码 / 收起代码」切换完整显示。
// 可见高度按实际行高和内边距现算，不写死像素；站点流式重绘后补回操作行，折叠状态随节点保留。
const ENSURE_MS = 150;
const PEEK_LINES = 1;
// scrollHeight 与一行高度相差太小时不值得出现折叠入口
const OVERFLOW_SLACK = 3;

function buildStyle({ scope, collapsedClass, peekVar, actionsSelector, toggleSelector, actionsMargin }) {
    const collapsed = `${scope ? `${scope} ` : ''}.${collapsedClass}`;
    return `
${collapsed} {
    max-height: var(${peekVar});
    overflow: hidden;
    cursor: pointer;
}
${actionsSelector} {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
    margin: ${actionsMargin};
}
${actionsSelector} button {
    display: flex;
    width: max-content;
    padding: 1px 10px;
    border: 1px solid var(--border, rgba(127, 127, 127, .28));
    border-radius: 999px;
    background: var(--muted, rgba(127, 127, 127, .08));
    color: var(--muted-foreground, #6b7280);
    font: inherit;
    font-size: 12px;
    line-height: 20px;
    cursor: pointer;
    user-select: none;
}
${actionsSelector} button:hover {
    color: var(--foreground, #111);
    background: var(--border, rgba(127, 127, 127, .2));
}
${actionsSelector} button:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 1px;
}
${toggleSelector}[hidden] { display: none; }
`;
}

export function createCodeFold({
    blockSelector,
    mountOf = block => block,
    actionsHostOf: customActionsHostOf = null,
    placeActions: customPlaceActions = null,
    styleId,
    scope = '',
    collapsedClass,
    peekVar,
    attrs,
    labels = {},
    copy = null,
    selectors = {},
    canMutate = () => true,
    onSettled = () => () => {},
    observeCharacterData = false,
    actionsMargin = '0.2rem 0 -0.55rem',
    logPrefix = '[CodeFold]',
}) {
    const actionsHostOf = customActionsHostOf || (block => mountOf(block)?.parentElement || null);
    const placeActions = customPlaceActions
        || ((actions, block) => mountOf(block)?.insertAdjacentElement('beforebegin', actions));
    const text = {
        copy: labels.copy || '复制',
        expand: labels.expand || '展开代码',
        collapse: labels.collapse || '收起代码',
    };
    const actionsSelector = selectors.actions || `[${attrs.actions}]`;
    const copySelector = selectors.copy || (copy && attrs.copy ? `button[${attrs.copy}]` : '');
    const toggleSelector = selectors.toggle || `button[${attrs.toggle}]`;
    const styleText = buildStyle({
        scope,
        collapsedClass,
        peekVar,
        actionsSelector,
        toggleSelector,
        actionsMargin,
    });

    let nextId = 0;
    let timer = 0;

    function ensureStyle() {
        if (document.getElementById(styleId)) return;
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = styleText;
        document.head.appendChild(style);
    }

    function codeId(block) {
        let id = block.getAttribute(attrs.id);
        if (!id) {
            nextId += 1;
            id = String(nextId);
            block.setAttribute(attrs.id, id);
        }
        return id;
    }

    function actionsOf(block) {
        const id = block.getAttribute(attrs.id);
        if (!id) return null;
        return actionsHostOf(block)?.querySelector(`${actionsSelector}[${attrs.actionsFor}="${id}"]`) || null;
    }

    function codeText(block) {
        return (block.querySelector('code') || block.querySelector('pre') || block).textContent || '';
    }

    // 第一行文字实际离块顶多远。不同字体的行盒内空隙不一样，按 CSS 行高估算
    // 会多露几个像素，所以用 Range 量文字首行；只取前 200 字，长代码也只量一次。
    function firstLineTop(block) {
        const blockTop = block.getBoundingClientRect().top;
        const range = document.createRange();
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const length = (node.nodeValue || '').length;
            if (!length) continue;
            range.setStart(node, 0);
            range.setEnd(node, Math.min(length, 200));
            for (const rect of range.getClientRects()) {
                if (rect.height > 0) return rect.top - blockTop;
            }
        }
        return null;
    }

    // 下边框落在第二行字的顶边：按文字首行位置 + 一行行高算，再退 1px，
    // 避免字体抗锯齿让第二行露出发丝一样的几像素。
    function peekHeight(block) {
        const code = block.querySelector('code') || block.querySelector('pre') || block;
        const codeStyle = getComputedStyle(code);
        const fontSize = parseFloat(codeStyle.fontSize) || 14;
        const lineHeight = parseFloat(codeStyle.lineHeight) || fontSize * 1.5;
        const top = firstLineTop(block);
        if (top !== null) {
            return Math.max(1, Math.floor(top + lineHeight * PEEK_LINES) - 1);
        }
        const leading = Math.max(0, lineHeight - fontSize) / 2;
        const blockStyle = getComputedStyle(block);
        const paddingTop = parseFloat(blockStyle.paddingTop) || 0;
        const border = (parseFloat(blockStyle.borderTopWidth) || 0)
            + (parseFloat(blockStyle.borderBottomWidth) || 0);
        return Math.max(1, Math.floor(border + paddingTop + lineHeight * PEEK_LINES + leading) - 1);
    }

    function createButton(attr, label) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute(attr, '');
        if (label !== undefined) button.textContent = label;
        return button;
    }

    function ensureActions(block, id, canFold, collapsed) {
        let actions = actionsOf(block);
        if (!actions) {
            const host = actionsHostOf(block);
            if (!host || !canMutate(host)) return null;
            actions = document.createElement('div');
            actions.setAttribute(attrs.actions, '');
            actions.setAttribute(attrs.actionsFor, id);
            if (copySelector) {
                actions.append(createButton(attrs.copy, text.copy));
            }
            actions.append(createButton(attrs.toggle));
            // 操作行插在代码块或卡片头部内，具体位置由站点适配器决定
            placeActions(actions, block);
        }
        const fold = actions.querySelector(toggleSelector);
        if (!fold) return actions;
        fold.hidden = !canFold;
        if (canFold) {
            const label = collapsed ? text.expand : text.collapse;
            if (fold.textContent !== label) fold.textContent = label;
            fold.setAttribute('aria-expanded', String(!collapsed));
        }
        return actions;
    }

    function syncBlock(block) {
        if (!canMutate(block)) return;
        const id = codeId(block);
        const peek = peekHeight(block);
        const peekValue = `${peek}px`;
        if (block.style.getPropertyValue(peekVar) !== peekValue) {
            block.style.setProperty(peekVar, peekValue);
        }

        // scrollHeight 量的是收起后仍被隐藏的完整内容；不超过一行就不需要折叠入口
        const canFold = block.scrollHeight > peek + OVERFLOW_SLACK;
        if (!canFold) block.removeAttribute(attrs.fold);
        else if (!block.hasAttribute(attrs.fold)) block.setAttribute(attrs.fold, 'collapsed');
        const collapsed = canFold && block.getAttribute(attrs.fold) !== 'expanded';
        block.classList.toggle(collapsedClass, collapsed);
        ensureActions(block, id, canFold, collapsed);
    }

    function toggle(block) {
        if (!block) return;
        const collapsed = block.getAttribute(attrs.fold) !== 'expanded';
        block.setAttribute(attrs.fold, collapsed ? 'expanded' : 'collapsed');
        block.classList.toggle(collapsedClass, !collapsed);
        const actions = actionsOf(block);
        const fold = actions?.querySelector(toggleSelector);
        if (fold) {
            fold.textContent = collapsed ? text.collapse : text.expand;
            fold.setAttribute('aria-expanded', String(collapsed));
        }
    }

    function blockOf(element) {
        const id = element.closest(actionsSelector)?.getAttribute(attrs.actionsFor);
        return id ? document.querySelector(`[${attrs.id}="${id}"]`) : null;
    }

    // 站点重绘或懒加载替换代码块后，旧操作行会失去对应节点；清掉孤儿和重复行，避免同一卡片叠出多条按钮
    function pruneOrphanActions() {
        const seen = new Set();
        for (const actions of document.querySelectorAll(actionsSelector)) {
            const id = actions.getAttribute(attrs.actionsFor);
            const block = id ? document.querySelector(`[${attrs.id}="${id}"]`) : null;
            const host = block?.isConnected ? actionsHostOf(block) : null;
            if (!block || !host || !host.contains(actions) || seen.has(id)) {
                actions.remove();
                continue;
            }
            seen.add(id);
        }
    }

    function ensure() {
        ensureStyle();
        for (const block of document.querySelectorAll(blockSelector)) {
            try {
                syncBlock(block);
            } catch (error) {
                console.warn(`${logPrefix} 折叠代码块失败`, error);
            }
        }
        pruneOrphanActions();
    }

    function schedule() {
        if (timer) return;
        timer = window.setTimeout(() => {
            timer = 0;
            ensure();
        }, ENSURE_MS);
    }

    // 消息流式输出会持续重绘：统一延迟检查一遍，操作行被 React 清掉后会补回
    function onClick(event) {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (copySelector) {
            const copyButton = target.closest(copySelector);
            if (copyButton) {
                event.preventDefault();
                event.stopPropagation();
                const block = blockOf(copyButton);
                if (block) copy(copyButton, codeText(block));
                return;
            }
        }
        const fold = target.closest(toggleSelector);
        if (fold) {
            event.preventDefault();
            event.stopPropagation();
            toggle(blockOf(fold));
            return;
        }
        // 折叠状态下点内容区直接展开；正在拖选文字时不抢点击，避免复制代码时误触
        const block = target.closest(blockSelector);
        if (!block || !block.classList.contains(collapsedClass)) return;
        if (!window.getSelection()?.isCollapsed) return;
        toggle(block);
    }

    ensure();
    document.addEventListener('click', onClick, { capture: true });
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: observeCharacterData,
    });
    const unsubscribeSettled = onSettled(schedule);

    return {
        dispose() {
            document.removeEventListener('click', onClick, { capture: true });
            observer.disconnect();
            unsubscribeSettled?.();
            if (timer) window.clearTimeout(timer);
            timer = 0;
            document.getElementById(styleId)?.remove();
            for (const block of document.querySelectorAll(`[${attrs.id}]`)) {
                block.classList.remove(collapsedClass);
                block.removeAttribute(attrs.fold);
                block.removeAttribute(attrs.id);
                block.style.removeProperty(peekVar);
            }
            for (const actions of document.querySelectorAll(actionsSelector)) actions.remove();
        },
    };
}
