// Gives every full-screen overlay (`fixed inset-0`) dialog semantics, Escape-to-close and focus handling.
// The overlays are written inline in many pages, so this hook adds the shared behaviour in one place
// instead of repeating role/aria/keyboard code in each modal.
import { useEffect } from 'react';

const OVERLAY_SELECTOR = 'div.fixed.inset-0';
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const isVisible = (element) => element.getClientRects().length > 0;

const getOverlays = () => [...document.querySelectorAll(OVERLAY_SELECTOR)].filter(isVisible);

const getTopOverlay = () => {
    const overlays = getOverlays();
    if (!overlays.length) return null;
    // Highest z-index wins; on a tie the one rendered last (on top) wins.
    return overlays.reduce((top, current) => {
        const topZ = Number.parseInt(getComputedStyle(top).zIndex, 10) || 0;
        const currentZ = Number.parseInt(getComputedStyle(current).zIndex, 10) || 0;
        return currentZ >= topZ ? current : top;
    });
};

const getFocusable = (container) => [...container.querySelectorAll(FOCUSABLE)].filter(isVisible);

let idCounter = 0;

const decorate = (overlay) => {
    if (overlay.dataset.dialogReady) return;
    overlay.dataset.dialogReady = 'true';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    if (!overlay.hasAttribute('aria-label') && !overlay.hasAttribute('aria-labelledby')) {
        const heading = overlay.querySelector('h1,h2,h3,h4,[role="heading"]');
        if (heading) {
            if (!heading.id) heading.id = `dialog-title-${++idCounter}`;
            overlay.setAttribute('aria-labelledby', heading.id);
        } else {
            overlay.setAttribute('aria-label', 'Dialog');
        }
    }
    // Remember where focus was, so closing the dialog puts it back.
    overlay.__returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!overlay.contains(document.activeElement)) {
        const target = getFocusable(overlay)[0];
        if (target) target.focus({ preventScroll: true });
        else {
            overlay.setAttribute('tabindex', '-1');
            overlay.focus({ preventScroll: true });
        }
    }
};

const restoreFocus = (overlay) => {
    const element = overlay.__returnFocus;
    if (element && document.contains(element) && !getOverlays().length) element.focus({ preventScroll: true });
};

export default function useModalAccessibility() {
    useEffect(() => {
        const known = new Set();

        const sync = () => {
            const current = new Set(getOverlays());
            current.forEach((overlay) => {
                if (!known.has(overlay)) decorate(overlay);
            });
            known.forEach((overlay) => {
                if (!current.has(overlay)) restoreFocus(overlay);
            });
            known.clear();
            current.forEach((overlay) => known.add(overlay));
        };

        const observer = new MutationObserver(sync);
        observer.observe(document.body, { childList: true, subtree: true });
        sync();

        const onKeyDown = (event) => {
            const overlay = getTopOverlay();
            if (!overlay) return;
            if (event.key === 'Escape' && !event.defaultPrevented) {
                // The overlays close from their own backdrop click handler, so reuse it.
                event.stopPropagation();
                overlay.click();
                return;
            }
            if (event.key === 'Tab') {
                const items = getFocusable(overlay);
                if (!items.length) {
                    event.preventDefault();
                    return;
                }
                const first = items[0];
                const last = items[items.length - 1];
                if (!overlay.contains(document.activeElement)) {
                    event.preventDefault();
                    first.focus();
                } else if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };

        document.addEventListener('keydown', onKeyDown, true);
        return () => {
            observer.disconnect();
            document.removeEventListener('keydown', onKeyDown, true);
        };
    }, []);
}
