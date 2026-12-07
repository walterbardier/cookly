import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { motion } from 'framer-motion';

const iosSwitchSpring = {
  type: 'spring',
  stiffness: 420,
  damping: 29,
  mass: 0.85,
} as const;

const fastHighlightSpring = {
  type: 'spring',
  stiffness: 620,
  damping: 32,
  mass: 0.65,
} as const;

export type MainSwitchOption<T extends string> = {
  value: T;
  label: string;
};

type MainSwitchProps<T extends string> = {
  options: readonly [MainSwitchOption<T>, MainSwitchOption<T>];
  value: T;
  onChange: (nextValue: T) => void;
  className?: string;
  enableHaptics?: boolean;
};

function triggerHapticFeedback(pattern: number | number[] = 14) {
  if (typeof window === 'undefined') return;
  try {
    const winAny = window as any;
    if (typeof winAny?.Capacitor?.Plugins?.Haptics?.impact === 'function') {
      winAny.Capacitor.Plugins.Haptics.impact({ style: 'MEDIUM' });
      return;
    }
    if (typeof winAny?.webkit?.messageHandlers?.haptic?.postMessage === 'function') {
      winAny.webkit.messageHandlers.haptic.postMessage('medium');
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {}
}

export default function MainSwitch<T extends string>({
  options,
  value,
  onChange,
  className = '',
  enableHaptics = true,
}: MainSwitchProps<T>) {
  const activeIndex: 0 | 1 = value === options[1].value ? 1 : 0;

  const [trackWidth, setTrackWidth] = useState(140);
  const [dragX, setDragX] = useState(0);
  const [extraWidth, setExtraWidth] = useState(0);
  const [scaleY, setScaleY] = useState(1);
  const [containerStretchX, setContainerStretchX] = useState(0);
  const [containerPullX, setContainerPullX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isHolding, setIsHolding] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef<number | null>(null);
  const lastXRef = useRef<number | null>(null);
  const movedRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdActiveRef = useRef(false);
  const dragXRef = useRef(0);

  const haptic = useCallback(
    (ms = 12) => {
      if (enableHaptics) {
        triggerHapticFeedback(ms);
      }
    },
    [enableHaptics]
  );

  const updateTrackWidth = useCallback(() => {
    const el = trackRef.current;
    if (!el) return 140;
    // padding 5px a cada lado -> 10px totales
    const width = Math.max(70, (el.clientWidth - 10) / 2);
    setTrackWidth(width);
    return width;
  }, []);

  useLayoutEffect(() => {
    const width = updateTrackWidth();
    if (!isDragging) {
      const nextX = activeIndex === 1 ? width : 0;
      dragXRef.current = nextX;
      setDragX(nextX);
    }
  }, [activeIndex, isDragging, updateTrackWidth]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const width = updateTrackWidth();
      if (!isDragging) {
        const nextX = activeIndex === 1 ? width : 0;
        dragXRef.current = nextX;
        setDragX(nextX);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeIndex, isDragging, updateTrackWidth]);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearHoldTimer();
  }, [clearHoldTimer]);

  const computeSegmentState = useCallback(
    (rawDeltaX: number, velocityDeltaX: number, index: 0 | 1, holding: boolean) => {
      const w = updateTrackWidth();
      const baseX = index === 1 ? w : 0;
      const maxRightX = w;
      const maxLeftX = 0;

      const desiredX = baseX + rawDeltaX;
      const clampedX = Math.max(maxLeftX, Math.min(maxRightX, desiredX));

      const leftOverflow = Math.max(0, maxLeftX - desiredX);
      const rightOverflow = Math.max(0, desiredX - maxRightX);
      const edgeOverflow = leftOverflow > 0 ? leftOverflow : rightOverflow;

      const speedFactor = Math.min(1, Math.abs(velocityDeltaX) / 26);
      const midProgress = 1 - Math.abs(clampedX / Math.max(1, w) - 0.5) * 2;
      const holdBonus = holding ? 3.5 : 0;

      const maxAllowedExtraLeft = Math.max(0, clampedX - maxLeftX);
      const maxAllowedExtraRight = Math.max(0, maxRightX - clampedX);
      const maxAllowedExtra = Math.min(maxAllowedExtraLeft, maxAllowedExtraRight);

      const rawExtra =
        holdBonus +
        midProgress * 2.5 +
        speedFactor * 5 +
        Math.min(5.5, Math.pow(edgeOverflow, 0.52) * 1.25);

      const nextExtraWidth = Math.max(0, Math.min(maxAllowedExtra, rawExtra));
      const nextScaleY = Math.max(
        0.965,
        1 - (holding ? 0.015 : 0) - Math.min(0.02, nextExtraWidth * 0.0015)
      );

      const edgeRatio = Math.min(1, edgeOverflow / 56);
      const pullDir = leftOverflow > 0 ? -1 : rightOverflow > 0 ? 1 : 0;

      return {
        clampedX,
        extraWidth: nextExtraWidth,
        scaleY: nextScaleY,
        containerStretchX:
          (holding ? 0.012 : 0) + edgeRatio * 0.018 + speedFactor * 0.008,
        containerPullX: pullDir * Math.min(3.5, Math.pow(edgeOverflow, 0.5) * 0.65),
      };
    },
    [updateTrackWidth]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const w = updateTrackWidth();
    const initialX = activeIndex === 1 ? w : 0;

    startXRef.current = e.clientX;
    lastXRef.current = e.clientX;
    movedRef.current = false;
    holdActiveRef.current = false;
    dragXRef.current = initialX;

    setDragX(initialX);
    setExtraWidth(1.5);
    setScaleY(0.992);
    setContainerStretchX(0);
    setContainerPullX(0);
    setIsDragging(false);
    setIsHolding(false);

    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      if (startXRef.current !== null) {
        holdActiveRef.current = true;
        setIsHolding(true);
        setIsDragging(true);
        const state = computeSegmentState(0, 0, activeIndex, true);
        setExtraWidth(state.extraWidth);
        setScaleY(state.scaleY);
        setContainerStretchX(state.containerStretchX);
        haptic(14);
      }
    }, 180);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    const rawDelta = e.clientX - startXRef.current;
    const stepDelta = lastXRef.current !== null ? e.clientX - lastXRef.current : 0;
    lastXRef.current = e.clientX;

    if (Math.abs(rawDelta) > 5) {
      movedRef.current = true;
      if (!holdActiveRef.current) {
        clearHoldTimer();
      }
      setIsDragging(true);
    }

    if (isDragging || holdActiveRef.current || Math.abs(rawDelta) > 5) {
      const state = computeSegmentState(
        rawDelta,
        stepDelta,
        activeIndex,
        holdActiveRef.current
      );
      dragXRef.current = state.clampedX;
      setDragX(state.clampedX);
      setExtraWidth(state.extraWidth);
      setScaleY(state.scaleY);
      setContainerStretchX(state.containerStretchX);
      setContainerPullX(state.containerPullX);

      const w = trackWidth;
      if (activeIndex === 0 && state.clampedX >= w * 0.65) {
        onChange(options[1].value);
        startXRef.current = e.clientX;
        dragXRef.current = w;
        setDragX(w);
        haptic(12);
      } else if (activeIndex === 1 && state.clampedX <= w * 0.35) {
        onChange(options[0].value);
        startXRef.current = e.clientX;
        dragXRef.current = 0;
        setDragX(0);
        haptic(12);
      }
    }
  };

  const finishGesture = (clientX?: number, clickedOption?: T) => {
    clearHoldTimer();
    const startX = startXRef.current;
    const wasHolding = holdActiveRef.current;
    const wasMoved = movedRef.current;
    const currentX = dragXRef.current;
    const w = trackWidth;
    const baseX = activeIndex === 1 ? w : 0;
    const deltaFromBase = currentX - baseX;

    startXRef.current = null;
    lastXRef.current = null;
    movedRef.current = false;
    holdActiveRef.current = false;

    setIsDragging(false);
    setIsHolding(false);
    setExtraWidth(0);
    setScaleY(1);
    setContainerStretchX(0);
    setContainerPullX(0);

    if (startX === null) {
      dragXRef.current = baseX;
      setDragX(baseX);
      return;
    }

    const finalDelta = typeof clientX === 'number' ? clientX - startX : deltaFromBase;

    if (wasMoved || wasHolding) {
      if (activeIndex === 0 && (deltaFromBase > w * 0.35 || finalDelta > 28)) {
        onChange(options[1].value);
        dragXRef.current = w;
        setDragX(w);
        haptic(10);
        return;
      }
      if (activeIndex === 1 && (deltaFromBase < -w * 0.35 || finalDelta < -28)) {
        onChange(options[0].value);
        dragXRef.current = 0;
        setDragX(0);
        haptic(10);
        return;
      }
    }

    if (clickedOption && clickedOption !== value) {
      const nextIndex = clickedOption === options[1].value ? 1 : 0;
      const nextX = nextIndex === 1 ? w : 0;
      onChange(clickedOption);
      dragXRef.current = nextX;
      setDragX(nextX);
      haptic(10);
      return;
    }

    dragXRef.current = baseX;
    setDragX(baseX);
  };

  return (
    <motion.div
      ref={trackRef}
      role="tablist"
      animate={{
        x: containerPullX,
        scaleX: 1 + containerStretchX + (isHolding ? 0.009 : 0),
        scaleY: 1 - containerStretchX * 0.25 + (isHolding ? 0.014 : 0),
      }}
      transition={
        isDragging
          ? { type: 'spring', stiffness: 520, damping: 28, mass: 0.55 }
          : iosSwitchSpring
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishGesture(e.clientX)}
      onPointerCancel={() => finishGesture()}
      style={{
        backgroundColor: 'var(--bg-pill)',
        borderColor: 'var(--border-subtle)',
      }}
      className={`relative flex touch-none select-none rounded-full border p-[5px] shadow-[0_4px_14px_rgba(0,0,0,0.06)] ${className}`}
    >
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{
          x: dragX - extraWidth * 0.5,
          width: trackWidth + extraWidth,
          scaleY,
        }}
        transition={
          isDragging
            ? { type: 'spring', stiffness: 580, damping: 28, mass: 0.55 }
            : fastHighlightSpring
        }
        style={{
          background: 'var(--accent-gradient)',
          boxShadow: '0 4px 12px var(--accent-ring)',
        }}
        className="pointer-events-none absolute bottom-[5px] left-[5px] top-[5px] z-0 rounded-full"
      />

      {options.map((opt) => {
        const isSelected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onPointerUp={(e) => {
              e.stopPropagation();
              finishGesture(e.clientX, opt.value);
            }}
            style={{
              color: isSelected
                ? 'var(--accent-on-primary)'
                : 'var(--text-muted)',
            }}
            className="relative z-[1] flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold transition-colors duration-150"
          >
            <span>{opt.label}</span>
          </button>
        );
      })}
    </motion.div>
  );
}