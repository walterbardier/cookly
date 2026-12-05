import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, useScroll } from 'framer-motion';
import type { Recipe } from '../data/mockData';
import { CATEGORIES } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

const iosEase = [0.22, 1, 0.36, 1] as const;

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
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const ingredientsSectionRef = useRef<HTMLElement>(null);
  const stepsSectionRef = useRef<HTMLElement>(null);
  const stepCardRefs = useRef<(HTMLElement | null)[]>([]);

  const { scrollYProgress } = useScroll({
    container: containerRef,
  });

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
        if (index + 1 < rawSteps.length) {
          setActiveStepIndex(index + 1);
        }
      }
      return next;
    });
  };

  const scrollToIngredients = () => {
    ingredientsSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const scrollToSteps = () => {
    stepsSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const goToStep = (index: number) => {
    const clamped = Math.max(0, Math.min(index, rawSteps.length - 1));
    setActiveStepIndex(clamped);
    stepCardRefs.current[clamped]?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: iosEase }}
      style={{
        backgroundColor:
          mode === 'dark'
            ? 'rgba(12, 12, 15, 0.97)'
            : 'rgba(242, 242, 247, 0.97)',
        color: 'var(--text-primary)',
      }}
      className="fixed inset-0 z-[200] flex flex-col select-none backdrop-blur-2xl"
    >
      {/* Top Bar con botones grandes estilo iOS 26 */}
      <header
        style={{
          backgroundColor:
            mode === 'dark'
              ? 'rgba(20, 20, 25, 0.85)'
              : 'rgba(255, 255, 255, 0.85)',
          borderColor: 'var(--border-subtle)',
        }}
        className="sticky top-0 z-30 border-b backdrop-blur-2xl backdrop-saturate-150"
      >
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2.5 px-4 py-3 sm:px-6">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onClose}
            style={{
              backgroundColor: 'var(--bg-pill)',
              color: 'var(--text-primary)',
            }}
            className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border-none px-4 text-[13px] font-extrabold transition-opacity hover:opacity-85"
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
              whileTap={{ scale: 0.95 }}
              onClick={scrollToIngredients}
              style={{
                backgroundColor: 'var(--bg-pill)',
                color: 'var(--text-primary)',
              }}
              className="flex h-11 cursor-pointer items-center justify-center rounded-full border-none px-4 text-[13px] font-extrabold transition-opacity hover:opacity-85"
            >
              <span>{lang === 'en' ? 'Ingredients' : 'Ingredientes'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={scrollToSteps}
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-on-primary)',
                boxShadow: '0 6px 16px var(--accent-ring)',
              }}
              className="flex h-11 cursor-pointer items-center justify-center rounded-full border-none px-4 text-[13px] font-black transition-opacity hover:opacity-95"
            >
              <span>{lang === 'en' ? 'Steps' : 'Pasos'}</span>
            </motion.button>
          </div>
        </div>

        {/* Barra de progreso superior */}
        <div
          style={{ backgroundColor: 'var(--bg-pill)' }}
          className="h-[3px] w-full overflow-hidden"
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
      </header>

      {/* Experiencia dividida y espaciada, animaciones discretas */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto overscroll-y-contain scroll-smooth px-4 pb-28 pt-6 sm:px-6"
      >
        <div className="mx-auto flex max-w-xl flex-col gap-16">
          {/* Pantalla 1: Bienvenida */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: iosEase }}
            className="relative flex min-h-[62dvh] flex-col justify-between overflow-hidden rounded-[36px] border border-white/15 bg-zinc-950 p-6 text-white shadow-[0_20px_50px_rgba(0,0,0,0.22)] sm:p-8"
          >
            {recipe.image && (
              <img
                src={recipe.image}
                alt={recipe.title}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/35" />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span
                style={{
                  background: 'var(--accent-gradient)',
                  color: 'var(--accent-on-primary)',
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black uppercase tracking-[0.08em]"
              >
                <span>🍳</span>
                <span>{lang === 'en' ? 'Welcome' : 'Bienvenida'}</span>
              </span>

              {categoryInfo && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3.5 py-1.5 text-xs font-extrabold backdrop-blur-md">
                  <span>{categoryInfo.emoji}</span>
                  <span>{categoryInfo.name[language]}</span>
                </span>
              )}
            </div>

            <div className="relative z-10 my-10">
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.4, ease: iosEase }}
                className="m-0 mb-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-white/75"
              >
                {lang === 'en' ? 'Let’s cook together' : 'Vamos a cocinar'}
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.45, ease: iosEase }}
                className="m-0 text-[34px] font-black leading-[1.08] tracking-[-0.7px] sm:text-[42px]"
              >
                {recipe.title}
              </motion.h1>

              {recipe.description && (
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.28, duration: 0.45, ease: iosEase }}
                  className="m-0 mt-4 text-base font-medium leading-[1.55] text-white/85 sm:text-lg"
                >
                  {recipe.description}
                </motion.p>
              )}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.34, duration: 0.4, ease: iosEase }}
              className="relative z-10 flex items-center justify-between gap-3"
            >
              <span className="text-xs font-bold text-white/75">
                {lang === 'en'
                  ? 'Scroll down to begin'
                  : 'Deslizá hacia abajo'}
              </span>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={scrollToIngredients}
                style={{
                  background: 'var(--accent-gradient)',
                  color: 'var(--accent-on-primary)',
                }}
                className="flex h-11 cursor-pointer items-center gap-2 rounded-full border-none px-5 text-xs font-black shadow-md"
              >
                <span>{lang === 'en' ? 'Start' : 'Empezar'}</span>
                <span>↓</span>
              </motion.button>
            </motion.div>
          </motion.section>

          {/* Pantalla 2: Escala + Ingredientes */}
          <motion.section
            ref={ingredientsSectionRef}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.35, ease: iosEase }}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
            className="flex min-h-[58dvh] flex-col justify-between rounded-[34px] border p-6 shadow-[0_12px_32px_rgba(0,0,0,0.05)] sm:p-8"
          >
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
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
                  <span
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                    className="rounded-full px-4 py-2 text-xs font-black"
                  >
                    🍽 {scaledServings} {lang === 'en' ? 'servings' : 'porciones'}
                  </span>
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
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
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
                    <button
                      key={idx}
                      type="button"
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
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black"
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
                    </button>
                  );
                })}
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={scrollToSteps}
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-on-primary)',
                boxShadow: '0 8px 20px var(--accent-ring)',
              }}
              className="mt-7 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border-none text-sm font-black"
            >
              <span>{lang === 'en' ? 'Go to steps' : 'Ir a los pasos'}</span>
              <span>↓</span>
            </motion.button>
          </motion.section>

          {/* Pantalla 3+: Cada paso en su propio bloque amplio y legible */}
          <section ref={stepsSectionRef} className="flex flex-col gap-10">
            {rawSteps.map((step, idx) => {
              const isCompleted = completedSteps.has(idx);
              return (
                <motion.article
                  key={idx}
                  ref={(el) => {
                    stepCardRefs.current[idx] = el;
                  }}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.36, ease: iosEase }}
                  onClick={() => setActiveStepIndex(idx)}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: isCompleted
                      ? 'var(--accent-primary)'
                      : 'var(--border-subtle)',
                  }}
                  className="flex min-h-[46dvh] flex-col justify-between rounded-[34px] border p-6 shadow-[0_12px_32px_rgba(0,0,0,0.05)] transition-colors sm:p-8"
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

                    <button
                      type="button"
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
                    </button>
                  </div>

                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ delay: 0.06, duration: 0.35, ease: iosEase }}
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
                      <button
                        type="button"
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
                      </button>
                    )}
                  </div>
                </motion.article>
              );
            })}

            {/* Cierre */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.35, ease: iosEase }}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="rounded-[34px] border p-7 text-center shadow-[0_12px_32px_rgba(0,0,0,0.05)] sm:p-8"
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
                <button
                  type="button"
                  onClick={() =>
                    containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
                  }
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--text-primary)',
                  }}
                  className="h-11 cursor-pointer rounded-full border-none px-5 text-xs font-extrabold"
                >
                  {lang === 'en' ? 'Top' : 'Arriba'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    background: 'var(--accent-gradient)',
                    color: 'var(--accent-on-primary)',
                  }}
                  className="h-11 cursor-pointer rounded-full border-none px-6 text-xs font-black shadow-md"
                >
                  {lang === 'en' ? 'Finish' : 'Terminar'}
                </button>
              </div>
            </motion.div>
          </section>
        </div>
      </div>

      {/* Dock inferior simple con botones grandes */}
      {rawSteps.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div
            style={{
              backgroundColor:
                mode === 'dark'
                  ? 'rgba(24, 24, 29, 0.88)'
                  : 'rgba(255, 255, 255, 0.9)',
              borderColor: 'var(--border-subtle)',
            }}
            className="pointer-events-auto flex items-center gap-2 rounded-full border p-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.16)] backdrop-blur-2xl"
          >
            <button
              type="button"
              disabled={activeStepIndex <= 0}
              onClick={() => goToStep(activeStepIndex - 1)}
              style={{
                backgroundColor: 'var(--bg-pill)',
                color: 'var(--text-primary)',
              }}
              className="h-10 cursor-pointer rounded-full border-none px-4 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
            >
              ←
            </button>

            <span className="px-2.5 text-xs font-black">
              {Math.min(activeStepIndex + 1, rawSteps.length)} / {rawSteps.length}
            </span>

            <button
              type="button"
              onClick={() => {
                toggleStepDone(activeStepIndex);
                if (activeStepIndex + 1 < rawSteps.length) {
                  goToStep(activeStepIndex + 1);
                }
              }}
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-on-primary)',
              }}
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full border-none px-5 text-xs font-black shadow-xs"
            >
              <span>▶</span>
              <span>
                {activeStepIndex + 1 < rawSteps.length
                  ? lang === 'en'
                    ? 'Next'
                    : 'Siguiente'
                  : lang === 'en'
                    ? 'Done'
                    : 'Listo'}
              </span>
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}