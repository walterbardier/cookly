import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import RecipeCard from './RecipeCard';
import RecipeModal from './RecipeModal';
import { Recipe, CATEGORIES } from '../data/mockData';
import { useRecipes } from '../context/RecipesContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { translations } from '../utils/translations';

const iosEase = [0.22, 1, 0.36, 1] as const;
const morphSpring = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 } as const;

function getActiveCategoryPillStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode
) {
  if (mode === 'dark') {
    return {
      backgroundColor: `${cat.color}28`,
      borderColor: `${cat.color}70`,
      color: cat.color,
      boxShadow: `0 0 22px ${cat.color}55, 0 4px 14px ${cat.color}38`,
    };
  }

  return {
    backgroundColor: cat.color,
    borderColor: cat.color,
    color: '#FFFFFF',
    boxShadow: `0 0 20px ${cat.color}55, 0 6px 16px ${cat.color}45`,
  };
}

export default function DiscoverTab() {
  const { language } = useLanguage();
  const { mode } = useTheme();
  const t = translations[language].discover;

  const recipesContext = useRecipes() as ReturnType<typeof useRecipes> & {
    loading?: boolean;
    isLoading?: boolean;
  };
  const { recipes } = recipesContext;
  const contextLoading = Boolean(recipesContext.loading ?? recipesContext.isLoading);

  const [initialSkeleton, setInitialSkeleton] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setInitialSkeleton(false);
    }, 550);
    return () => window.clearTimeout(timer);
  }, []);

  const showSkeleton = contextLoading || (initialSkeleton && recipes.length === 0);

  // Filtrar solo las recetas públicas para toda la pestaña Discover
  const publicRecipes = recipes.filter((recipe) => recipe.is_public !== false);

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      // Umbral estable con histéresis para evitar parpadeos al borde
      const y = window.scrollY;
      setIsCollapsed((prev) => (prev ? y > 36 : y > 76));
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleExpandSearchFromHeader = () => {
    setIsCollapsed(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      inputRef.current?.focus();
    }, 240);
  };

  const filtered = publicRecipes.filter((recipe) => {
    const search = query.toLowerCase().trim();

    const matchesQuery =
      search === '' ||
      recipe.title.toLowerCase().includes(search) ||
      (recipe.description || '').toLowerCase().includes(search) ||
      (recipe.ingredients || []).some((i) => i.toLowerCase().includes(search));

    const matchesCategory =
      activeCategory === null || recipe.category === activeCategory;

    return matchesQuery && matchesCategory;
  });

  const trending = [...publicRecipes]
    .sort((a, b) => (b.likes || 0) - (a.likes || 0))
    .slice(0, 4);

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-primary)',
      }}
      className="min-h-screen select-none pb-[112px] transition-colors duration-300 lg:pb-16"
    >
      {/* Header fijo con degradé suave y glassmorphism */}
      <header
        style={{
          backgroundColor:
            mode === 'dark'
              ? 'rgba(14, 14, 17, 0.88)'
              : 'rgba(242, 242, 247, 0.88)',
          WebkitMaskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.96) 72%, rgba(0,0,0,0) 100%)',
          maskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.96) 72%, rgba(0,0,0,0) 100%)',
        }}
        className="sticky top-0 z-30 flex select-none items-center justify-between gap-3 px-5 pb-7 pt-[calc(env(safe-area-inset-top,14px)+18px)] pr-20 backdrop-blur-2xl backdrop-saturate-[180%] transition-colors duration-300 lg:mx-auto lg:max-w-7xl lg:px-8 lg:pb-5 lg:pt-6 lg:pr-24"
      >
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{
            opacity: 1,
            y: 0,
            color: isCollapsed ? 'var(--accent-text)' : 'var(--text-primary)',
          }}
          transition={{ duration: 0.25, ease: iosEase }}
          className="m-0 text-[30px] font-black leading-[1.12] tracking-[-0.6px] lg:text-[36px]"
        >
          {t.title}
        </motion.h1>

        {/* Espaciador para mantener alineación en el header */}
        <div className="h-11 w-11 shrink-0" />
      </header>

      {/* Botón redondo de búsqueda siempre visible por encima del degradé de opacidad */}
      <div className="pointer-events-none fixed right-5 top-[calc(env(safe-area-inset-top,14px)+18px)] z-40 flex h-11 w-11 items-center justify-center lg:right-8 lg:top-6">
        {isCollapsed && (
          <motion.button
            type="button"
            layoutId="discoverSearchMorph"
            transition={morphSpring}
            aria-label="Open search"
            whileTap={{ scale: 0.9 }}
            onClick={handleExpandSearchFromHeader}
            style={{
              backgroundColor:
                mode === 'dark'
                  ? 'rgba(28, 28, 34, 0.96)'
                  : 'rgba(255, 255, 255, 0.96)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="pointer-events-auto relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border shadow-[0_8px_24px_rgba(0,0,0,0.16)] backdrop-blur-xl"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>

            {query.trim() !== '' && (
              <span
                style={{ backgroundColor: 'var(--accent-primary)' }}
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full"
              />
            )}
          </motion.button>
        )}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: iosEase }}
        className="overflow-visible lg:mx-auto lg:max-w-7xl"
      >
        {/* Barra de búsqueda expandida arriba; reserva espacio fijo para que el scroll no salte */}
        <div className="mb-3 flex h-12 items-center px-5 pt-1 lg:px-8">
          {!isCollapsed && (
            <motion.div
              layoutId="discoverSearchMorph"
              transition={morphSpring}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="flex h-12 w-full items-center gap-2.5 rounded-[20px] border px-4 shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-colors duration-200 focus-within:border-[var(--accent-primary)] lg:max-w-xl"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--text-muted)"
                strokeWidth="2.2"
                strokeLinecap="round"
                className="shrink-0"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>

              <input
                ref={inputRef}
                type="text"
                placeholder={t.searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ color: 'var(--text-primary)' }}
                className="flex-1 select-text border-none bg-transparent text-[15px] font-medium outline-none placeholder:text-[var(--text-muted)]"
              />

              <AnimatePresence>
                {query && (
                  <motion.button
                    type="button"
                    aria-label="Clear search"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.16, ease: iosEase }}
                    whileTap={{ scale: 0.88 }}
                    onClick={() => setQuery('')}
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--text-secondary)',
                    }}
                    className="flex h-6 w-6 cursor-pointer select-none items-center justify-center rounded-full border-none transition-colors"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </motion.button>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </div>

        {/* Category filters alineado simétricamente con el buscador y sin cortar el aura */}
        <div className="-my-2 mb-4 flex items-center gap-2.5 overflow-x-auto px-5 py-5 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:px-8 lg:py-5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            onClick={() => setActiveCategory(null)}
            style={{
              background:
                activeCategory === null
                  ? 'var(--accent-gradient)'
                  : 'var(--bg-surface)',
              color:
                activeCategory === null
                  ? 'var(--accent-on-primary)'
                  : 'var(--text-secondary)',
              boxShadow:
                activeCategory === null
                  ? '0 0 22px var(--accent-ring), 0 6px 16px var(--accent-ring)'
                  : '0 1px 4px rgba(0,0,0,0.06)',
            }}
            className="relative z-10 shrink-0 cursor-pointer select-none whitespace-nowrap rounded-[24px] border-none px-4 py-2 text-[13px] font-bold transition-all duration-200 ease-out hover:-translate-y-0.5"
          >
            {t.allCategories}
          </motion.button>

          {CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.id;
            const activeStyle = getActiveCategoryPillStyle(cat, mode);

            return (
              <motion.button
                key={cat.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                onClick={() => setActiveCategory(isSelected ? null : cat.id)}
                style={
                  isSelected
                    ? {
                        backgroundColor: activeStyle.backgroundColor,
                        borderColor: activeStyle.borderColor,
                        color: activeStyle.color,
                        boxShadow: activeStyle.boxShadow,
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                      }
                }
                className={`relative flex shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-[24px] border px-4 py-2 text-[13px] font-bold transition-all duration-200 ease-out hover:-translate-y-0.5 ${
                  isSelected ? 'z-20' : 'z-10'
                }`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.name[language]}</span>
              </motion.button>
            );
          })}
        </div>

        {showSkeleton ? (
          <div className="px-5 lg:px-8">
            <div className="mb-7 lg:mb-10">
              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="mb-3 h-6 w-36 animate-pulse rounded-full"
              />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="h-40 animate-pulse rounded-[22px] border p-3"
                  >
                    <div
                      style={{ backgroundColor: 'var(--bg-pill)' }}
                      className="h-24 w-full rounded-[16px]"
                    />
                    <div
                      style={{ backgroundColor: 'var(--bg-pill)' }}
                      className="mt-2.5 h-3.5 w-3/4 rounded-full"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="mb-3.5 h-6 w-44 animate-pulse rounded-full"
              />
              <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:gap-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex h-28 animate-pulse items-center gap-3.5 rounded-[28px] border p-3.5"
                  >
                    <div
                      style={{ backgroundColor: 'var(--bg-pill)' }}
                      className="h-20 w-20 shrink-0 rounded-[20px]"
                    />
                    <div className="flex flex-1 flex-col gap-2">
                      <div
                        style={{ backgroundColor: 'var(--bg-pill)' }}
                        className="h-4 w-2/3 rounded-full"
                      />
                      <div
                        style={{ backgroundColor: 'var(--bg-pill)' }}
                        className="h-3 w-full rounded-full"
                      />
                      <div
                        style={{ backgroundColor: 'var(--bg-pill)' }}
                        className="h-3 w-1/2 rounded-full"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Trending (sin búsqueda ni categoría activa) */}
            {!query && !activeCategory && trending.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: iosEase }}
                className="mb-7 lg:mb-10 lg:px-8"
              >
                <div className="mb-3 flex items-center justify-between px-5 lg:px-0">
                  <h2 className="m-0 text-[19px] font-extrabold tracking-[-0.35px] lg:text-[22px]">
                    {t.trending}
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3 px-5 lg:grid-cols-4 lg:gap-4 lg:px-0">
                  {trending.map((r, index) => (
                    <motion.div
                      key={r.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.3,
                        ease: iosEase,
                        delay: Math.min(index * 0.045, 0.18),
                      }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      className="rounded-[22px] transition-shadow duration-200 hover:shadow-[0_10px_24px_rgba(0,0,0,0.07)]"
                    >
                      <RecipeCard recipe={r} size="small" onOpen={setOpenRecipe} />
                    </motion.div>
                  ))}
                </div>
              </motion.section>
            )}

            {/* Resultados */}
            <section className="px-5 lg:px-8">
              {(query || activeCategory) && (
                <div className="mb-3 flex items-center justify-between">
                  <p
                    style={{ color: 'var(--text-muted)' }}
                    className="m-0 text-[13px] font-bold"
                  >
                    {filtered.length} {t.results}
                    {filtered.length !== 1 ? 's' : ''}
                  </p>
                </div>
              )}

              {!query && !activeCategory && (
                <h2 className="mb-3.5 mt-0 text-[19px] font-extrabold tracking-[-0.35px] lg:text-[22px]">
                  {t.exploreAll}
                </h2>
              )}

              <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:gap-4">
                <AnimatePresence mode="popLayout">
                  {filtered.map((recipe, index) => (
                    <motion.div
                      key={recipe.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{
                        duration: 0.3,
                        ease: iosEase,
                        delay: Math.min(index * 0.035, 0.18),
                      }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      className="rounded-[28px] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(0,0,0,0.07)]"
                    >
                      <RecipeCard
                        recipe={recipe}
                        size="medium"
                        onOpen={setOpenRecipe}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {filtered.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: iosEase }}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="mt-4 flex flex-col items-center justify-center rounded-[28px] border px-6 py-14 text-center shadow-[0_4px_18px_rgba(0,0,0,0.04)]"
                >
                  <div
                    style={{ backgroundColor: 'var(--bg-pill)' }}
                    className="mb-3 flex h-14 w-14 items-center justify-center rounded-full text-[28px]"
                  >
                    🍽
                  </div>
                  <p className="m-0 mb-1 text-[16px] font-extrabold">
                    {t.noResultsTitle}
                  </p>
                  <p
                    style={{ color: 'var(--text-muted)' }}
                    className="m-0 text-[13px] font-medium"
                  >
                    {t.noResultsSubtitle}
                  </p>
                </motion.div>
              )}
            </section>
          </>
        )}
      </motion.div>

      <AnimatePresence>
        {openRecipe && (
          <RecipeModal recipe={openRecipe} onClose={() => setOpenRecipe(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}