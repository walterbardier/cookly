import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
} from 'framer-motion';
import type { Recipe } from '../data/mockData';
import { CATEGORIES } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

const iosEase = [0.22, 1, 0.36, 1] as const;

const iosSpring = {
  type: 'spring',
  stiffness: 430,
  damping: 32,
  mass: 0.85,
} as const;

const SCALE_OPTIONS = [
  { multiplier: 0.5, label: '0.5x' },
  { multiplier: 1, label: '1x' },
  { multiplier: 2, label: '2x' },
  { multiplier: 3, label: '3x' },
  { multiplier: 4, label: '4x' },
] as const;

type ScaleMultiplier = (typeof SCALE_OPTIONS)[number]['multiplier'];

type Props = {
  recipe: Recipe;
  onClose: () => void;
};

const FRACTION_MAP: Record<string, number> = {
  '½': 0.5,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 0.25,
  '¾': 0.75,
  '⅕': 0.2,
  '⅖': 0.4,
  '⅗': 0.6,
  '⅘': 0.8,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
};

function formatScaledNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  const rounded = Math.round(value * 100) / 100;
  const whole = Math.floor(rounded + 1e-6);
  const frac = rounded - whole;

  const commonFractions: [number, string][] = [
    [0.125, '⅛'],
    [0.25, '¼'],
    [1 / 3, '⅓'],
    [0.375, '⅜'],
    [0.5, '½'],
    [0.625, '⅝'],
    [2 / 3, '⅔'],
    [0.75, '¾'],
    [0.875, '⅞'],
  ];

  for (const [fVal, symbol] of commonFractions) {
    if (Math.abs(frac - fVal) < 0.045) {
      return whole > 0 ? `${whole} ${symbol}` : symbol;
    }
  }

  if (Math.abs(frac) < 0.045) {
    return String(whole);
  }

  if (Math.abs(1 - frac) < 0.045) {
    return String(whole + 1);
  }

  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(/\.0$/, '');
}

function parseLeadingQuantity(text: string): { amount: number; rest: string } | null {
  const trimmed = text.trim();

  const mixedUnicode = trimmed.match(
    /^(\d+)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅛⅜⅝⅞])\s*(.*)$/
  );
  if (mixedUnicode) {
    const base = Number(mixedUnicode[1]);
    const frac = FRACTION_MAP[mixedUnicode[2]] ?? 0;
    return { amount: base + frac, rest: mixedUnicode[3] };
  }

  const singleUnicode = trimmed.match(/^([½⅓⅔¼¾⅕⅖⅗⅘⅛⅜⅝⅞])\s*(.*)$/);
  if (singleUnicode) {
    const frac = FRACTION_MAP[singleUnicode[1]] ?? 0;
    return { amount: frac, rest: singleUnicode[2] };
  }

  const mixedAscii = trimmed.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)\s*(.*)$/);
  if (mixedAscii) {
    const whole = Number(mixedAscii[1]);
    const num = Number(mixedAscii[2]);
    const den = Number(mixedAscii[3]);
    if (den !== 0) {
      return { amount: whole + num / den, rest: mixedAscii[4] };
    }
  }

  const simpleFraction = trimmed.match(/^(\d+)\s*\/\s*(\d+)\s*(.*)$/);
  if (simpleFraction) {
    const num = Number(simpleFraction[1]);
    const den = Number(simpleFraction[2]);
    if (den !== 0) {
      return { amount: num / den, rest: simpleFraction[3] };
    }
  }

  const numberMatch = trimmed.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (numberMatch) {
    const parsed = Number(numberMatch[1].replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      return { amount: parsed, rest: numberMatch[2] };
    }
  }

  return null;
}

export function scaleIngredientText(rawIngredient: string, multiplier: ScaleMultiplier): string {
  if (multiplier === 1) return rawIngredient;
  const parsed = parseLeadingQuantity(rawIngredient);
  if (!parsed) return rawIngredient;

  const scaled = formatScaledNumber(parsed.amount * multiplier);
  if (!scaled) return rawIngredient;

  return parsed.rest ? `${scaled} ${parsed.rest}` : scaled;
}

type DockStage = 'prepare' | 'readyToStart' | 'step';

const HEADER_OFFSET = 76;

export default function CookingModeModal({ recipe, onClose }: Props) {
  const { language } = useLanguage();
  const { mode } = useTheme();
  const lang: 'es' | 'en' = language === 'en' ? 'en' : 'es';

  const [scale, setScale] = useState<ScaleMultiplier>(1);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(
    () => new Set()
  );
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(
    () => new Set()
  );
  const [dockStage, setDockStage] = useState<DockStage>('prepare');
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [showCelebration, setShowCelebration] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLDivElement>(null);
  const ingredientsSectionRef = useRef<HTMLElement>(null);
  const stepCardRefs = useRef<(HTMLElement | null)[]>([]);

  const { scrollYProgress } = useScroll({
    container: containerRef,
  });

  // Transformación fluida al scrollear + blur progresivo manteniendo proporción natural de la imagen
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    container: containerRef,
    offset: ['start start', 'end start'],
  });

  const heroRadius = useTransform(heroScrollProgress, [0, 0.75], [0, 36]);
  const heroScale = useTransform(heroScrollProgress, [0, 0.85], [1, 0.955]);
  const heroY = useTransform(heroScrollProgress, [0, 0.85], [0, 18]);
  const heroImageScale = useTransform(heroScrollProgress, [0, 1], [1.02, 1.12]);
  const heroImageY = useTransform(heroScrollProgress, [0, 1], [0, 36]);
  const heroImageBlur = useTransform(heroScrollProgress, [0, 0.85], [0, 14]);
  const heroImageFilter = useTransform(heroImageBlur, (b) => `blur(${b.toFixed(1)}px)`);

  const scrollToElementWithOffset = useCallback(
    (el: HTMLElement | null, extraOffset = HEADER_OFFSET) => {
      const container = containerRef.current;
      if (!container || !el) return;
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const targetTop = container.scrollTop + (elRect.top - containerRect.top) - extraOffset;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
    },
    []
  );

  const rawIngredients = useMemo(
    () => (Array.isArray(recipe.ingredients) ? recipe.ingredients.filter(Boolean) : []),
    [recipe.ingredients]
  );

  const rawSteps = useMemo(
    () => (Array.isArray(recipe.steps) ? recipe.steps.filter(Boolean) : []),
    [recipe.steps]
  );

  const scaledServings = useMemo(() => {
    const base = Number(recipe.servings);
    if (!Number.isFinite(base) || base <= 0) return null;
    return formatScaledNumber(base * scale);
  }, [recipe.servings, scale]);

  const categoryInfo = useMemo(
    () => CATEGORIES.find((c) => c.id === recipe.category),
    [recipe.category]
  );

  // Bloqueo total de scroll en la página de fondo
  useEffect(() => {
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyTouchAction = document.body.style.touchAction;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    const preventBackgroundTouchMove = (e: TouchEvent) => {
      const target = e.target as Node | null;
      if (containerRef.current && target && containerRef.current.contains(target)) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const preventBackgroundWheel = (e: WheelEvent) => {
      const target = e.target as Node | null;
      if (containerRef.current && target && containerRef.current.contains(target)) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('touchmove', preventBackgroundTouchMove, { passive: false });
    window.addEventListener('wheel', preventBackgroundWheel, { passive: false });

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.touchAction = prevBodyTouchAction;
      window.removeEventListener('touchmove', preventBackgroundTouchMove);
      window.removeEventListener('wheel', preventBackgroundWheel);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const toggleIngredient = (index: number) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const toggleStepDone = (index: number) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const goToIngredients = () => {
    setDockStage('readyToStart');
    requestAnimationFrame(() => {
      scrollToElementWithOffset(ingredientsSectionRef.current, HEADER_OFFSET);
    });
  };

  const goToStep = (index: number) => {
    if (rawSteps.length === 0) {
      setShowCelebration(true);
      return;
    }
    const clamped = Math.max(0, Math.min(index, rawSteps.length - 1));
    setActiveStepIndex(clamped);
    setDockStage('step');
    requestAnimationFrame(() => {
      scrollToElementWithOffset(stepCardRefs.current[clamped] ?? null, HEADER_OFFSET + 12);
    });
  };

  const handleTopStepsClick = () => {
    goToStep(activeStepIndex);
  };

  const handleBottomMainClick = () => {
    if (dockStage === 'prepare') {
      goToIngredients();
      return;
    }

    if (dockStage === 'readyToStart') {
      goToStep(0);
      return;
    }

    if (rawSteps.length === 0) {
      setShowCelebration(true);
      return;
    }

    const isAtLastStep = activeStepIndex >= rawSteps.length - 1;

    setCompletedSteps((prev) => {
      const next = new Set(prev);
      next.add(activeStepIndex);
      if (isAtLastStep) {
        for (let i = 0; i < rawSteps.length; i++) {
          next.add(i);
        }
      }
      return next;
    });

    if (isAtLastStep) {
      setShowCelebration(true);
      return;
    }

    goToStep(activeStepIndex + 1);
  };

  const handleBottomBackClick = () => {
    if (dockStage === 'readyToStart') {
      setDockStage('prepare');
      containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (dockStage === 'step') {
      if (activeStepIndex <= 0) {
        goToIngredients();
        return;
      }
      goToStep(activeStepIndex - 1);
    }
  };

  const isBackDisabled = dockStage === 'prepare';
  const showStepCounter = dockStage === 'step' && rawSteps.length > 0;
  const isAtFinalStep = dockStage === 'step' && activeStepIndex >= rawSteps.length - 1;

  const bottomButtonLabel = useMemo(() => {
    if (dockStage === 'prepare') {
      return lang === 'en' ? 'Prepare' : 'Preparar';
    }
    if (dockStage === 'readyToStart') {
      return lang === 'en' ? 'Start' : 'Empezar';
    }
    if (isAtFinalStep) {
      return lang === 'en' ? 'Done' : 'Listo';
    }
    return lang === 'en' ? 'Next' : 'Siguiente';
  }, [dockStage, isAtFinalStep, lang]);

  const surfaceBg = mode === 'dark' ? '#0B0B0E' : '#F2F2F7';
  const topBlurTint =
    mode === 'dark'
      ? 'rgba(11, 11, 14, 0.88)'
      : 'rgba(242, 242, 247, 0.88)';
  const floatingGlassBg =
    mode === 'dark'
      ? 'rgba(28, 28, 34, 0.44)'
      : 'rgba(255, 255, 255, 0.46)';
  const bottomGlassBg =
    mode === 'dark'
      ? 'rgba(22, 22, 27, 0.56)'
      : 'rgba(255, 255, 255, 0.62)';

  const topBlurGradientMask: React.CSSProperties = {
    WebkitMaskImage:
      'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 48%, rgba(0,0,0,0) 100%)',
    maskImage:
      'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 48%, rgba(0,0,0,0) 100%)',
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.02 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.01 }}
      transition={{ duration: 0.34, ease: iosEase }}
      style={{
        backgroundColor: surfaceBg,
        color: 'var(--text-primary)',
      }}
      className="fixed inset-0 z-[200] flex h-dvh w-screen touch-none flex-col overflow-hidden select-none"
    >
      {/* Luces ambientales suaves y lentas estilo Apple con color del tema */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <motion.div
          animate={{
            x: [0, 42, -22, 0],
            y: [0, -32, 26, 0],
            scale: [1, 1.14, 0.96, 1],
            opacity: mode === 'dark' ? [0.18, 0.26, 0.15, 0.18] : [0.15, 0.24, 0.13, 0.15],
          }}
          transition={{
            duration: 18,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            background: 'var(--accent-gradient)',
            filter: 'blur(96px)',
            willChange: 'transform, opacity',
          }}
          className="absolute -left-24 top-12 h-88 w-88 rounded-full"
        />

        <motion.div
          animate={{
            x: [0, -38, 24, 0],
            y: [0, 34, -24, 0],
            scale: [1, 0.94, 1.12, 1],
            opacity: mode === 'dark' ? [0.14, 0.22, 0.12, 0.14] : [0.12, 0.2, 0.1, 0.12],
          }}
          transition={{
            duration: 22,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            background: 'var(--accent-gradient)',
            filter: 'blur(112px)',
            willChange: 'transform, opacity',
          }}
          className="absolute -right-28 bottom-20 h-96 w-96 rounded-full"
        />
      </div>

      {/* Línea de progreso pegada arriba del todo + header flotante sobre desenfoque degradado iOS */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30">
        <div
          aria-hidden="true"
          style={{
            ...topBlurGradientMask,
            backgroundColor: topBlurTint,
          }}
          className="pointer-events-none absolute inset-x-0 top-0 h-28 backdrop-blur-2xl backdrop-saturate-150"
        />

        <div
          style={{ backgroundColor: 'rgba(128, 128, 128, 0.14)' }}
          className="relative z-20 h-[3px] w-full overflow-hidden"
        >
          <motion.div
            style={{
              scaleX: scrollYProgress,
              transformOrigin: '0% 50%',
              background: 'var(--accent-gradient)',
            }}
            className="h-full w-full"
          />
        </div>

        <motion.div
          initial={{ opacity: 0, y: -12, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ delay: 0.08, duration: 0.42, ease: iosEase }}
          className="relative z-20 mx-auto flex max-w-xl items-center justify-between gap-2.5 px-4 py-3 sm:px-6"
        >
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.2, ease: iosEase }}
            onClick={onClose}
            style={{
              backgroundColor: floatingGlassBg,
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="pointer-events-auto flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-[13px] font-extrabold shadow-[0_6px_20px_rgba(0,0,0,0.08)] backdrop-blur-xl"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            <span>{lang === 'en' ? 'Exit' : 'Salir'}</span>
          </motion.button>

          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.2, ease: iosEase }}
              onClick={goToIngredients}
              style={{
                backgroundColor: floatingGlassBg,
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="pointer-events-auto flex h-11 cursor-pointer items-center justify-center rounded-full border px-4 text-[13px] font-extrabold shadow-[0_6px_20px_rgba(0,0,0,0.08)] backdrop-blur-xl"
            >
              <span>{lang === 'en' ? 'Ingredients' : 'Ingredientes'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.2, ease: iosEase }}
              onClick={handleTopStepsClick}
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-on-primary)',
                boxShadow: '0 6px 18px var(--accent-ring)',
              }}
              className="pointer-events-auto flex h-11 cursor-pointer items-center justify-center rounded-full border-none px-4 text-[13px] font-black"
            >
              <span>{lang === 'en' ? 'Steps' : 'Pasos'}</span>
            </motion.button>
          </div>
        </motion.div>
      </header>

      {/* Contenedor desplazable */}
      <div
        ref={containerRef}
        className="relative z-10 flex-1 touch-pan-y overflow-y-auto overscroll-contain scroll-smooth pb-28"
      >
        {/* Bloque 1: Pantalla completa inmersiva que se transforma en card al deslizar */}
        <div ref={heroSectionRef} className="w-full">
          <motion.section
            style={{
              borderRadius: heroRadius,
              scale: heroScale,
              y: heroY,
            }}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: iosEase }}
            className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden bg-zinc-950 px-6 pb-24 pt-24 text-white shadow-[0_24px_60px_rgba(0,0,0,0.28)] sm:px-10"
          >
            {recipe.image && (
              <motion.img
                src={recipe.image}
                alt={recipe.title}
                style={{
                  scale: heroImageScale,
                  y: heroImageY,
                  filter: heroImageFilter,
                }}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/45" />

            <div className="relative z-10 mx-auto flex w-full max-w-xl items-center justify-end">
              {categoryInfo && (
                <motion.span
                  initial={{ opacity: 0, y: 12, scale: 0.94, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                  transition={{ delay: 0.14, duration: 0.48, ease: iosEase }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-4 py-2 text-xs font-extrabold backdrop-blur-xl"
                >
                  <span>{categoryInfo.emoji}</span>
                  <span>{categoryInfo.name[language]}</span>
                </motion.span>
              )}
            </div>

            <div className="relative z-10 mx-auto my-auto w-full max-w-xl py-10">
              <motion.h1
                initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: 0.18, duration: 0.58, ease: iosEase }}
                className="m-0 text-[38px] font-black leading-[1.05] tracking-[-0.8px] sm:text-[48px]"
              >
                {recipe.title}
              </motion.h1>

              {recipe.description && (
                <motion.p
                  initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ delay: 0.28, duration: 0.56, ease: iosEase }}
                  className="m-0 mt-5 text-[17px] font-medium leading-[1.55] text-white/85 sm:text-[19px]"
                >
                  {recipe.description}
                </motion.p>
              )}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.36, duration: 0.5, ease: iosEase }}
              className="relative z-10 mx-auto flex w-full max-w-xl items-center justify-between gap-3"
            >
              <span className="text-xs font-bold tracking-wide text-white/75">
                {lang === 'en' ? 'Scroll to morph & explore' : 'Deslizá para explorar'}
              </span>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.2, ease: iosEase }}
                onClick={goToIngredients}
                style={{
                  background: 'var(--accent-gradient)',
                  color: 'var(--accent-on-primary)',
                  boxShadow: '0 10px 24px var(--accent-ring)',
                }}
                className="flex h-11 cursor-pointer items-center gap-2 rounded-full border-none px-5 text-xs font-black"
              >
                <span>{lang === 'en' ? 'Prepare' : 'Preparar'}</span>
                <span>↓</span>
              </motion.button>
            </motion.div>
          </motion.section>
        </div>

        <div className="mx-auto mt-10 flex max-w-xl flex-col gap-12 px-4 sm:px-6">
          {/* Escala + Ingredientes */}
          <motion.section
            ref={ingredientsSectionRef}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.36, ease: iosEase }}
            style={{
              backgroundColor:
                mode === 'dark'
                  ? 'rgba(24, 24, 29, 0.78)'
                  : 'rgba(255, 255, 255, 0.84)',
              borderColor: 'var(--border-subtle)',
            }}
            className="flex min-h-[58dvh] scroll-mt-20 flex-col justify-between rounded-[34px] border p-6 shadow-[0_14px_36px_rgba(0,0,0,0.06)] backdrop-blur-xl sm:p-8"
          >
            <div>
              <div className="mb-5 flex flex-col items-start gap-2.5">
                <div>
                  <span
                    style={{ color: 'var(--accent-text)' }}
                    className="block text-xs font-black uppercase tracking-[0.08em]"
                  >
                    {lang === 'en' ? 'Ingredients' : 'Ingredientes'}
                  </span>
                  <h2 className="m-0 mt-1 text-2xl font-black tracking-[-0.4px] sm:text-[28px]">
                    {lang === 'en' ? 'Gather & scale' : 'Prepará y ajustá'}
                  </h2>
                </div>

                {scaledServings && (
                  <motion.div
                    key={scaledServings}
                    initial={{ opacity: 0.75, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={iosSpring}
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                    className="inline-flex items-center rounded-full px-4 py-1.5 text-xs font-black"
                  >
                    🍽 {scaledServings} {lang === 'en' ? 'servings' : 'porciones'}
                  </motion.div>
                )}
              </div>

              {/* Selector 0.5x, 1x, 2x, 3x, 4x */}
              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="mb-6 grid grid-cols-5 gap-1 rounded-full p-1"
              >
                {SCALE_OPTIONS.map((opt) => {
                  const active = scale === opt.multiplier;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setScale(opt.multiplier)}
                      style={{
                        color: active
                          ? 'var(--accent-on-primary)'
                          : 'var(--text-secondary)',
                      }}
                      className="relative z-10 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-xs font-black transition-colors"
                    >
                      {active && (
                        <motion.span
                          layoutId="cookingScalePill"
                          transition={iosSpring}
                          style={{
                            background: 'var(--accent-gradient)',
                            boxShadow: '0 4px 12px var(--accent-ring)',
                          }}
                          className="absolute inset-0 -z-10 rounded-full"
                        />
                      )}
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2.5">
                {rawIngredients.map((ing, idx) => {
                  const checked = checkedIngredients.has(idx);
                  const displayIng = scaleIngredientText(ing, scale);
                  return (
                    <motion.button
                      key={idx}
                      type="button"
                      whileTap={{ scale: 0.985 }}
                      transition={{ duration: 0.16, ease: iosEase }}
                      onClick={() => toggleIngredient(idx)}
                      style={{
                        backgroundColor: checked
                          ? 'var(--accent-soft)'
                          : 'var(--bg-subtle)',
                        borderColor: checked
                          ? 'var(--accent-primary)'
                          : 'var(--border-subtle)',
                      }}
                      className="flex w-full cursor-pointer items-center gap-3.5 rounded-[20px] border px-4 py-3.5 text-left transition-colors"
                    >
                      <span
                        style={
                          checked
                            ? {
                                background: 'var(--accent-gradient)',
                                color: 'var(--accent-on-primary)',
                              }
                            : {
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-secondary)',
                              }
                        }
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black transition-transform"
                      >
                        {checked ? '✓' : idx + 1}
                      </span>

                      <span
                        className={`flex-1 text-[16px] font-bold leading-snug sm:text-[17px] ${
                          checked ? 'line-through opacity-60' : ''
                        }`}
                      >
                        {displayIng}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.2, ease: iosEase }}
              onClick={() => goToStep(0)}
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-on-primary)',
                boxShadow: '0 8px 20px var(--accent-ring)',
              }}
              className="mt-7 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border-none text-sm font-black"
            >
              <span>{lang === 'en' ? 'Start steps' : 'Empezar pasos'}</span>
              <span>↓</span>
            </motion.button>
          </motion.section>

          {/* Cada paso en su bloque */}
          <section className="flex flex-col gap-10">
            {rawSteps.map((step, idx) => {
              const isCompleted = completedSteps.has(idx);
              return (
                <motion.article
                  key={idx}
                  ref={(el) => {
                    stepCardRefs.current[idx] = el;
                  }}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.35, ease: iosEase }}
                  onClick={() => {
                    setActiveStepIndex(idx);
                    setDockStage('step');
                  }}
                  style={{
                    backgroundColor:
                      mode === 'dark'
                        ? 'rgba(24, 24, 29, 0.78)'
                        : 'rgba(255, 255, 255, 0.84)',
                    borderColor: isCompleted
                      ? 'var(--accent-primary)'
                      : 'var(--border-subtle)',
                  }}
                  className="flex min-h-[46dvh] scroll-mt-24 flex-col justify-between rounded-[34px] border p-6 shadow-[0_14px_36px_rgba(0,0,0,0.06)] backdrop-blur-xl transition-colors sm:p-8"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        style={{
                          background: 'var(--accent-gradient)',
                          color: 'var(--accent-on-primary)',
                        }}
                        className="flex h-10 w-10 items-center justify-center rounded-full text-base font-black"
                      >
                        {idx + 1}
                      </span>
                      <span
                        style={{ color: 'var(--accent-text)' }}
                        className="text-xs font-black uppercase tracking-[0.08em]"
                      >
                        {lang === 'en'
                          ? `Step ${idx + 1} of ${rawSteps.length}`
                          : `Paso ${idx + 1} de ${rawSteps.length}`}
                      </span>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleStepDone(idx);
                      }}
                      style={
                        isCompleted
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                            }
                          : {
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--text-secondary)',
                            }
                      }
                      className="h-10 cursor-pointer rounded-full border-none px-4 text-xs font-extrabold transition-opacity hover:opacity-85"
                    >
                      {isCompleted
                        ? lang === 'en'
                          ? '✓ Done'
                          : '✓ Listo'
                        : lang === 'en'
                          ? 'Done'
                          : 'Listo'}
                    </motion.button>
                  </div>

                  <motion.p
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ delay: 0.05, duration: 0.32, ease: iosEase }}
                    className={`my-8 text-[22px] font-extrabold leading-[1.45] tracking-[-0.35px] sm:text-[26px] ${
                      isCompleted ? 'line-through opacity-65' : ''
                    }`}
                  >
                    {step}
                  </motion.p>

                  <div className="flex items-center justify-between gap-3">
                    <span
                      style={{ color: 'var(--text-muted)' }}
                      className="text-xs font-bold"
                    >
                      {idx + 1 < rawSteps.length
                        ? lang === 'en'
                          ? 'Keep scrolling for next step'
                          : 'Seguí bajando al siguiente paso'
                        : lang === 'en'
                          ? 'Final step'
                          : 'Último paso'}
                    </span>

                    {idx + 1 < rawSteps.length && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          goToStep(idx + 1);
                        }}
                        style={{
                          backgroundColor: 'var(--bg-pill)',
                          color: 'var(--text-primary)',
                        }}
                        className="h-10 cursor-pointer rounded-full border-none px-4 text-xs font-extrabold transition-opacity hover:opacity-85"
                      >
                        {lang === 'en' ? 'Next ↓' : 'Siguiente ↓'}
                      </motion.button>
                    )}
                  </div>
                </motion.article>
              );
            })}

            {/* Cierre */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.34, ease: iosEase }}
              style={{
                backgroundColor:
                  mode === 'dark'
                    ? 'rgba(24, 24, 29, 0.78)'
                    : 'rgba(255, 255, 255, 0.84)',
                borderColor: 'var(--border-subtle)',
              }}
              className="rounded-[34px] border p-7 text-center shadow-[0_14px_36px_rgba(0,0,0,0.06)] backdrop-blur-xl sm:p-8"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#34C759]/15 text-2xl">
                🎉
              </div>
              <h3 className="m-0 text-2xl font-black tracking-[-0.4px]">
                {lang === 'en' ? 'All done!' : '¡Listo por hoy!'}
              </h3>
              <p
                style={{ color: 'var(--text-secondary)' }}
                className="m-0 mx-auto mt-2 max-w-sm text-base leading-relaxed"
              >
                {lang === 'en'
                  ? `You checked off ${completedSteps.size} of ${rawSteps.length} steps.`
                  : `Marcaste ${completedSteps.size} de ${rawSteps.length} pasos.`}
              </p>

              <div className="mt-6 flex items-center justify-center gap-3">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setDockStage('prepare');
                    containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--text-primary)',
                  }}
                  className="h-11 cursor-pointer rounded-full border-none px-5 text-xs font-extrabold"
                >
                  {lang === 'en' ? 'Top' : 'Arriba'}
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setShowCelebration(true)}
                  style={{
                    background: 'var(--accent-gradient)',
                    color: 'var(--accent-on-primary)',
                  }}
                  className="h-11 cursor-pointer rounded-full border-none px-6 text-xs font-black shadow-md"
                >
                  {lang === 'en' ? 'Finish' : 'Terminar'}
                </motion.button>
              </div>
            </motion.div>
          </section>
        </div>
      </div>

      {/* Navbar inferior elástica estilo iOS 26 con expansión fluida al mostrar los números */}
      <motion.div
        initial={{ opacity: 0, y: 20, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ delay: 0.2, duration: 0.48, ease: iosEase }}
        className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4"
      >
        <motion.div
          layout
          transition={iosSpring}
          style={{
            backgroundColor: bottomGlassBg,
            borderColor: 'var(--border-subtle)',
          }}
          className="pointer-events-auto flex items-center gap-2 overflow-hidden rounded-full border p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.16)] backdrop-blur-2xl backdrop-saturate-150"
        >
          <motion.button
            layout
            type="button"
            disabled={isBackDisabled}
            whileTap={{ scale: 0.94 }}
            transition={iosSpring}
            onClick={handleBottomBackClick}
            style={{
              backgroundColor: floatingGlassBg,
              color: 'var(--text-primary)',
            }}
            className="h-11 shrink-0 cursor-pointer rounded-full border-none px-4 text-sm font-extrabold backdrop-blur-md transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
          >
            ←
          </motion.button>

          <AnimatePresence initial={false} mode="popLayout">
            {showStepCounter && (
              <motion.div
                key="step-counter"
                layout
                initial={{ opacity: 0, width: 0, x: -6 }}
                animate={{ opacity: 1, width: 'auto', x: 0 }}
                exit={{ opacity: 0, width: 0, x: -6 }}
                transition={iosSpring}
                className="overflow-hidden whitespace-nowrap"
              >
                <motion.span
                  key={activeStepIndex}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: iosEase }}
                  className="block px-2 text-xs font-black tabular-nums"
                >
                  {activeStepIndex + 1} / {rawSteps.length}
                </motion.span>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            layout
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={iosSpring}
            onClick={handleBottomMainClick}
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-on-primary)',
              boxShadow: '0 6px 18px var(--accent-ring)',
            }}
            className="flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-none px-5 text-xs font-black whitespace-nowrap"
          >
            <span>{isAtFinalStep ? '✓' : '▶'}</span>
            <motion.span
              key={bottomButtonLabel}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: iosEase }}
            >
              {bottomButtonLabel}
            </motion.span>
          </motion.button>
        </motion.div>
      </motion.div>

      {/* Pantalla completa de celebración */}
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: iosEase }}
            style={{
              backgroundColor: surfaceBg,
              color: 'var(--text-primary)',
            }}
            className="fixed inset-0 z-[300] flex h-dvh w-screen flex-col items-center justify-center px-6 text-center"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={iosSpring}
              style={{
                backgroundColor:
                  mode === 'dark'
                    ? 'rgba(24, 24, 29, 0.85)'
                    : 'rgba(255, 255, 255, 0.9)',
                borderColor: 'var(--border-subtle)',
              }}
              className="w-full max-w-md rounded-[36px] border p-8 shadow-[0_24px_64px_rgba(0,0,0,0.18)] backdrop-blur-2xl"
            >
              <motion.div
                initial={{ scale: 0.6, rotate: -14 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.1, type: 'spring', stiffness: 360, damping: 20 }}
                style={{
                  background: 'var(--accent-gradient)',
                  color: 'var(--accent-on-primary)',
                }}
                className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full text-4xl shadow-lg"
              >
                🎉
              </motion.div>

              <motion.span
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.16, duration: 0.3, ease: iosEase }}
                style={{ color: 'var(--accent-text)' }}
                className="block text-xs font-black uppercase tracking-[0.12em]"
              >
                {lang === 'en' ? 'Recipe completed' : 'Receta completada'}
              </motion.span>

              <motion.h2
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.35, ease: iosEase }}
                className="m-0 mt-2 text-3xl font-black tracking-[-0.5px] sm:text-[34px]"
              >
                {lang === 'en' ? 'Wow, what skill!' : 'Wow, ¡qué habilidad!'}
              </motion.h2>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.28, duration: 0.35, ease: iosEase }}
                style={{ color: 'var(--text-secondary)' }}
                className="m-0 mt-3 text-base font-medium leading-relaxed"
              >
                {lang === 'en'
                  ? `You finished all ${rawSteps.length} steps of "${recipe.title}". Enjoy your meal!`
                  : `Completaste los ${rawSteps.length} pasos de "${recipe.title}". ¡A disfrutar!`}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.34, duration: 0.3, ease: iosEase }}
                className="mt-7"
              >
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={onClose}
                  style={{
                    background: 'var(--accent-gradient)',
                    color: 'var(--accent-on-primary)',
                    boxShadow: '0 10px 24px var(--accent-ring)',
                  }}
                  className="h-12 w-full cursor-pointer rounded-full border-none text-sm font-black"
                >
                  {lang === 'en' ? 'Back to recipe' : 'Volver a la receta'}
                </motion.button>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}