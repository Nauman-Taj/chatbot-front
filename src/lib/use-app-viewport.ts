"use client";

import { useEffect } from "react";

const SETTLE_DELAYS = [0, 16, 50, 100, 200, 350, 500] as const;

function isEditableElement(target: EventTarget | Element | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

/**
 * Sizes the fixed chat shell to the visible viewport and clears iOS Safari's
 * leftover document scroll after the software keyboard closes.
 */
export function useAppViewport(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const root = document.documentElement;
    const viewport = window.visualViewport;
    if (!viewport) return;

    let restingHeight = viewport.height;
    let closing = false;
    const timers = new Set<number>();

    const isZoomed = () => Math.abs(viewport.scale - 1) > 0.01;

    const resetScroll = () => {
      if (isZoomed()) return;
      if (window.scrollY !== 0 || window.pageYOffset !== 0) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement.scrollTop !== 0) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body.scrollTop !== 0) {
        document.body.scrollTop = 0;
      }
    };

    const setHeight = (height: number) => {
      root.style.setProperty("--app-viewport-height", `${Math.round(height)}px`);
    };

    const apply = () => {
      if (isZoomed()) {
        root.style.removeProperty("--app-viewport-height");
        return;
      }

      const height = viewport.height;
      const editableFocused = isEditableElement(document.activeElement);

      if (!editableFocused && !closing) {
        restingHeight = height;
        setHeight(height);
        return;
      }

      if (closing) {
        // iOS can emit a late, still-shrunken viewport size while the keyboard
        // animates away. Keep the restored height until the viewport catches up.
        if (height < restingHeight - 1) {
          setHeight(restingHeight);
          return;
        }
        closing = false;
        restingHeight = height;
      }

      setHeight(height);
    };

    const schedule = (delays: readonly number[] = SETTLE_DELAYS) => {
      for (const delay of delays) {
        const id = window.setTimeout(() => {
          timers.delete(id);
          apply();
          resetScroll();
        }, delay);
        timers.add(id);
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (!isEditableElement(event.target as Element | null)) return;
      closing = false;
      schedule();
      resetScroll();
    };

    const handleFocusOut = (event: FocusEvent) => {
      if (!isEditableElement(event.target as Element | null)) return;
      closing = restingHeight > viewport.height + 1;
      if (!isZoomed()) setHeight(restingHeight);
      schedule();
      resetScroll();
    };

    const handleWindowResize = () => {
      apply();
      resetScroll();
    };

    const handleViewportResize = () => {
      apply();
      resetScroll();
    };

    const handleOrientationChange = () => {
      closing = false;
      restingHeight = viewport.height;
      apply();
      schedule([100, 300]);
    };

    const handleScroll = () => resetScroll();

    apply();
    resetScroll();

    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("focusout", handleFocusOut, true);
    viewport.addEventListener("resize", handleViewportResize);
    viewport.addEventListener("scroll", handleScroll);
    window.addEventListener("resize", handleWindowResize);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("orientationchange", handleOrientationChange);

    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("focusout", handleFocusOut, true);
      viewport.removeEventListener("resize", handleViewportResize);
      viewport.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleWindowResize);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("orientationchange", handleOrientationChange);
      root.style.removeProperty("--app-viewport-height");
    };
  }, [enabled]);
}
