import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import RecipeCard from './RecipeCard';
import RecipeModal from './RecipeModal';
import NotificationsModal from './NotificationsModal';
import { Recipe, CATEGORIES } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { translations } from '../utils/translations';
import { useRecipes } from '../context/RecipesContext';
import { useLikes } from '../context/LikesContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const iosEase = [0.22, 1, 0.36, 1] as const;
const INITIAL_SUGGESTED_LIMIT = 4;

const getTimeGreeting = (
  homeTranslations: Record<string, string | undefined>,
  hour: number
): string => {
  if (hour >= 5 && hour < 12) {
    return homeTranslations.goodMorning || homeTranslations.greeting || '';
  }
  if (hour >= 12 && hour < 20) {
    return homeTranslations.goodAfternoon || homeTranslations.greeting || '';
  }
  return homeTranslations.goodEvening || homeTranslations.greeting || '';
};

function RecipeCardSkeleton({ size = 'medium' }: { size?: 'large' | 'medium' }) {
  if (size === 'large') {
    return (
      <div className="w-[282px] shrink-0 select-none overflow-hidden rounded-[28px] border border-black/[0.04] bg-white shadow-[0_6px_22px_rgba(0,0,0,0.05)]">
        <div className="relative h-[182px] w-full animate-pulse bg-[#EAEAF0]">
          <div className="absolute bottom-3 left-3 h-6 w-20 rounded-full bg-white/75" />
        </div>
        <div className="p-4">
          <div className="mb-3 h-4 w-3/4 animate-pulse rounded-full bg-[#EAEAF0]" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 animate-pulse rounded-full bg-[#EAEAF0]" />
              <div className="h-3 w-20 animate-pulse rounded-full bg-[#F2F2F7]" />
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-6 w-12 animate-pulse rounded-full bg-[#F2F2F7]" />
              <div className="h-6 w-11 animate-pulse rounded-full bg-[#F2F2F7]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="select-none overflow-hidden rounded-[28px] border border-black/[0.04] bg-white shadow-[0_6px_22px_rgba(0,0,0,0.05)]">
      <div className="relative h-[204px] w-full animate-pulse bg-[#EAEAF0]">
        <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between">
          <div className="h-6 w-24 rounded-full bg-white/75" />
          <div className="h-7 w-14 rounded-full bg-white/85" />
        </div>
      </div>
      <div className="p-4">
        <div className="mb-2 h-4 w-2/3 animate-pulse rounded-full bg-[#EAEAF0]" />
        <div className="mb-3.5 space-y-1.5">
          <div className="h-3 w-full animate-pulse rounded-full bg-[#F2F2F7]" />
          <div className="h-3 w-4/5 animate-pulse rounded-full bg-[#F2F2F7]" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-[26px] w-[26px] animate-pulse rounded-full bg-[#EAEAF0]" />
            <div className="h-3 w-24 animate-pulse rounded-full bg-[#F2F2F7]" />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-6 w-14 animate-pulse rounded-full bg-[#F2F2F7]" />
            <div className="h-6 w-16 animate-pulse rounded-full bg-[#F2F2F7]" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface HomeTabProps {
  onNavigateTab?: (
    tab: 'home' | 'discover' | 'search' | 'add' | 'friends' | 'profile'
  ) => void;
}

export default function HomeTab({ onNavigateTab }: HomeTabProps) {
  const { language } = useLanguage();
  const t = translations[language].home;
  const { user } = useAuth();

  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [showAllSuggested, setShowAllSuggested] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());

  // Estados para notificaciones
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  // Referencias y estados para las flechas del carrusel Popular
  const popularScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollPopularLeft, setCanScrollPopularLeft] = useState(false);
  const [canScrollPopularRight, setCanScrollPopularRight] = useState(false);

  const { initializeLikes } = useLikes();
  const { recipes, loading } = useRecipes();

  // Sincronizar hora actual para el saludo dinámico
  useEffect(() => {
    const syncHour = () => setCurrentHour(new Date().getHours());
    syncHour();
    const interval = window.setInterval(syncHour, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setShowAllSuggested(false);
  }, [activeCategory]);

  // Filtrar exclusivamente las recetas públicas para todo el Home
  const publicRecipes = recipes.filter((recipe) => recipe.is_public !== false);

  useEffect(() => {
    if (publicRecipes.length > 0) {
      initializeLikes(publicRecipes);
    }
  }, [publicRecipes]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 14);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Cargar contador de notificaciones no leídas
  useEffect(() => {
    if (!user) return;

    async function fetchUnreadCount() {
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', user!.id)
        .eq('read', false);

      setUnreadCount(count || 0);
    }

    fetchUnreadCount();
  }, [user]);

  const popular = publicRecipes.slice(0, 4);

  const featuredRecipe =
    publicRecipes.length > 0
      ? publicRecipes[new Date().getDate() % publicRecipes.length]
      : null;

  const freshFromCommunity = publicRecipes.slice(0, 6);

  const quickRecipes = publicRecipes
    .filter(
      (r) => typeof r.duration === 'number' && r.duration > 0 && r.duration <= 25
    )
    .slice(0, 3);

  const shareableRecipes = publicRecipes
    .filter((r) => typeof r.servings === 'number' && r.servings >= 4)
    .slice(0, 4);

  const filteredSuggested = activeCategory
    ? publicRecipes.filter((r) => r.category === activeCategory)
    : publicRecipes;

  const displayedSuggested = showAllSuggested
    ? filteredSuggested
    : filteredSuggested.slice(0, INITIAL_SUGGESTED_LIMIT);

  const hasMoreSuggested = filteredSuggested.length > INITIAL_SUGGESTED_LIMIT;
  const selectedCategoryObj = activeCategory
    ? CATEGORIES.find((c) => c.id === activeCategory)
    : null;

  const updatePopularScrollButtons = () => {
    const el = popularScrollRef.current;
    if (!el) return;
    setCanScrollPopularLeft(el.scrollLeft > 4);
    setCanScrollPopularRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  };

  useEffect(() => {
    updatePopularScrollButtons();
    window.addEventListener('resize', updatePopularScrollButtons, { passive: true });
    return () => window.removeEventListener('resize', updatePopularScrollButtons);
  }, [popular.length, loading]);

  const scrollPopularBy = (direction: 'left' | 'right') => {
    const el = popularScrollRef.current;
    if (!el) return;

    const firstCard = el.querySelector<HTMLElement>('[data-popular-card]');
    const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 282;
    const gap = 14;
    const step = Math.round(cardWidth + gap);

    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  const handleNavigate = (tab: 'discover' | 'search' | 'add' | 'friends') => {
    if (onNavigateTab) {
      onNavigateTab(tab as any);
      return;
    }

    window.dispatchEvent(
      new CustomEvent('cookly:navigate-tab', { detail: { tab } })
    );
  };

  const timeGreeting = getTimeGreeting(
    t as Record<string, string | undefined>,
    currentHour
  );

  return (
    <div className="min-h-screen select-none bg-[#F2F2F7] pb-[112px]">
      {/* 1. Header Fijo iOS 26 con degradé suave y glassmorphism */}
      <header
        style={{
          WebkitMaskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.94) 64%, rgba(0,0,0,0) 100%)',
          maskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.94) 64%, rgba(0,0,0,0) 100%)',
        }}
        className="sticky top-0 z-30 mt-2 flex select-none items-center justify-between bg-[#F2F2F7]/85 px-5 pb-7 pt-[calc(env(safe-area-inset-top,14px)+20px)] backdrop-blur-2xl backdrop-saturate-[180%]"
      >
        <motion.div
          animate={{ scale: isScrolled ? 0.96 : 1 }}
          transition={{ duration: 0.25, ease: iosEase }}
          className="flex origin-left items-center"
        >
          <img
            src="/cookly-txt-beta-logo.png"
            alt="Cookly"
            className="pointer-events-none h-[38px] select-none object-contain"
            onContextMenu={(e) => e.preventDefault()}
            draggable={false}
          />
        </motion.div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            aria-label="Search"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 480, damping: 28 }}
            onClick={() => handleNavigate('search')}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-black/[0.04] bg-white/95 text-[#1C1C1E] shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </motion.button>

          <motion.button
            type="button"
            aria-label="Notifications"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 480, damping: 28 }}
            onClick={() => setShowNotifications(true)}
            className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-black/[0.04] bg-white/95 text-[#1C1C1E] shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]"
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 01-3.46 0" />
            </svg>

            <AnimatePresence>
              {unreadCount > 0 && (
                <motion.span
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                  className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#FF3B30] px-1 text-[10px] font-black text-white shadow-xs"
                >
                  {unreadCount}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </header>

      {/* 2. Hero Editorial de Bienvenida */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: iosEase }}
        className="mb-6 mt-1 px-5"
      >
        <p className="m-0 mb-1 text-[12px] font-bold uppercase tracking-[0.06em] text-[#8E8E93]">
          {timeGreeting}
        </p>
        <h1 className="m-0 text-[30px] font-black leading-[1.12] tracking-[-0.6px] text-[#1C1C1E]">
          {t.title}
        </h1>
      </motion.section>

      {/* 3. Contenido Principal */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: iosEase, delay: 0.05 }}
      >
        {/* SECCIÓN 1: Carrusel Popular (size="large") */}
        {(loading || popular.length > 0) && (
          <section className="mb-7 mt-2.5">
            <div className="mb-3.5 flex items-center justify-between gap-2 px-5">
              <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] text-[#1C1C1E]">
                {t.popular}
              </h2>

              <div className="flex shrink-0 items-center gap-1.5">
                <motion.button
                  type="button"
                  onClick={() => handleNavigate('discover')}
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex cursor-pointer select-none items-center gap-1 rounded-full border-none bg-[#FF6B35]/10 px-3 py-1.5 text-[12px] font-extrabold text-[#FF6B35] transition-colors hover:bg-[#FF6B35]/18"
                >
                  <span>{t.seeAll}</span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </motion.button>

                <motion.button
                  type="button"
                  aria-label="Previous popular recipes"
                  disabled={!canScrollPopularLeft}
                  whileTap={canScrollPopularLeft ? { scale: 0.9 } : undefined}
                  onClick={() => scrollPopularBy('left')}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.04] bg-white text-[#1C1C1E] shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-200 ${
                    canScrollPopularLeft
                      ? 'cursor-pointer opacity-100 hover:bg-[#FAFAFC] hover:shadow-[0_4px_12px_rgba(0,0,0,0.07)]'
                      : 'cursor-default opacity-35 shadow-none'
                  }`}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </motion.button>

                <motion.button
                  type="button"
                  aria-label="Next popular recipes"
                  disabled={!canScrollPopularRight}
                  whileTap={canScrollPopularRight ? { scale: 0.9 } : undefined}
                  onClick={() => scrollPopularBy('right')}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.04] bg-white text-[#1C1C1E] shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-200 ${
                    canScrollPopularRight
                      ? 'cursor-pointer opacity-100 hover:bg-[#FAFAFC] hover:shadow-[0_4px_12px_rgba(0,0,0,0.07)]'
                      : 'cursor-default opacity-35 shadow-none'
                  }`}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </motion.button>
              </div>
            </div>

            <div
              ref={popularScrollRef}
              onScroll={updatePopularScrollButtons}
              className="flex gap-3.5 overflow-x-auto px-5 pt-1 pb-5 [scrollbar-width:none]"
            >
              {loading
                ? Array.from({ length: 3 }).map((_, idx) => (
                    <RecipeCardSkeleton key={`pop-skel-${idx}`} size="large" />
                  ))
                : popular.map((recipe, index) => (
                    <motion.div
                      key={recipe.id}
                      data-popular-card
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.32,
                        ease: iosEase,
                        delay: Math.min(index * 0.05, 0.2),
                      }}
                      className="shrink-0 snap-start"
                    >
                      <RecipeCard recipe={recipe} size="large" onOpen={setOpenRecipe} />
                    </motion.div>
                  ))}
            </div>
          </section>
        )}

        {/* SECCIÓN 2: Categorías + Selección filtrable (size="medium") */}
        <section className="mb-8">
          <div className="mb-3.5 flex items-center justify-between px-5">
            <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] text-[#1C1C1E]">
              {t.categories}
            </h2>
            <span className="rounded-full bg-white/80 px-2.5 py-1 text-[12px] font-bold text-[#8E8E93] shadow-2xs">
              {loading ? '…' : `${filteredSuggested.length} ${t.recipesCount}`}
            </span>
          </div>

          <div className="mb-4 flex gap-2.5 overflow-x-auto px-5 pt-1 pb-3 [scrollbar-width:none]">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={() => setActiveCategory(null)}
              style={{
                boxShadow:
                  activeCategory === null
                    ? '0 4px 12px rgba(255,107,53,0.35)'
                    : '0 1px 4px rgba(0,0,0,0.06)',
              }}
              className={`shrink-0 cursor-pointer whitespace-nowrap rounded-[24px] border-none px-4 py-2 text-[13px] font-bold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)] ${
                activeCategory === null
                  ? 'bg-[#FF6B35] text-white'
                  : 'bg-white text-[#636366]'
              }`}
            >
              {t.allCategories}
            </motion.button>

            {CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id;

              return (
                <motion.button
                  key={cat.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  onClick={() => setActiveCategory(isSelected ? null : cat.id)}
                  style={{
                    backgroundColor: isSelected ? cat.color : 'white',
                    boxShadow: isSelected
                      ? `0 4px 12px ${cat.color}55`
                      : '0 1px 4px rgba(0,0,0,0.06)',
                  }}
                  className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[24px] border-none px-4 py-2 text-[13px] font-bold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)] ${
                    isSelected ? 'text-white' : 'text-[#1C1C1E]'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name[language]}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3.5 px-5">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <RecipeCardSkeleton key={`sug-skel-${idx}`} size="medium" />
              ))
            ) : displayedSuggested.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: iosEase }}
                className="flex flex-col items-center justify-center rounded-[28px] border border-black/[0.04] bg-white px-6 py-9 text-center shadow-[0_6px_22px_rgba(0,0,0,0.045)]"
              >
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#FF6B35]/10 text-[28px]">
                  {selectedCategoryObj?.emoji || '🍳'}
                </div>
                <h3 className="m-0 mb-1.5 text-[17px] font-extrabold tracking-[-0.25px] text-[#1C1C1E]">
                  {language === 'en'
                    ? 'Nothing here just yet'
                    : 'Todavía no hay recetas por acá'}
                </h3>
                <p className="m-0 mb-5 max-w-[280px] text-[13px] font-medium leading-[1.45] text-[#8E8E93]">
                  {language === 'en'
                    ? `No recipes in ${selectedCategoryObj?.name.en || 'this category'} yet. Be the first to share one with the community!`
                    : `Aún no publicaron recetas en ${selectedCategoryObj?.name.es || 'esta categoría'}. ¡Animate a compartir la primera!`}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setActiveCategory(null)}
                    className="cursor-pointer rounded-full border-none bg-[#F2F2F7] px-4 py-2 text-[12.5px] font-extrabold text-[#1C1C1E] transition-colors hover:bg-[#E5E5EA]"
                  >
                    {language === 'en' ? 'Show all' : 'Ver todas'}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleNavigate('add')}
                    className="cursor-pointer rounded-full border-none bg-gradient-to-r from-[#FF6B35] to-[#FF9A5C] px-4 py-2 text-[12.5px] font-extrabold text-white shadow-[0_4px_12px_rgba(255,107,53,0.35)]"
                  >
                    {language === 'en' ? 'Share a recipe' : 'Subir receta'}
                  </motion.button>
                </div>
              </motion.div>
            ) : (
              <>
                <AnimatePresence mode="popLayout">
                  {displayedSuggested.map((recipe, index) => (
                    <motion.div
                      key={recipe.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{
                        duration: 0.28,
                        ease: iosEase,
                        delay: Math.min(index * 0.035, 0.18),
                      }}
                    >
                      <RecipeCard
                        recipe={recipe}
                        size="medium"
                        onOpen={setOpenRecipe}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>

                {hasMoreSuggested && (
                  <div className="mt-1 flex justify-center">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setShowAllSuggested((prev) => !prev)}
                      className="cursor-pointer rounded-full border border-black/[0.04] bg-white px-5 py-2.5 text-[12.5px] font-extrabold text-[#1C1C1E] shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition-colors hover:bg-[#FAFAFC]"
                    >
                      {showAllSuggested
                        ? language === 'en'
                          ? 'Show fewer'
                          : 'Mostrar menos'
                        : language === 'en'
                        ? `See more (${filteredSuggested.length - INITIAL_SUGGESTED_LIMIT} more)`
                        : `Ver más (${filteredSuggested.length - INITIAL_SUGGESTED_LIMIT} más)`}
                    </motion.button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* SECCIÓN 3: Receta destacada del día (size="featured") */}
        {!loading && featuredRecipe && (
          <section className="mb-8 px-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] text-[#1C1C1E]">
                {language === 'en' ? 'Today’s inspiration' : 'Inspiración del día'}
              </h2>
            </div>
            <RecipeCard
              recipe={featuredRecipe}
              size="featured"
              badgeText={language === 'en' ? 'Daily Pick' : 'Elegida de hoy'}
              onOpen={setOpenRecipe}
            />
          </section>
        )}

        {/* SECCIÓN 4: Recién salidas del horno — Carrusel inmersivo (size="editorial") */}
        {!loading && freshFromCommunity.length > 0 && (
          <section className="mb-8">
            <div className="mb-3 flex items-center justify-between px-5">
              <div>
                <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] text-[#1C1C1E]">
                  {language === 'en'
                    ? 'Fresh from the kitchen'
                    : 'Recién salidas del horno'}
                </h2>
                <p className="m-0 mt-0.5 text-[12px] font-semibold text-[#8E8E93]">
                  {language === 'en'
                    ? 'Latest dishes shared by home cooks'
                    : 'Lo último que subió la comunidad'}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleNavigate('friends')}
                className="cursor-pointer rounded-full border-none bg-white px-3.5 py-1.5 text-[12px] font-extrabold text-[#1C1C1E] shadow-2xs"
              >
                {language === 'en' ? 'Community' : 'Comunidad'}
              </motion.button>
            </div>

            <div className="flex gap-3 overflow-x-auto px-5 pt-1 pb-4 [scrollbar-width:none]">
              {freshFromCommunity.map((recipe) => (
                <RecipeCard
                  key={`editorial-${recipe.id}`}
                  recipe={recipe}
                  size="editorial"
                  onOpen={setOpenRecipe}
                />
              ))}
            </div>
          </section>
        )}

        {/* SECCIÓN 5: Rápidas y sin vueltas — Lista horizontal compacta (size="compact") */}
        {!loading && quickRecipes.length > 0 && (
          <section className="mb-8">
            <div className="mb-3 flex items-center justify-between px-5">
              <div>
                <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] text-[#1C1C1E]">
                  {language === 'en' ? 'Quick & cozy' : 'Rápidas y sin vueltas'}
                </h2>
                <p className="m-0 mt-0.5 text-[12px] font-semibold text-[#8E8E93]">
                  {language === 'en'
                    ? 'Ready in 25 minutes or less'
                    : 'Listas en 25 minutos o menos'}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleNavigate('discover')}
                className="cursor-pointer rounded-full border-none bg-white px-3.5 py-1.5 text-[12px] font-extrabold text-[#1C1C1E] shadow-2xs"
              >
                {t.seeAll}
              </motion.button>
            </div>

            <div className="flex flex-col gap-2.5 px-5">
              {quickRecipes.map((recipe) => (
                <RecipeCard
                  key={`compact-${recipe.id}`}
                  recipe={recipe}
                  size="compact"
                  onOpen={setOpenRecipe}
                />
              ))}
            </div>
          </section>
        )}

        {/* SECCIÓN 6: Para compartir en mesa — Grid 2 columnas (size="small") */}
        {!loading && shareableRecipes.length > 0 && (
          <section className="mb-8 px-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] text-[#1C1C1E]">
                  {language === 'en'
                    ? 'Made for sharing'
                    : 'Para compartir en mesa'}
                </h2>
                <p className="m-0 mt-0.5 text-[12px] font-semibold text-[#8E8E93]">
                  {language === 'en'
                    ? '4+ servings to enjoy together'
                    : '4 o más porciones para disfrutar acompañados'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {shareableRecipes.map((recipe) => (
                <RecipeCard
                  key={`share-${recipe.id}`}
                  recipe={recipe}
                  size="small"
                  onOpen={setOpenRecipe}
                />
              ))}
            </div>
          </section>
        )}

        {/* SECCIÓN 7: Tarjeta social de comunidad */}
        <section className="px-5">
          <div className="rounded-[28px] border border-black/[0.04] bg-white p-5 shadow-[0_6px_22px_rgba(0,0,0,0.045)]">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF6B35]/12 text-[22px]">
                🤝
              </div>
              <div>
                <h3 className="m-0 text-[16px] font-extrabold tracking-[-0.25px] text-[#1C1C1E]">
                  {language === 'en'
                    ? 'Cook together with friends'
                    : 'Cocinar es mejor en comunidad'}
                </h3>
                <p className="m-0 text-[12px] font-semibold text-[#8E8E93]">
                  {language === 'en'
                    ? 'Follow home cooks, save favorites, and share your own creations.'
                    : 'Seguí a otros cocineros, guardá ideas y compartí lo que preparás.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleNavigate('friends')}
                className="flex-1 cursor-pointer rounded-full border-none bg-[#F2F2F7] py-2.5 text-[12.5px] font-extrabold text-[#1C1C1E] transition-colors hover:bg-[#E5E5EA]"
              >
                {language === 'en' ? 'Explore friends' : 'Ver amigos'}
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleNavigate('add')}
                className="flex-1 cursor-pointer rounded-full border-none bg-gradient-to-r from-[#FF6B35] to-[#FF9A5C] py-2.5 text-[12.5px] font-extrabold text-white shadow-[0_4px_12px_rgba(255,107,53,0.3)]"
              >
                {language === 'en' ? 'New recipe' : 'Nueva receta'}
              </motion.button>
            </div>
          </div>
        </section>
      </motion.div>

      {/* Modales */}
      <AnimatePresence>
        {openRecipe && (
          <RecipeModal recipe={openRecipe} onClose={() => setOpenRecipe(null)} />
        )}

        {showNotifications && (
          <NotificationsModal
            onClose={() => {
              setShowNotifications(false);
              setUnreadCount(0);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}