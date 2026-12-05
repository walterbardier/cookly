import { useEffect, RefObject } from "react";

export function clampScrollBounds(el: HTMLElement | null) {
  if (!el) return;
  const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
  if (el.scrollTop < 0) {
    el.scrollTop = 0;
  } else if (el.scrollTop > maxScrollTop) {
    el.scrollTop = maxScrollTop;
  }
}

export function useStrictScrollGuard(
  enabled: boolean,
  containerRef: RefObject<HTMLElement | null>,
  deps: ReadonlyArray<unknown> = []
) {
  useEffect(() => {
    if (!enabled) return;
    const el = containerRef.current;
    if (!el) return;

    let startY: number | null = null;

    const handleTouchStart = (e: TouchEvent) => {
      startY = e.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      const currentY = e.touches[0]?.clientY;
      if (startY === null || currentY === undefined) return;

      const deltaY = currentY - startY;
      const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);

      if (maxScrollTop <= 0) {
        el.scrollTop = 0;
        if (e.cancelable) e.preventDefault();
        return;
      }

      if (deltaY > 0 && el.scrollTop <= 0) {
        el.scrollTop = 0;
        if (e.cancelable) e.preventDefault();
      } else if (deltaY < 0 && el.scrollTop >= maxScrollTop) {
        el.scrollTop = maxScrollTop;
        if (e.cancelable) e.preventDefault();
      }
    };

    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });

    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, containerRef, ...deps]);
}