// 思畅对话代码块折叠：默认收成一行，点「展开代码」完整显示；折叠行为由 core/codeFold.js 提供。
import { createCodeFold as createCodeFoldController } from '../../core/codeFold.js';
import {
    CHAT_CODE_BLOCK_SELECTOR,
    CODE_ACTIONS_SELECTOR,
    CODE_COPY_SELECTOR,
    CODE_FOLD_TOGGLE_SELECTOR,
} from './constants.js';
import { copyWithFeedback } from './clipboard.js';
import { canMutate, onSettled } from './hydration.js';

export function createCodeFold() {
    const { dispose } = createCodeFoldController({
        blockSelector: CHAT_CODE_BLOCK_SELECTOR,
        styleId: 'sichang-code-fold-style',
        scope: '.chat-message-markdown',
        collapsedClass: 'sichang-code-collapsed',
        peekVar: '--sichang-code-peek',
        attrs: {
            fold: 'data-sichang-code-fold',
            id: 'data-sichang-code-id',
            actions: 'data-sichang-code-actions',
            actionsFor: 'data-sichang-code-for',
            copy: 'data-sichang-code-copy',
            toggle: 'data-sichang-code-toggle',
        },
        selectors: {
            actions: CODE_ACTIONS_SELECTOR,
            copy: CODE_COPY_SELECTOR,
            toggle: CODE_FOLD_TOGGLE_SELECTOR,
        },
        labels: {
            copy: '复制',
            expand: '展开代码',
            collapse: '收起代码',
        },
        copy: copyWithFeedback,
        canMutate,
        onSettled,
        logPrefix: '[SichangTools]',
    });
    return {
        api: {},
        dispose,
    };
}
