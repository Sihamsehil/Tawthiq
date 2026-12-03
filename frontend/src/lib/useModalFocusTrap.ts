import { RefObject, useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const INPUT_SELECTOR =
  'input:not([disabled]), textarea:not([disabled]), select:not([disabled])';

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

export interface UseModalFocusTrapOptions {
  open: boolean;
  panelRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  preferFirstInput?: boolean;
}

/**
 * Shared accessible modal hook: manages initial focus, Tab/Shift+Tab trapping,
 * Escape-to-close, and restoring focus to the triggering element on close.
 */
export function useModalFocusTrap({
  open,
  panelRef,
  onClose,
  fallbackFocusRef,
  preferFirstInput = false,
}: UseModalFocusTrapOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const panel = panelRef.current;
    if (panel) {
      const firstInput = preferFirstInput
        ? panel.querySelector<HTMLElement>(INPUT_SELECTOR)
        : null;
      const fallback = fallbackFocusRef?.current ?? null;
      const focusables = getFocusableElements(panel);

      if (firstInput) {
        firstInput.focus();
      } else if (fallback && !fallback.hasAttribute('disabled')) {
        fallback.focus();
      } else if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && panelRef.current) {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !panelRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !panelRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [open, panelRef, fallbackFocusRef, preferFirstInput]);
}
