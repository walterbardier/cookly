import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';

const iosSwitchSpring = {
  type: 'spring',
  stiffness: 420,
  damping: 29,
  mass: 0.85,
} as const;

const smoothPillSpring = {
  type: 'spring',
  stiffness: 440,
  damping: 32,
  mass: 0.8,
} as const;

const dragFollowSpring = {
  type: 'spring',
  stiffness: 520,
  damping: 34,
  mass: 0.55,
} as const;

export type ProfileMainSection = 'feed' | 'recipes';
export type ProfileSubTab = 'recipes' | 'saved';

export type TwoPartSwitchLabels = {
  firstMain: string;
  secondMain: string;
  firstSub: string;
  secondSub: string;
  backToPrimaryAria: string;
  secondaryBadge?: string;
};

type TwoPartSwitchProps<
  MainVal extends string = ProfileMainSection,
  SubVal extends string = ProfileSubTab,
> = {
  mainSection: MainVal;
  activeTab: SubVal;
  onMainSectionChange: (next: MainVal) => void;
  onActiveTabChange: (next: SubVal) => void;
  mainValues?: readonly [MainVal, MainVal];
  subValues?: readonly [SubVal, SubVal];
  labels: TwoPartSwitchLabels;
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

export default function TwoPartSwitch<
  MainVal extends string = ProfileMainSection,
  SubVal extends string = ProfileSubTab,
>({
  mainSection,
  activeTab,
  onMainSectionChange,
  onActiveTabChange,
  mainValues = ['feed', 'recipes'] as unknown as readonly [MainVal, MainVal],
  subValues = ['recipes', 'saved'] as unknown as readonly [SubVal, SubVal],
  labels,
  className = '',
  enableHaptics = true,
}: TwoPartSwitchProps<MainVal, SubVal>) {
  const [primaryMain, secondaryMain] = mainValues;
  const [firstSub, secondSub] = subValues;

  const isSecondSwitch = mainSection === secondaryMain;
  const activeSubIndex: 0 | 1 = activeTab === secondSub ? 1 : 0;

  // Ancho interior útil descontando padding izquierdo (5px) y derecho (5px)
  const [innerWidth, setInnerWidth] = useState(260);
  const [pillLeft, setPillLeft] = useState(0);
  const [pillWidth, setPillWidth] = useState(130);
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
  const gestureOriginIndexRef = useRef<0 | 1>(activeSubIndex);
  const clampedXRef = useRef(0);

  const haptic = useCallback(
    (ms = 12) => {
      if (enableHaptics) {
        triggerHapticFeedback(ms);
      }
    },
    [enableHaptics]
  );

  const measureTrack = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      return { totalInner: innerWidth, halfWidth: innerWidth / 2 };
    }
    const totalInner = Math.max(80, el.clientWidth - 10);
    const halfWidth = totalInner / 2;
    setInnerWidth(totalInner);
    return { totalInner, halfWidth };
  }, [innerWidth]);

  // Sincroniza posición de reposo cuando cambia activeTab o el tamaño del track
  const syncRestPill = useCallback(
    (idx: 0 | 1, totalInner: number) => {
      const halfWidth = totalInner / 2;
      setPillWidth(halfWidth);
      setPillLeft(idx === 1 ? totalInner - halfWidth : 0);
    },
    []
  );

  useEffect(() => {
    if (!isSecondSwitch) {
      setIsDragging(false);
      setIsHolding(false);
      setScaleY(1);
      setContainerStretchX(0);
      setContainerPullX(0);
      return;
    }

    const { totalInner } = measureTrack();
    if (!isDragging && !isHolding) {
      syncRestPill(activeSubIndex, totalInner);
    }

    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const nextInner = Math.max(80, el.clientWidth - 10);
      setInnerWidth(nextInner);
      if (!isDragging && !isHolding) {
        syncRestPill(activeSubIndex, nextInner);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isSecondSwitch, activeSubIndex, isDragging, isHolding, measureTrack, syncRestPill]);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearHoldTimer();
  }, [clearHoldTimer]);

  const handleOpenSecondarySection = () => {
    clearHoldTimer();
    setIsDragging(false);
    setIsHolding(false);
    setScaleY(1);
    setContainerStretchX(0);
    setContainerPullX(0);
    onActiveTabChange(firstSub);
    onMainSectionChange(secondaryMain);
  };

  const handleBackToPrimary = () => {
    clearHoldTimer();
    setIsDragging(false);
    setIsHolding(false);
    setScaleY(1);
    setContainerStretchX(0);
    setContainerPullX(0);
    onMainSectionChange(primaryMain);
  };

  const computePillGeometry = useCallback(
    (
      rawDeltaX: number,
      velocityDeltaX: number,
      originIndex: 0 | 1,
      holding: boolean
    ) => {
      const { totalInner, halfWidth: w } = measureTrack();
      const maxX = w;
      const minX = 0;
      const baseX = originIndex === 1 ? maxX : minX;

      const desiredX = baseX + rawDeltaX;
      const clampedX = Math.max(minX, Math.min(maxX, desiredX));

      const leftOverflow = Math.max(0, minX - desiredX);
      const rightOverflow = Math.max(0, desiredX - maxX);
      const edgeOverflow = leftOverflow > 0 ? leftOverflow : rightOverflow;

      // Progreso 0 (izquierda) -> 1 (derecha)
      const t = Math.min(1, Math.max(0, clampedX / Math.max(1, w)));

      const speedFactor = Math.min(1, Math.abs(velocityDeltaX) / 26);
      const midProgress = 1 - Math.abs(t - 0.5) * 2;
      const holdBonus = holding ? 5 : 0;

      // Expansión controlada para que el highlight nunca desborde el track
      const rawExtra =
        holdBonus +
        midProgress * 3.5 +
        speedFactor * 5 +
        Math.min(5, Math.pow(edgeOverflow, 0.52) * 1.1);

      const maxExtra = Math.max(0, w * 0.25);
      const extra = Math.max(0, Math.min(maxExtra, rawExtra));
      const width = w + extra;

      // Posición base interpolada entre izquierda (0) y derecha (totalInner - w)
      const restLeft = t * (totalInner - w);
      // Cuando nos acercamos a la derecha (t -> 1), anclamos el borde derecho a totalInner
      // manteniendo el padding de 5px del track
      const rightEdgeTarget = totalInner - width;
      const leftEdgeTarget = 0;

      let nextLeft = restLeft - extra * 0.5;
      if (t >= 0.5) {
        const rightFactor = (t - 0.5) * 2;
        nextLeft = nextLeft * (1 - rightFactor) + rightEdgeTarget * rightFactor;
      } else {
        const leftFactor = (0.5 - t) * 2;
        nextLeft = nextLeft * (1 - leftFactor) + leftEdgeTarget * leftFactor;
      }

      nextLeft = Math.max(0, Math.min(totalInner - width, nextLeft));

      const nextScaleY = Math.max(
        0.965,
        1 - (holding ? 0.015 : 0) - Math.min(0.02, extra * 0.0015)
      );

      const edgeRatio = Math.min(1, edgeOverflow / 56);
      const pullDir = leftOverflow > 0 ? -1 : rightOverflow > 0 ? 1 : 0;

      return {
        clampedX,
        nextLeft,
        width,
        scaleY: nextScaleY,
        containerStretchX:
          (holding ? 0.01 : 0) + edgeRatio * 0.015 + speedFactor * 0.006,
        containerPullX: pullDir * Math.min(3, Math.pow(edgeOverflow, 0.5) * 0.55),
      };
    },
    [measureTrack]
  );

  const handleSubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSecondSwitch) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const { totalInner, halfWidth: w } = measureTrack();
    const originIdx: 0 | 1 = activeSubIndex;
    const initialX = originIdx === 1 ? w : 0;

    gestureOriginIndexRef.current = originIdx;
    startXRef.current = e.clientX;
    lastXRef.current = e.clientX;
    movedRef.current = false;
    holdActiveRef.current = false;
    clampedXRef.current = initialX;

    setPillWidth(w);
    setPillLeft(originIdx === 1 ? totalInner - w : 0);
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
        const geo = computePillGeometry(0, 0, gestureOriginIndexRef.current, true);
        setPillLeft(geo.nextLeft);
        setPillWidth(geo.width);
        setScaleY(geo.scaleY);
        setContainerStretchX(geo.containerStretchX);
        haptic(14);
      }
    }, 180);
  };

  const handleSubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSecondSwitch || startXRef.current === null) return;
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
      const geo = computePillGeometry(
        rawDelta,
        stepDelta,
        gestureOriginIndexRef.current,
        holdActiveRef.current
      );
      clampedXRef.current = geo.clampedX;
      setPillLeft(geo.nextLeft);
      setPillWidth(geo.width);
      setScaleY(geo.scaleY);
      setContainerStretchX(geo.containerStretchX);
      setContainerPullX(geo.containerPullX);
    }
  };

  const resolveReleasedTab = (clientX?: number): SubVal => {
    const { halfWidth: w } = measureTrack();
    const el = trackRef.current;

    if (typeof clientX === 'number' && el) {
      const rect = el.getBoundingClientRect();
      const midPoint = rect.left + rect.width / 2;
      return clientX >= midPoint ? secondSub : firstSub;
    }

    return clampedXRef.current >= w * 0.5 ? secondSub : firstSub;
  };

  const finishSubGesture = (clientX?: number) => {
    if (!isSecondSwitch) return;
    clearHoldTimer();

    const startX = startXRef.current;
    const wasHolding = holdActiveRef.current;
    const wasMoved = movedRef.current;

    startXRef.current = null;
    lastXRef.current = null;
    movedRef.current = false;
    holdActiveRef.current = false;

    const { totalInner, halfWidth: w } = measureTrack();

    setIsDragging(false);
    setIsHolding(false);
    setScaleY(1);
    setContainerStretchX(0);
    setContainerPullX(0);

    if (startX === null) {
      syncRestPill(activeSubIndex, totalInner);
      return;
    }

    if (wasMoved || wasHolding) {
      const targetTab = resolveReleasedTab(clientX);
      const targetIndex: 0 | 1 = targetTab === secondSub ? 1 : 0;
      syncRestPill(targetIndex, totalInner);

      if (targetTab !== activeTab) {
        onActiveTabChange(targetTab);
        haptic(10);
      }
      return;
    }

    // Si fue un tap sin mover ni activar hold, el onClick del botón maneja el cambio
    void w;
    syncRestPill(activeSubIndex, totalInner);
  };

  const handleTabTap = (nextTab: SubVal) => {
    if (!isSecondSwitch) return;
    clearHoldTimer();
    const { totalInner } = measureTrack();
    const nextIdx: 0 | 1 = nextTab === secondSub ? 1 : 0;
    syncRestPill(nextIdx, totalInner);
    if (nextTab !== activeTab) {
      onActiveTabChange(nextTab);
      haptic(10);
    }
  };

  return (
    <div className={`flex items-center ${className}`}>
      <AnimatePresence initial={false}>
        {isSecondSwitch && (
          <motion.button
            key="two-part-back-chevron-btn"
            type="button"
            aria-label={labels.backToPrimaryAria}
            initial={{
              opacity: 0,
              width: 0,
              marginRight: 0,
              scale: 0.72,
              x: -8,
            }}
            animate={{
              opacity: 1,
              width: 44,
              marginRight: 10,
              scale: 1,
              x: 0,
            }}
            exit={{
              opacity: 0,
              width: 0,
              marginRight: 0,
              scale: 0.72,
              x: -8,
            }}
            transition={iosSwitchSpring}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleBackToPrimary}
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="flex h-[44px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
          >
            <ChevronLeft size={19} strokeWidth={2.5} />
          </motion.button>
        )}
      </AnimatePresence>

      {!isSecondSwitch ? (
        <div
          style={{
            backgroundColor: 'var(--bg-pill)',
            borderColor: 'var(--border-subtle)',
          }}
          className="relative flex flex-1 rounded-full border p-[5px] shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
        >
          <button
            type="button"
            onClick={handleBackToPrimary}
            style={{ color: 'var(--accent-on-primary)' }}
            className="relative z-[1] flex-1 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
          >
            <motion.div
              layoutId={`two-part-active-pill-${primaryMain}-${secondaryMain}`}
              transition={iosSwitchSpring}
              style={{
                background: 'var(--accent-gradient)',
                boxShadow: '0 4px 12px var(--accent-ring)',
              }}
              className="absolute inset-0 -z-[1] rounded-full"
            />
            <span className="inline-flex items-center justify-center gap-1.5">
              <span>{labels.firstMain}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={handleOpenSecondarySection}
            style={{ color: 'var(--text-muted)' }}
            className="relative z-[1] flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold"
          >
            <span>{labels.secondMain}</span>
            {labels.secondaryBadge && (
              <span
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
                className="rounded-full px-1.5 py-[1px] text-[9px] font-black uppercase tracking-wider"
              >
                {labels.secondaryBadge}
              </span>
            )}
          </button>
        </div>
      ) : (
        <motion.div
          ref={trackRef}
          role="tablist"
          animate={{
            x: containerPullX,
            scaleX: 1 + containerStretchX + (isHolding ? 0.008 : 0),
            scaleY: 1 - containerStretchX * 0.25 + (isHolding ? 0.012 : 0),
          }}
          transition={isDragging ? dragFollowSpring : smoothPillSpring}
          onPointerDown={handleSubPointerDown}
          onPointerMove={handleSubPointerMove}
          onPointerUp={(e) => finishSubGesture(e.clientX)}
          onPointerCancel={() => finishSubGesture()}
          style={{
            backgroundColor: 'var(--bg-pill)',
            borderColor: 'var(--border-subtle)',
          }}
          className="relative flex flex-1 touch-none select-none overflow-hidden rounded-full border p-[5px] shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
        >
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{
              x: pillLeft,
              width: pillWidth,
              scaleY,
            }}
            transition={isDragging ? dragFollowSpring : smoothPillSpring}
            style={{
              background: 'var(--accent-gradient)',
              boxShadow: '0 4px 12px var(--accent-ring)',
            }}
            className="pointer-events-none absolute bottom-[5px] left-[5px] top-[5px] z-0 rounded-full"
          />

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === firstSub}
            onClick={() => handleTabTap(firstSub)}
            style={{
              color:
                activeTab === firstSub
                  ? 'var(--accent-on-primary)'
                  : 'var(--text-muted)',
            }}
            className="relative z-[1] flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold transition-colors duration-150"
          >
            <span>{labels.firstSub}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === secondSub}
            onClick={() => handleTabTap(secondSub)}
            style={{
              color:
                activeTab === secondSub
                  ? 'var(--accent-on-primary)'
                  : 'var(--text-muted)',
            }}
            className="relative z-[1] flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border-none bg-transparent py-2.5 text-xs font-extrabold transition-colors duration-150"
          >
            <span>{labels.secondSub}</span>
          </button>
        </motion.div>
      )}
    </div>
  );
}