import React, { useRef, useState, useCallback, useEffect, useLayoutEffect } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { JSX } from 'react/jsx-runtime';
import { useTheme } from '../context/ThemeContext';

type Tab = 'home' | 'discover' | 'add' | 'friends' | 'profile';

type NavbarProps = {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  onRefreshTab?: (tab: Tab) => void;
};

const HOLD_TO_DRAG_MS = 220;
const DRAG_MOVE_THRESHOLD_PX = 8;

const pillSpringConfig = {
  stiffness: 480,
  damping: 34,
  mass: 0.8,
};

const iconSpring = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 26,
};

const stretchSpring = {
  type: 'spring' as const,
  stiffness: 390,
  damping: 26,
  mass: 0.75,
};

const HomeIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="23"
    height="23"
    viewBox="0 0 24 24"
    fill={active ? 'var(--accent-text)' : 'none'}
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
    <polyline points="9,22 9,12 15,12 15,22" />
  </svg>
);

const DiscoverIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="23"
    height="23"
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const FriendsIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="23"
    height="23"
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 00-3-3.87" />
    <path d="M16 3.13a4 4 0 010 7.75" />
  </svg>
);

const ProfileIcon = ({ active, inactiveStroke }: { active: boolean; inactiveStroke: string }) => (
  <svg
    width="23"
    height="23"
    viewBox="0 0 24 24"
    fill="none"
    stroke={active ? 'var(--accent-text)' : inactiveStroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const NAV_ITEMS: Array<{
  tab: Exclude<Tab, 'add'>;
  label: string;
  renderIcon: (active: boolean, inactiveStroke: string) => JSX.Element;
}> = [
  {
    tab: 'home',
    label: 'Home',
    renderIcon: (active, inactiveStroke) => (
      <HomeIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
  {
    tab: 'discover',
    label: 'Discover',
    renderIcon: (active, inactiveStroke) => (
      <DiscoverIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
  {
    tab: 'friends',
    label: 'Friends',
    renderIcon: (active, inactiveStroke) => (
      <FriendsIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
  {
    tab: 'profile',
    label: 'Profile',
    renderIcon: (active, inactiveStroke) => (
      <ProfileIcon active={active} inactiveStroke={inactiveStroke} />
    ),
  },
];

export default function Navbar({ activeTab, onTabChange, onRefreshTab }: NavbarProps) {
  const { mode } = useTheme();
  const inactiveStroke = mode === 'dark' ? '#A1A1AA' : '#343434';
  const isAddActive = activeTab === 'add';

  const navRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<Exclude<Tab, 'add'>, HTMLButtonElement | null>>({
    home: null,
    discover: null,
    friends: null,
    profile: null,
  });

  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const lastClientXRef = useRef(0);
  const pressedTabRef = useRef<Exclude<Tab, 'add'> | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const isGlassDragActiveRef = useRef(false);
  const tapPulseTimerRef = useRef<number | null>(null);
  const hasInitializedPillRef = useRef(false);

  const [isGlassDragActive, setIsGlassDragActive] = useState(false);
  const [hoveredTab, setHoveredTab] = useState<Exclude<Tab, 'add'> | null>(null);
  const [isTapPulsing, setIsTapPulsing] = useState(false);

  const targetPillX = useMotionValue(0);
  const targetPillWidth = useMotionValue(56);
  const pillX = useSpring(targetPillX, pillSpringConfig);
  const pillWidth = useSpring(targetPillWidth, pillSpringConfig);

  const rawEdgePull = useMotionValue(0);
  const smoothEdgePull = useSpring(rawEdgePull, stretchSpring);
  const navBaseScale = useSpring(isGlassDragActive ? 1.025 : 1, stretchSpring);
  const navScaleX = useTransform([navBaseScale, smoothEdgePull], ([base, pull]) => {
    const b = Number(base);
    const p = Number(pull);
    return b * (1 + Math.abs(p) * 0.045);
  });
  const navScaleY = useTransform([navBaseScale, smoothEdgePull], ([base, pull]) => {
    const b = Number(base);
    const p = Number(pull);
    return b * (1 - Math.abs(p) * 0.025);
  });
  const navShiftX = useTransform(smoothEdgePull, [-1, 0, 1], [-6, 0, 6]);

  useEffect(() => {
    navBaseScale.set(isGlassDragActive ? 1.025 : 1);
  }, [isGlassDragActive, navBaseScale]);

  const targetTab: Exclude<Tab, 'add'> | null =
    isGlassDragActive && hoveredTab
      ? hoveredTab
      : activeTab !== 'add'
      ? activeTab
      : null;

  const getTabPillMetrics = useCallback(
    (tab: Exclude<Tab, 'add'>) => {
      const trackEl = trackRef.current;
      const btnEl = buttonRefs.current[tab];
      if (!trackEl || !btnEl) return null;

      const trackRect = trackEl.getBoundingClientRect();
      const btnRect = btnEl.getBoundingClientRect();

      const currentScaleX = navScaleX.get() || 1;
      const unscaledTrackWidth = trackEl.offsetWidth || trackRect.width / currentScaleX;
      const unscaledBtnWidth = btnEl.offsetWidth || btnRect.width / currentScaleX;

      const trackCenterClientX = trackRect.left + trackRect.width / 2;
      const btnCenterClientX = btnRect.left + btnRect.width / 2;
      const btnCenterLocalX =
        unscaledTrackWidth / 2 + (btnCenterClientX - trackCenterClientX) / currentScaleX;

      const desiredWidth = Math.min(unscaledBtnWidth - 4, 60);
      const pillW = Math.max(42, Math.min(desiredWidth, unscaledTrackWidth));
      const rawLeft = btnCenterLocalX - pillW / 2;
      const maxLeft = Math.max(0, unscaledTrackWidth - pillW);
      const clampedX = Math.max(0, Math.min(maxLeft, rawLeft));

      return { x: clampedX, width: pillW, unscaledTrackWidth, currentScaleX };
    },
    [navScaleX]
  );

  const movePillToTab = useCallback(
    (tab: Exclude<Tab, 'add'> | null, instant = false) => {
      if (!tab) return;
      const metrics = getTabPillMetrics(tab);
      if (!metrics) return;

      targetPillX.set(metrics.x);
      targetPillWidth.set(metrics.width);

      if (instant) {
        pillX.jump(metrics.x);
        pillWidth.jump(metrics.width);
      }
    },
    [getTabPillMetrics, pillWidth, pillX, targetPillWidth, targetPillX]
  );

  // Sigue libremente la posición del dedo sin lock-in en cada pestaña
  const followPointerWithoutLock = useCallback(
    (clientX: number, nearestTab: Exclude<Tab, 'add'>) => {
      const trackEl = trackRef.current;
      if (!trackEl) return;

      const metrics = getTabPillMetrics(nearestTab);
      const trackRect = trackEl.getBoundingClientRect();
      const currentScaleX = navScaleX.get() || 1;
      const unscaledTrackWidth = trackEl.offsetWidth || trackRect.width / currentScaleX;
      const pillW = metrics ? metrics.width : 52;

      const trackCenterClientX = trackRect.left + trackRect.width / 2;
      const fingerLocalX =
        unscaledTrackWidth / 2 + (clientX - trackCenterClientX) / currentScaleX;

      const rawLeft = fingerLocalX - pillW / 2;
      const maxLeft = Math.max(0, unscaledTrackWidth - pillW);
      const clampedX = Math.max(0, Math.min(maxLeft, rawLeft));

      targetPillX.set(clampedX);
      targetPillWidth.set(pillW);
    },
    [getTabPillMetrics, navScaleX, targetPillWidth, targetPillX]
  );

  useLayoutEffect(() => {
    const shouldJump = !hasInitializedPillRef.current;
    movePillToTab(targetTab, shouldJump);
    if (targetTab) {
      hasInitializedPillRef.current = true;
    }
  }, [targetTab, mode, isAddActive, movePillToTab]);

  useEffect(() => {
    const handleResize = () => movePillToTab(targetTab, true);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [targetTab, movePillToTab]);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearHoldTimer();
      if (tapPulseTimerRef.current !== null) {
        window.clearTimeout(tapPulseTimerRef.current);
      }
    };
  }, [clearHoldTimer]);

  const triggerTabSelection = useCallback(
    (tab: Tab) => {
      if (tab !== 'add') {
        movePillToTab(tab, false);
      }

      setIsTapPulsing(true);
      if (tapPulseTimerRef.current !== null) {
        window.clearTimeout(tapPulseTimerRef.current);
      }
      tapPulseTimerRef.current = window.setTimeout(() => {
        setIsTapPulsing(false);
      }, 200);

      if (activeTab === tab) {
        onTabChange(tab);
        onRefreshTab?.(tab);
        window.dispatchEvent(
          new CustomEvent('cookly:refresh-tab', { detail: { tab } })
        );
      } else {
        onTabChange(tab);
      }
    },
    [activeTab, movePillToTab, onRefreshTab, onTabChange]
  );

  const getClosestTabAtX = useCallback(
    (clientX: number): Exclude<Tab, 'add'> => {
      let bestTab: Exclude<Tab, 'add'> =
        activeTab !== 'add' ? activeTab : 'home';
      let bestDist = Infinity;

      for (const item of NAV_ITEMS) {
        const el = buttonRefs.current[item.tab];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const dist = Math.abs(clientX - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          bestTab = item.tab;
        }
      }

      return bestTab;
    },
    [activeTab]
  );

  const updateLateralStretch = useCallback(
    (clientX: number) => {
      const navEl = navRef.current;
      if (!navEl) return;

      const rect = navEl.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const halfWidth = Math.max(rect.width / 2, 1);

      const normalized = (clientX - centerX) / halfWidth;
      const clamped = Math.max(-1.25, Math.min(1.25, normalized));
      rawEdgePull.set(clamped * 0.85);
    },
    [rawEdgePull]
  );

  const activateGlassDragMode = useCallback(
    (clientX: number, currentNavEl?: HTMLElement | null) => {
      if (isGlassDragActiveRef.current) return;
      isGlassDragActiveRef.current = true;
      setIsGlassDragActive(true);

      const nearestTab = getClosestTabAtX(clientX);
      setHoveredTab(nearestTab);
      followPointerWithoutLock(clientX, nearestTab);
      updateLateralStretch(clientX);

      if (
        currentNavEl &&
        pointerIdRef.current !== null &&
        !currentNavEl.hasPointerCapture(pointerIdRef.current)
      ) {
        try {
          currentNavEl.setPointerCapture(pointerIdRef.current);
        } catch {}
      }
    },
    [followPointerWithoutLock, getClosestTabAtX, updateLateralStretch]
  );

  const handleBarPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-add-button="true"]')) {
      return;
    }

    clearHoldTimer();
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    lastClientXRef.current = e.clientX;
    pressedTabRef.current = getClosestTabAtX(e.clientX);
    isGlassDragActiveRef.current = false;

    const navElement = e.currentTarget;
    holdTimerRef.current = window.setTimeout(() => {
      activateGlassDragMode(lastClientXRef.current, navElement);
    }, HOLD_TO_DRAG_MS);
  };

  const handleBarPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    lastClientXRef.current = e.clientX;

    if (
      !isGlassDragActiveRef.current &&
      Math.abs(e.clientX - startXRef.current) > DRAG_MOVE_THRESHOLD_PX
    ) {
      clearHoldTimer();
      activateGlassDragMode(e.clientX, e.currentTarget);
    }

    if (!isGlassDragActiveRef.current) return;

    const nearestTab = getClosestTabAtX(e.clientX);
    setHoveredTab(nearestTab);
    followPointerWithoutLock(e.clientX, nearestTab);
    updateLateralStretch(e.clientX);
  };

  const finishBarPointer = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    clearHoldTimer();

    if (
      e.currentTarget.hasPointerCapture &&
      e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const wasGlassDrag = isGlassDragActiveRef.current;
    const finalTab = wasGlassDrag
      ? getClosestTabAtX(e.clientX)
      : pressedTabRef.current ?? getClosestTabAtX(e.clientX);

    pointerIdRef.current = null;
    pressedTabRef.current = null;
    isGlassDragActiveRef.current = false;

    setIsGlassDragActive(false);
    setHoveredTab(null);
    rawEdgePull.set(0);

    if (!wasGlassDrag) {
      triggerTabSelection(finalTab);
      return;
    }

    movePillToTab(finalTab, false);
    if (finalTab !== activeTab) {
      triggerTabSelection(finalTab);
    }
  };

  const renderTabButton = (item: (typeof NAV_ITEMS)[number]) => {
    const isCurrentTab = activeTab === item.tab;
    const isHighlighted = targetTab === item.tab;

    return (
      <motion.button
        key={item.tab}
        ref={(el) => {
          buttonRefs.current[item.tab] = el;
        }}
        type="button"
        aria-label={item.label}
        onClick={(e) => {
          e.preventDefault();
        }}
        whileTap={{ scale: 0.9 }}
        transition={iconSpring}
        className="relative z-[2] flex h-full flex-1 cursor-pointer select-none flex-col items-center justify-center rounded-full border-none bg-transparent"
      >
        <motion.span
          animate={{
            scale: isHighlighted
              ? isGlassDragActive
                ? 1.12
                : 1.07
              : 1,
            y: isHighlighted ? -0.5 : 0,
            opacity: isHighlighted || isCurrentTab ? 1 : 0.85,
          }}
          transition={iconSpring}
          className="relative z-[2] flex items-center justify-center"
        >
          {item.renderIcon(isHighlighted, inactiveStroke)}
        </motion.span>
      </motion.button>
    );
  };

  return (
    <motion.nav
      ref={navRef}
      onPointerDown={handleBarPointerDown}
      onPointerMove={handleBarPointerMove}
      onPointerUp={finishBarPointer}
      onPointerCancel={finishBarPointer}
      style={{
        x: navShiftX,
        scaleX: navScaleX,
        scaleY: navScaleY,
        transformOrigin: 'center center',
        touchAction: isGlassDragActive ? 'none' : 'pan-y',
      }}
      className={`fixed bottom-[24px] left-1/2 z-50 h-[64px] w-[calc(100%-50px)] max-w-[420px] -translate-x-1/2 select-none overflow-visible rounded-full px-[7px] py-[6px] lg:bottom-7 lg:max-w-[460px] ${
        isGlassDragActive ? 'cursor-grabbing' : 'cursor-pointer'
      }`}
    >
      {/* Capa de vidrio con iluminación leve cuando está en modo arrastrar */}
      <div
        aria-hidden="true"
        style={{
          background: isGlassDragActive
            ? mode === 'dark'
              ? 'rgba(38, 38, 48, 0.88)'
              : 'rgba(255, 255, 255, 0.88)'
            : mode === 'dark'
            ? 'rgba(24, 24, 30, 0.78)'
            : 'rgba(255, 255, 255, 0.75)',
          backdropFilter: 'blur(25px) saturate(180%)',
          WebkitBackdropFilter: 'blur(25px) saturate(180%)',
          border: isGlassDragActive
            ? mode === 'dark'
              ? '1px solid rgba(255, 255, 255, 0.24)'
              : '1px solid rgba(255, 255, 255, 0.75)'
            : mode === 'dark'
            ? '1px solid rgba(255, 255, 255, 0.12)'
            : '1px solid rgba(255, 255, 255, 0.46)',
          boxShadow: isGlassDragActive
            ? mode === 'dark'
              ? '0 14px 38px rgba(0, 0, 0, 0.32), 0 0 22px rgba(255, 255, 255, 0.14)'
              : '0 14px 38px rgba(0, 0, 0, 0.22), 0 0 24px rgba(255, 255, 255, 0.55)'
            : isAddActive
            ? '0 14px 36px rgba(0, 0, 0, 0.22)'
            : '0 12px 32px rgba(0, 0, 0, 0.20)',
        }}
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full px-[7px] py-[6px] transition-all duration-200"
      >
        <div className="relative h-full w-full">
          <motion.span
            animate={{
              opacity: targetTab ? 1 : 0,
              scale: isTapPulsing ? 1.02 : 1,
            }}
            transition={{
              opacity: { duration: 0.14 },
              scale: iconSpring,
            }}
            style={{
              position: 'absolute',
              top: '2px',
              bottom: '2px',
              left: 0,
              x: pillX,
              width: pillWidth,
              borderRadius: '9999px',
              background: isGlassDragActive
                ? mode === 'dark'
                  ? 'rgba(255, 255, 255, 0.24)'
                  : 'rgba(255, 255, 255, 0.85)'
                : mode === 'dark'
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(255, 255, 255, 0.62)',
            }}
          />
        </div>
      </div>

      {/* Pista interactiva con overflow-visible para que el botón Add y su aura queden por encima sin cortarse */}
      <div
        ref={trackRef}
        className="relative z-10 flex h-full w-full items-center justify-between gap-1 overflow-visible"
      >
        {renderTabButton(NAV_ITEMS[0])}
        {renderTabButton(NAV_ITEMS[1])}

        {/* Add — center floating button con aura iOS 26 por encima de todo */}
        <div className="relative z-[30] flex flex-1 items-center justify-center overflow-visible">
          <div className="relative flex h-[48px] w-[48px] items-center justify-center overflow-visible">
            <AnimatePresence mode="wait">
              {isAddActive && (
                <motion.div
                  key="ios26-add-active-glow"
                  initial={{ opacity: 0, scale: 0.78 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.75 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="pointer-events-none absolute inset-0 z-[15] overflow-visible"
                >
                  <motion.span
                    animate={{
                      opacity: mode === 'dark' ? [0.42, 0.72, 0.42] : [0.48, 0.82, 0.48],
                      scale: [0.98, 1.12, 0.98],
                    }}
                    transition={{
                      duration: 2.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{
                      background: 'var(--accent-gradient)',
                      boxShadow: '0 0 24px var(--accent-ring)',
                    }}
                    className="pointer-events-none absolute -inset-[8px] rounded-full blur-[9px]"
                  />

                  <motion.span
                    animate={{
                      opacity: [0.55, 0.95, 0.55],
                      scale: [1, 1.07, 1],
                    }}
                    transition={{
                      duration: 2.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{
                      borderColor: 'var(--accent-primary)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                    className="pointer-events-none absolute -inset-[5px] rounded-full border backdrop-blur-md"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              data-add-button="true"
              aria-label="Add"
              onClick={() => triggerTabSelection('add')}
              animate={{
                scale: isAddActive ? 1.02 : 1,
                rotate: isAddActive ? 90 : 0,
              }}
              whileHover={{ scale: isAddActive ? 1.06 : 1.05 }}
              whileTap={{ scale: 0.88 }}
              transition={iconSpring}
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-on-primary)',
                boxShadow: isAddActive
                  ? '0 8px 24px var(--accent-ring)'
                  : '0 6px 16px var(--accent-ring)',
              }}
              className="relative z-[30] flex h-[48px] w-[48px] cursor-pointer items-center justify-center rounded-full border border-white/30"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </motion.button>
          </div>
        </div>

        {renderTabButton(NAV_ITEMS[2])}
        {renderTabButton(NAV_ITEMS[3])}
      </div>
    </motion.nav>
  );
}