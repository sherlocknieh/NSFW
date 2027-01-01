// 点击聊天消息里的图片打开全屏灯箱，按原图比例完整显示大图，并可在当前会话图片间切换。
import { OFFICIAL_MESSAGE_GROUP_SELECTOR } from './constants.js';

const STYLE_ID = 'sichang-image-viewer-style';
const VIEWER_ATTR = 'data-sichang-image-viewer';
const SWIPE_THRESHOLD = 48;
const CLICK_SUPPRESS_MS = 400;
const CLOSE_ICON = `
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true">
        <path d="M18 6 6 18"></path>
        <path d="m6 6 12 12"></path>
    </svg>
`;
const PREV_ICON = `
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true">
        <path d="m15 18-6-6 6-6"></path>
    </svg>
`;
const NEXT_ICON = `
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true">
        <path d="m9 18 6-6-6-6"></path>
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
    touch-action: none;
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
    -webkit-user-drag: none;
}
.sichang-image-viewer-close,
.sichang-image-viewer-nav {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: rgba(0, 0, 0, .45);
    color: #fff;
    cursor: pointer;
}
.sichang-image-viewer-close:hover,
.sichang-image-viewer-nav:hover:not(:disabled) {
    background: rgba(0, 0, 0, .68);
}
.sichang-image-viewer-close:focus-visible,
.sichang-image-viewer-nav:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
}
.sichang-image-viewer-close {
    top: 12px;
    right: 12px;
    width: 36px;
    height: 36px;
}
.sichang-image-viewer-nav {
    top: 50%;
    width: 40px;
    height: 40px;
    transform: translateY(-50%);
}
.sichang-image-viewer-prev {
    left: 12px;
}
.sichang-image-viewer-next {
    right: 12px;
}
.sichang-image-viewer-nav[hidden] {
    display: none;
}
.sichang-image-viewer-nav:disabled {
    opacity: .28;
    cursor: default;
}
.sichang-image-viewer-close svg {
    display: block;
    width: 18px;
    height: 18px;
}
.sichang-image-viewer-nav svg {
    display: block;
    width: 22px;
    height: 22px;
}
`;

export function createImageViewer() {
    let viewer = null;
    let imageEl = null;
    let prevButton = null;
    let nextButton = null;
    let images = [];
    let index = -1;
    let activePointer = null;
    let suppressClickUntil = 0;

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
            <button type="button" class="sichang-image-viewer-nav sichang-image-viewer-prev" aria-label="上一张" title="上一张">${PREV_ICON}</button>
            <button type="button" class="sichang-image-viewer-nav sichang-image-viewer-next" aria-label="下一张" title="下一张">${NEXT_ICON}</button>
            <img class="sichang-image-viewer-image" alt="" draggable="false">
        `;
        viewer.addEventListener('click', onViewerClick);
        viewer.addEventListener('dragstart', event => event.preventDefault());
        viewer.addEventListener('pointerdown', onPointerDown);
        viewer.addEventListener('pointerup', onPointerUp);
        viewer.addEventListener('pointercancel', onPointerCancel);
        document.body.appendChild(viewer);
        imageEl = viewer.querySelector('.sichang-image-viewer-image');
        prevButton = viewer.querySelector('.sichang-image-viewer-prev');
        nextButton = viewer.querySelector('.sichang-image-viewer-next');
        const closeButton = viewer.querySelector('.sichang-image-viewer-close');
        closeButton.addEventListener('click', event => {
            event.stopPropagation();
            close();
        });
        prevButton.addEventListener('click', event => {
            event.stopPropagation();
            stepImage(-1);
        });
        nextButton.addEventListener('click', event => {
            event.stopPropagation();
            stepImage(1);
        });
    }

    function showImage(target) {
        const item = images[target];
        if (!item) return;
        index = target;
        imageEl.src = item.src;
        imageEl.alt = item.alt;
        viewer.hidden = false;
        const many = images.length > 1;
        prevButton.hidden = !many;
        nextButton.hidden = !many;
        prevButton.disabled = index <= 0;
        nextButton.disabled = index >= images.length - 1;
    }

    function close() {
        if (!viewer) return;
        if (activePointer && viewer.hasPointerCapture?.(activePointer.id)) {
            try {
                viewer.releasePointerCapture(activePointer.id);
            } catch {}
        }
        activePointer = null;
        suppressClickUntil = 0;
        viewer.hidden = true;
        imageEl.removeAttribute('src');
        imageEl.alt = '';
        images = [];
        index = -1;
    }

    function open(img) {
        ensureStyle();
        if (!viewer) buildViewer();
        const src = img.currentSrc || img.src;
        if (!src) return;
        const groupImages = [...document.querySelectorAll(`${OFFICIAL_MESSAGE_GROUP_SELECTOR} img`)]
            .filter(el => el !== imageEl && (el.currentSrc || el.src));
        images = groupImages.map(el => ({ src: el.currentSrc || el.src, alt: el.alt || '' }));
        const position = groupImages.indexOf(img);
        index = position >= 0 ? position : images.findIndex(item => item.src === src);
        if (index < 0) {
            images = [{ src, alt: img.alt || '' }];
            index = 0;
        }
        showImage(index);
    }

    function stepImage(delta) {
        if (!viewer || viewer.hidden) return;
        const target = index + delta;
        if (target < 0 || target >= images.length) return;
        showImage(target);
    }

    function onPointerDown(event) {
        if (!viewer || viewer.hidden) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (event.target.closest('button')) return;
        activePointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        try {
            viewer.setPointerCapture(event.pointerId);
        } catch {}
    }

    function onPointerUp(event) {
        if (!activePointer || event.pointerId !== activePointer.id) return;
        const dx = event.clientX - activePointer.x;
        const dy = event.clientY - activePointer.y;
        activePointer = null;
        try {
            viewer.releasePointerCapture(event.pointerId);
        } catch {}
        // 只有横向位移超过阈值且大于纵向位移才切换，避免轻微抖动或竖向拖拽误触
        if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;
        suppressClickUntil = performance.now() + CLICK_SUPPRESS_MS;
        stepImage(dx < 0 ? 1 : -1);
    }

    function onPointerCancel(event) {
        if (!activePointer || event.pointerId !== activePointer.id) return;
        activePointer = null;
        try {
            viewer.releasePointerCapture(event.pointerId);
        } catch {}
    }

    function onViewerClick(event) {
        if (performance.now() < suppressClickUntil) {
            suppressClickUntil = 0;
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        close();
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
        if (!viewer || viewer.hidden) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
            return;
        }
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        event.stopPropagation();
        stepImage(event.key === 'ArrowLeft' ? -1 : 1);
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
            prevButton = null;
            nextButton = null;
            images = [];
            index = -1;
            activePointer = null;
            suppressClickUntil = 0;
            document.getElementById(STYLE_ID)?.remove();
        },
    };
}
