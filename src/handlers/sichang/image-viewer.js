// 点击聊天消息里的图片打开全屏灯箱，按原图比例完整显示大图。
import { OFFICIAL_MESSAGE_GROUP_SELECTOR } from './constants.js';

const STYLE_ID = 'sichang-image-viewer-style';
const VIEWER_ATTR = 'data-sichang-image-viewer';
const CLOSE_ICON = `
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true">
        <path d="M18 6 6 18"></path>
        <path d="m6 6 12 12"></path>
    </svg>
`;
const CSS = `
${OFFICIAL_MESSAGE_GROUP_SELECTOR} img {
    cursor: zoom-in;
}
.sichang-image-viewer {
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    box-sizing: border-box;
    background: rgba(0, 0, 0, .82);
    cursor: zoom-out;
}
.sichang-image-viewer[hidden] {
    display: none;
}
.sichang-image-viewer-image {
    display: block;
    width: auto;
    height: auto;
    max-width: calc(100vw - 32px);
    max-height: calc(100vh - 32px);
    object-fit: contain;
    border-radius: 8px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, .45);
    cursor: zoom-out;
    user-select: none;
}
.sichang-image-viewer-close {
    position: absolute;
    top: 12px;
    right: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: rgba(0, 0, 0, .45);
    color: #fff;
    cursor: pointer;
}
.sichang-image-viewer-close:hover {
    background: rgba(0, 0, 0, .68);
}
.sichang-image-viewer-close:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
}
.sichang-image-viewer-close svg {
    display: block;
    width: 18px;
    height: 18px;
}
`;

export function createImageViewer() {
    let viewer = null;
    let imageEl = null;

    function ensureStyle() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = CSS;
        document.head.appendChild(style);
    }

    function buildViewer() {
        viewer = document.createElement('div');
        viewer.className = 'sichang-image-viewer';
        viewer.setAttribute(VIEWER_ATTR, '');
        viewer.setAttribute('role', 'dialog');
        viewer.setAttribute('aria-modal', 'true');
        viewer.setAttribute('aria-label', '查看大图');
        viewer.hidden = true;
        viewer.innerHTML = `
            <button type="button" class="sichang-image-viewer-close" aria-label="关闭大图" title="关闭">${CLOSE_ICON}</button>
            <img class="sichang-image-viewer-image" alt="">
        `;
        viewer.addEventListener('click', close);
        document.body.appendChild(viewer);
        imageEl = viewer.querySelector('.sichang-image-viewer-image');
    }

    function close() {
        if (!viewer) return;
        viewer.hidden = true;
        imageEl.removeAttribute('src');
        imageEl.alt = '';
    }

    function open(img) {
        ensureStyle();
        if (!viewer) buildViewer();
        const src = img.currentSrc || img.src;
        if (!src) return;
        imageEl.src = src;
        imageEl.alt = img.alt || '';
        viewer.hidden = false;
    }

    function chatImageOf(target) {
        if (!(target instanceof Element)) return null;
        const img = target.closest('img');
        if (!img || img === imageEl || !img.closest(OFFICIAL_MESSAGE_GROUP_SELECTOR)) return null;
        return img;
    }

    function onDocumentClick(event) {
        // 灯箱打开时由遮罩自己处理关闭，不拦截这次点击
        if (viewer && !viewer.hidden) return;
        const img = chatImageOf(event.target);
        if (!img) return;
        event.preventDefault();
        event.stopPropagation();
        open(img);
    }

    function onKeyDown(event) {
        if (event.key !== 'Escape' || !viewer || viewer.hidden) return;
        event.preventDefault();
        event.stopPropagation();
        close();
    }

    document.addEventListener('click', onDocumentClick, { capture: true });
    window.addEventListener('keydown', onKeyDown, true);

    return {
        api: {},
        dispose: () => {
            document.removeEventListener('click', onDocumentClick, { capture: true });
            window.removeEventListener('keydown', onKeyDown, true);
            viewer?.remove();
            viewer = null;
            imageEl = null;
            document.getElementById(STYLE_ID)?.remove();
        },
    };
}
