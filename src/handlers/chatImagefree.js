import { createCodeFold } from '../core/codeFold.js';
import ElementTracker from '../core/ElementTracker.js';
import { buildImagefreePromptUrl } from '../core/imagefreePrompt.js';
import openInBackground from '../core/openInBackground.js';

const OPEN_ALL_CLASS = 'nsfw-imagefree-open-all';
const OPEN_ALL_ICON = '<svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path d="M15 3h6v6"></path><path d="M10 14L21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>';
// 与站点分享提示词的上限一致，避免超长代码把 URL 撑到浏览器上限
const MAX_PROMPT_LENGTH = 5000;
// 取正文时一律剔除的站点 UI，避免图标和按钮的无障碍文字混进提示词
const STRIP_SELECTOR = 'button, svg, script, style';

// 站点契约：改版只改这里。actions 是回答底部的操作栏；message 由操作栏反查所属回答，
// 用户消息没有匹配的祖先，所以天然不会加按钮；bar 是按钮实际插入的容器（缺省为 actions）；
// codeblocks 与 code 分别是代码块容器和取文本的节点；codeFold 可选，blocks 是要收起的代码区、
// mount 是代码卡片容器、header 是卡片头部，折叠按钮放进头部并与官方复制按钮同排。
// Venice 的滚动条和横向滚动都在卡片内容 div 上，直接收起 pre 会留下滚动条，所以折叠内容 div。
const SITE_CONFIGS = [
    {
        host: 'venice.ai',
        actions: '.minds-chat-message-actions',
        message: '.assistant',
        codeblocks: 'div.codeblock',
        code: 'pre code, pre',
        codeFold: {
            blocks: 'div.codeblock > div:last-child',
            mount: 'div.codeblock',
            header: '.code-block-header',
            buttonGroup: '[role="group"]',
        },
    },
    {
        host: 'grok.com',
        actions: '[data-testid="response-footer-actions"]',
        // 回答容器就是操作栏的父层（id="response-<uuid>"）
        message: '[id^="response-"]',
        bar: '[role="toolbar"]',
        codeblocks: '[data-markdown-code]',
        code: 'pre code, pre',
    },
];

function readCode(config, block) {
    const code = block.querySelector(config.code);
    return code?.textContent?.trim().slice(0, MAX_PROMPT_LENGTH) || '';
}

// 没有代码块的回答直接用正文当提示词，克隆后剔除按钮、图标和操作栏
function readMessageText(config, message) {
    const clone = message.cloneNode(true);
    clone.querySelectorAll(`${config.actions}, ${STRIP_SELECTOR}`).forEach(node => node.remove());
    return clone.textContent.replace(/\s+/g, ' ').trim().slice(0, MAX_PROMPT_LENGTH);
}

// 一次打开整条回答：有代码块就每个代码块各开一个后台 imagefree 标签，
// 没有代码块则用回答正文开一个
function openAll(config, actions) {
    // 虚拟列表会复用节点，回答内容一律在点击时按当前 DOM 读取，不缓存
    const message = actions.closest(config.message);
    if (!message) return;
    const blocks = message.querySelectorAll(config.codeblocks);
    if (!blocks.length) {
        const prompt = readMessageText(config, message);
        if (prompt) openInBackground(buildImagefreePromptUrl(prompt));
        return;
    }
    for (const block of blocks) {
        const prompt = readCode(config, block);
        if (prompt) openInBackground(buildImagefreePromptUrl(prompt));
    }
}

// 按钮以 DOM 上是否存在为准做幂等：站点重绘后按钮被移除时，下一次回调会自动补回
function createDecorator(config) {
    // 按钮 -> 点击处理，清理时逐个解绑
    const buttons = new Map();

    function decorateActions(actions) {
        if (!actions?.closest(config.message)) return;
        const bar = (config.bar && actions.querySelector(config.bar)) || actions;
        if (bar.querySelector(`.${OPEN_ALL_CLASS}`)) return;

        // 复用操作栏图标按钮的 class，跟随站点的尺寸、hover 和暗色主题
        const sample = bar.querySelector('button');
        const button = document.createElement('button');
        button.type = 'button';
        if (sample) {
            button.className = sample.className;
            if (sample.hasAttribute('data-icon-button')) button.setAttribute('data-icon-button', '');
        }
        button.classList.add(OPEN_ALL_CLASS);
        button.setAttribute('aria-label', '在 Imagefree 中打开本回答');
        button.title = '在后台打开 Imagefree：有代码块时逐个打开，否则用回答正文';
        button.innerHTML = OPEN_ALL_ICON;
        const onClick = () => openAll(config, actions);
        button.addEventListener('click', onClick);
        bar.appendChild(button);
        buttons.set(button, onClick);
    }

    function dispose() {
        for (const [button, onClick] of buttons) {
            button.removeEventListener('click', onClick);
            button.remove();
        }
        buttons.clear();
    }

    return { decorateActions, dispose };
}

// Venice 对话里的代码块默认收成一行；折叠按钮放进卡片头部的官方按钮组前面
function createCodeBlockFold(config) {
    const cardOf = block => block.closest(config.codeFold.mount);
    const headerOf = block => cardOf(block)?.querySelector(config.codeFold.header) || null;
    return createCodeFold({
        blockSelector: config.codeFold.blocks,
        mountOf: block => cardOf(block) || block,
        actionsHostOf: block => headerOf(block) || cardOf(block)?.parentElement || null,
        placeActions: (actions, block) => {
            const header = headerOf(block);
            if (!header) {
                cardOf(block)?.insertAdjacentElement('beforebegin', actions);
                return;
            }
            const group = header.querySelector(config.codeFold.buttonGroup);
            if (group) group.insertAdjacentElement('beforebegin', actions);
            else header.append(actions);
        },
        styleId: 'venice-code-fold-style',
        scope: config.codeFold.mount,
        collapsedClass: 'venice-code-collapsed',
        peekVar: '--venice-code-peek',
        attrs: {
            fold: 'data-venice-code-fold',
            id: 'data-venice-code-id',
            actions: 'data-venice-code-actions',
            actionsFor: 'data-venice-code-for',
            toggle: 'data-venice-code-toggle',
        },
        labels: {
            expand: '展开代码',
            collapse: '收起代码',
        },
        observeCharacterData: true,
        actionsMargin: '0',
        logPrefix: '[NSFWTools]',
    });
}

export const manifest = { id: 'chatImagefree', order: 60, init: initChatImagefreeHandler };

export default function initChatImagefreeHandler() {
    const { hostname } = window.location;
    const config = SITE_CONFIGS.find(site => hostname === site.host || hostname.endsWith(`.${site.host}`));
    if (!config) return;

    const { decorateActions, dispose: disposeDecorator } = createDecorator(config);
    const codeFold = config.codeFold ? createCodeBlockFold(config) : null;
    const tracker = new ElementTracker();
    tracker.track(config.actions, decorateActions);

    return () => {
        codeFold?.dispose();
        disposeDecorator();
    };
}
