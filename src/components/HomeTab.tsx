import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Trophy, Award, Flame, ChevronRight } from 'lucide-react';
import RecipeCard from './RecipeCard';
import RecipeModal from './RecipeModal';
import NotificationsModal from './NotificationsModal';
import PatchNotesAndMissionsModal, {
  FrameId,
} from './PatchNotesAndMissionsModal';
import { PATCH_NOTES, PatchNoteArticle } from '../data/patchnotes';
import { Recipe, CATEGORIES } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { translations } from '../utils/translations';
import { useRecipes } from '../context/RecipesContext';
import { useLikes } from '../context/LikesContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const iosEase = [0.22, 1, 0.36, 1] as const;
const INITIAL_SUGGESTED_LIMIT = 4;

const topFadeMask =
  'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 56%, rgba(0,0,0,0) 100%)';

function getActiveCategoryPillStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode
) {
  if (mode === 'dark') {
    return {
      backgroundColor: `${cat.color}26`,
      borderColor: `${cat.color}66`,
      color: cat.color,
      boxShadow: `0 4px 14px ${cat.color}2B`,
    };
  }

  return {
    backgroundColor: cat.color,
    borderColor: cat.color,
    color: '#FFFFFF',
    boxShadow: `0 4px 12px ${cat.color}55`,
  };
}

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
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        className="w-[282px] shrink-0 select-none overflow-hidden rounded-[28px] border shadow-[0_6px_22px_rgba(0,0,0,0.05)] sm:w-[300px]"
      >
        <div
          style={{ backgroundColor: 'var(--bg-pill)' }}
          className="relative h-[182px] w-full animate-pulse"
        >
          <div className="absolute bottom-3 left-3 h-6 w-20 rounded-full bg-white/50" />
        </div>
        <div className="p-4">
          <div
            style={{ backgroundColor: 'var(--bg-pill)' }}
            className="mb-3 h-4 w-3/4 animate-pulse rounded-full"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="h-6 w-6 animate-pulse rounded-full"
              />
              <div
                style={{ backgroundColor: 'var(--bg-subtle)' }}
                className="h-3 w-20 animate-pulse rounded-full"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <div
                style={{ backgroundColor: 'var(--bg-subtle)' }}
                className="h-6 w-12 animate-pulse rounded-full"
              />
              <div
                style={{ backgroundColor: 'var(--bg-subtle)' }}
                className="h-6 w-11 animate-pulse rounded-full"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      className="select-none overflow-hidden rounded-[28px] border shadow-[0_6px_22px_rgba(0,0,0,0.05)]"
    >
      <div
        style={{ backgroundColor: 'var(--bg-pill)' }}
        className="relative h-[204px] w-full animate-pulse"
      >
        <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between">
          <div className="h-6 w-24 rounded-full bg-white/50" />
          <div className="h-7 w-14 rounded-full bg-white/60" />
        </div>
      </div>
      <div className="p-4">
        <div
          style={{ backgroundColor: 'var(--bg-pill)' }}
          className="mb-2 h-4 w-2/3 animate-pulse rounded-full"
        />
        <div className="mb-3.5 space-y-1.5">
          <div
            style={{ backgroundColor: 'var(--bg-subtle)' }}
            className="h-3 w-full animate-pulse rounded-full"
          />
          <div
            style={{ backgroundColor: 'var(--bg-subtle)' }}
            className="h-3 w-4/5 animate-pulse rounded-full"
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              style={{ backgroundColor: 'var(--bg-pill)' }}
              className="h-[26px] w-[26px] animate-pulse rounded-full"
            />
            <div
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              className="h-3 w-24 animate-pulse rounded-full"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <div
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              className="h-6 w-14 animate-pulse rounded-full"
            />
            <div
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              className="h-6 w-16 animate-pulse rounded-full"
            />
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
  const { mode } = useTheme();
  const t = translations[language].home;
  const { user } = useAuth();

  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [showAllSuggested, setShowAllSuggested] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());

  // Notificaciones, Novedades/Misiones y Misiones reclamadas
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showNewsAndMissions, setShowNewsAndMissions] = useState(false);
  const [selectedArticle, setSelectedArticle] =
    useState<PatchNoteArticle | null>(null);
  const [claimedMissionIds, setClaimedMissionIds] = useState<Set<string>>(
    () => new Set()
  );
  const [iosBanner, setIosBanner] = useState<string | null>(null);

  // Referencias y estados para las flechas del carrusel Popular
  const popularScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollPopularLeft, setCanScrollPopularLeft] = useState(false);
  const [canScrollPopularRight, setCanScrollPopularRight] = useState(false);

  const { initializeLikes } = useLikes();
  const { recipes, loading } = useRecipes();

  const showTopIosNotice = (msg: string) => {
    setIosBanner(msg);
    window.setTimeout(() => {
      setIosBanner((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    const syncHour = () => setCurrentHour(new Date().getHours());
    syncHour();
    const interval = window.setInterval(syncHour, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setShowAllSuggested(false);
  }, [activeCategory]);

  const publicRecipes = recipes.filter((recipe) => recipe.is_public !== false);
  const myPublicRecipesCount = user
    ? publicRecipes.filter((r) => r.author_id === user.id).length
    : 0;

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

  useEffect(() => {
    if (!user) return;
    const userId = user.id;

    async function fetchInitial() {
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .eq('read', false);

      setUnreadCount(count || 0);

      const { data: claims } = await supabase
        .from('mission_claims')
        .select('mission_id')
        .eq('user_id', userId);

      if (claims) {
        setClaimedMissionIds(new Set(claims.map((c: any) => c.mission_id)));
      }
    }

    fetchInitial();
  }, [user]);

  const handleMissionClaimed = async (missionId: string, _frameId: FrameId) => {
    setClaimedMissionIds((prev) => new Set(prev).add(missionId));
    showTopIosNotice(
      language === 'en'
        ? 'Mission claimed! Frame unlocked for your profile.'
        : '¡Misión reclamada! Ya podés equipar el marco en tu perfil.'
    );
  };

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
    <div
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-primary)',
      }}
      className="min-h-screen select-none pb-[112px] transition-colors duration-300 lg:pb-16"
    >
      {/* Banner superior estilo iOS */}
      <AnimatePresence>
        {iosBanner && (
          <motion.div
            initial={{ opacity: 0, y: -16, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -16, x: '-50%' }}
            transition={{ duration: 0.24, ease: iosEase }}
            style={{
              backgroundColor:
                mode === 'dark'
                  ? 'rgba(28, 28, 34, 0.94)'
                  : 'rgba(255, 255, 255, 0.95)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="fixed left-1/2 top-5 z-[9999] flex max-w-[92vw] items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs font-extrabold shadow-[0_14px_34px_rgba(0,0,0,0.18)] backdrop-blur-2xl"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#34C759] text-xs text-white">
              ✓
            </span>
            <span className="truncate">{iosBanner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Header Fijo iOS 26 / Desktop */}
      <header className="sticky top-0 z-30 mt-2 select-none px-5 pb-7 pt-[calc(env(safe-area-inset-top,14px)+20px)] lg:mt-0 lg:px-8 lg:pb-5 lg:pt-6">
        <div
          aria-hidden="true"
          style={{
            backgroundColor:
              mode === 'dark'
                ? 'rgba(14, 14, 17, 0.88)'
                : 'rgba(242, 242, 247, 0.88)',
            WebkitMaskImage: topFadeMask,
            maskImage: topFadeMask,
          }}
          className="pointer-events-none absolute inset-0 -z-[1] backdrop-blur-2xl backdrop-saturate-[180%] transition-colors duration-300"
        />

        <div className="relative z-10 mx-auto flex max-w-7xl items-center justify-between opacity-100">
          <motion.div
            animate={{ scale: isScrolled ? 0.96 : 1 }}
            transition={{ duration: 0.25, ease: iosEase }}
            className="flex origin-left items-center opacity-100"
          >
            <img
              src="/cookly-txt-beta-logo.png"
              alt="Cookly"
              className="pointer-events-none h-[38px] select-none object-contain opacity-100 lg:h-[42px]"
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
            />
          </motion.div>

          <div className="flex items-center gap-2.5 opacity-100">
            {/* Botón redondo de Novedades, Misiones y Eventos */}
            <motion.button
              type="button"
              aria-label="News and missions"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 480, damping: 28 }}
              onClick={() => {
                setSelectedArticle(null);
                setShowNewsAndMissions(true);
              }}
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border opacity-100 shadow-[0_2px_10px_rgba(0,0,0,0.06)] backdrop-blur-md transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.09)]"
            >
              <Sparkles size={18} strokeWidth={2.2} className="opacity-100" />

              <span
                aria-hidden="true"
                style={{
                  background: 'var(--accent-gradient)',
                  borderColor: 'var(--bg-surface)',
                  boxShadow: '0 0 8px var(--accent-ring)',
                }}
                className="pointer-events-none absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 opacity-100"
              />
            </motion.button>

            <motion.button
              type="button"
              aria-label="Notifications"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 480, damping: 28 }}
              onClick={() => setShowNotifications(true)}
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border opacity-100 shadow-[0_2px_10px_rgba(0,0,0,0.06)] backdrop-blur-md transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.09)]"
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                className="opacity-100"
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
                    style={{ borderColor: 'var(--bg-surface)' }}
                    className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 bg-[#FF3B30] px-1 text-[10px] font-black text-white opacity-100 shadow-xs"
                  >
                    {unreadCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </header>

      {/* 2. Hero Editorial de Bienvenida */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: iosEase }}
        className="mx-auto mb-6 mt-1 max-w-7xl px-5 lg:mb-8 lg:mt-2 lg:px-8"
      >
        <p
          style={{ color: 'var(--text-muted)' }}
          className="m-0 mb-1 text-[12px] font-bold uppercase tracking-[0.06em] lg:text-[13px]"
        >
          {timeGreeting}
        </p>
        <h1 className="m-0 text-[30px] font-black leading-[1.12] tracking-[-0.6px] lg:text-[40px] lg:tracking-[-0.8px]">
          {t.title}
        </h1>
      </motion.section>

      {/* 3. Contenido Principal */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: iosEase, delay: 0.05 }}
        className="mx-auto max-w-7xl"
      >
        {/* SECCIÓN 1: Carrusel Popular (size="large") */}
        {(loading || popular.length > 0) && (
          <section className="mb-7 mt-2.5 lg:mb-10 lg:px-8">
            <div className="mb-3.5 flex items-center justify-between gap-2 px-5 lg:px-0">
              <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] lg:text-[23px]">
                {t.popular}
              </h2>

              <div className="flex shrink-0 items-center gap-1.5">
                <motion.button
                  type="button"
                  onClick={() => handleNavigate('discover')}
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.95 }}
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                  }}
                  className="flex cursor-pointer select-none items-center gap-1 rounded-full border-none px-3 py-1.5 text-[12px] font-extrabold transition-opacity hover:opacity-90"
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
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-200 ${
                    canScrollPopularLeft
                      ? 'cursor-pointer opacity-100 hover:shadow-[0_4px_12px_rgba(0,0,0,0.07)]'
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
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-200 ${
                    canScrollPopularRight
                      ? 'cursor-pointer opacity-100 hover:shadow-[0_4px_12px_rgba(0,0,0,0.07)]'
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
              className="flex gap-3.5 overflow-x-auto px-5 pt-1 pb-5 [scrollbar-width:none] lg:gap-4 lg:px-0"
            >
              {loading
                ? Array.from({ length: 4 }).map((_, idx) => (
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

        {/* SECCIÓN 2 & 3.5 en Desktop: Inspiración del día + Tarjeta Marcos/Misiones lado a lado */}
        <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:px-8">
          {!loading && featuredRecipe && (
            <section className="mb-8 px-5 lg:col-span-7 lg:mb-10 lg:px-0">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] lg:text-[23px]">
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

          {/* SECCIÓN 3.5: Marcos, Insignias y Misiones estilo iOS 26 */}
          <section className="mb-11 px-5 lg:col-span-5 lg:mb-10 lg:mt-10 lg:px-0">
            <motion.div
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.988 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={() => {
                setSelectedArticle(null);
                setShowNewsAndMissions(true);
              }}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.045)',
              }}
              className="relative cursor-pointer overflow-hidden rounded-[30px] border p-4.5 backdrop-blur-2xl lg:p-6"
            >
              <div
                aria-hidden="true"
                style={{
                  background: 'var(--accent-gradient)',
                  opacity: mode === 'dark' ? 0.08 : 0.06,
                }}
                className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full blur-2xl"
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{
                      background: 'var(--accent-gradient)',
                      color: 'var(--accent-on-primary)',
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-2xl shadow-2xs"
                  >
                    <Trophy size={16} strokeWidth={2.4} />
                  </span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        style={{ color: 'var(--accent-text)' }}
                        className="text-[10px] font-black uppercase tracking-wider"
                      >
                        {language === 'en' ? "What's New" : 'Novedad'}
                      </span>
                      <span
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                        className="rounded-full px-2 py-0.5 text-[10px] font-black"
                      >
                        {claimedMissionIds.size}{' '}
                        {language === 'en' ? 'claimed' : 'reclamados'}
                      </span>
                    </div>
                    <h3 className="m-0 text-[17px] font-black tracking-[-0.3px] lg:text-[19px]">
                      {language === 'en'
                        ? 'Frames, Badges & Missions'
                        : 'Marcos, Insignias y Misiones'}
                    </h3>
                  </div>
                </div>

                <span
                  style={{
                    backgroundColor: 'var(--bg-pill)',
                    color: 'var(--text-primary)',
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                >
                  <ChevronRight size={16} strokeWidth={2.5} />
                </span>
              </div>

              <p
                style={{ color: 'var(--text-secondary)' }}
                className="relative z-10 m-0 mt-2.5 text-xs font-semibold leading-relaxed lg:text-[13px]"
              >
                {language === 'en'
                  ? 'Complete missions, earn weekly points, and unlock glowing avatar frames & profile badges.'
                  : 'Completá misiones, sumá puntos semanales y desbloqueá marcos luminosos e insignias para tu perfil.'}
              </p>

              <div className="relative z-10 mt-3.5 grid grid-cols-3 gap-2">
                <div
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-[18px] border px-2.5 py-2 text-[11px] font-extrabold"
                >
                  <Sparkles size={13} style={{ color: 'var(--accent-text)' }} />
                  <span className="truncate">
                    {language === 'en' ? 'Frames' : 'Marcos'}
                  </span>
                </div>

                <div
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-[18px] border px-2.5 py-2 text-[11px] font-extrabold"
                >
                  <Award size={13} style={{ color: 'var(--accent-text)' }} />
                  <span className="truncate">
                    {language === 'en' ? 'Badges' : 'Insignias'}
                  </span>
                </div>

                <div
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-[18px] border px-2.5 py-2 text-[11px] font-extrabold"
                >
                  <Flame size={13} style={{ color: 'var(--accent-text)' }} />
                  <span className="truncate">
                    {language === 'en' ? 'Missions' : 'Misiones'}
                  </span>
                </div>
              </div>
            </motion.div>
          </section>
        </div>

        {/* SECCIÓN 3: Recién salidas del horno — Carrusel en móvil / Grilla en escritorio */}
        {!loading && freshFromCommunity.length > 0 && (
          <section className="mb-8 lg:mb-10 lg:px-8">
            <div className="mb-3 flex items-center justify-between px-5 lg:px-0">
              <div>
                <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] lg:text-[23px]">
                  {language === 'en'
                    ? 'Fresh from the kitchen'
                    : 'Recién salidas del horno'}
                </h2>
                <p
                  style={{ color: 'var(--text-muted)' }}
                  className="m-0 mt-0.5 text-[12px] font-semibold lg:text-[13px]"
                >
                  {language === 'en'
                    ? 'Latest dishes shared by home cooks'
                    : 'Lo último que subió la comunidad'}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleNavigate('friends')}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
                className="cursor-pointer rounded-full border-none px-3.5 py-1.5 text-[12px] font-extrabold shadow-2xs"
              >
                {language === 'en' ? 'Community' : 'Comunidad'}
              </motion.button>
            </div>

            <div className="flex gap-3 overflow-x-auto px-5 pt-1 pb-4 [scrollbar-width:none] lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0">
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

        {/* SECCIÓN 4: Categorías + Selección filtrable */}
        <section className="mb-8 lg:mb-10 lg:px-8">
          <div className="mb-3.5 flex items-center justify-between px-5 lg:px-0">
            <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] lg:text-[23px]">
              {t.categories}
            </h2>
            <span
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-muted)',
              }}
              className="rounded-full px-2.5 py-1 text-[12px] font-bold shadow-2xs"
            >
              {loading ? '…' : `${filteredSuggested.length} ${t.recipesCount}`}
            </span>
          </div>

          <div className="mb-4 flex gap-2.5 overflow-x-auto px-5 pt-1 pb-3 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:px-0">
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
                    ? '0 4px 12px var(--accent-ring)'
                    : '0 1px 4px rgba(0,0,0,0.06)',
              }}
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-[24px] border-none px-4 py-2 text-[13px] font-bold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)]"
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
                  className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[24px] border px-4 py-2 text-[13px] font-bold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)]"
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name[language]}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="px-5 lg:px-0">
            {loading ? (
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:gap-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <RecipeCardSkeleton key={`sug-skel-${idx}`} size="medium" />
                ))}
              </div>
            ) : displayedSuggested.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: iosEase }}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="flex flex-col items-center justify-center rounded-[28px] border px-6 py-9 text-center shadow-[0_6px_22px_rgba(0,0,0,0.045)]"
              >
                <div
                  style={{ backgroundColor: 'var(--accent-soft)' }}
                  className="mb-3 flex h-14 w-14 items-center justify-center rounded-full text-[28px]"
                >
                  {selectedCategoryObj?.emoji || '🍳'}
                </div>
                <h3 className="m-0 mb-1.5 text-[17px] font-extrabold tracking-[-0.25px]">
                  {language === 'en'
                    ? 'Nothing here just yet'
                    : 'Todavía no hay recetas por acá'}
                </h3>
                <p
                  style={{ color: 'var(--text-muted)' }}
                  className="m-0 mb-5 max-w-[280px] text-[13px] font-medium leading-[1.45]"
                >
                  {language === 'en'
                    ? `No recipes in ${selectedCategoryObj?.name.en || 'this category'} yet. Be the first to share one with the community!`
                    : `Aún no publicaron recetas en ${selectedCategoryObj?.name.es || 'esta categoría'}. ¡Animate a compartir la primera!`}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setActiveCategory(null)}
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--text-primary)',
                    }}
                    className="cursor-pointer rounded-full border-none px-4 py-2 text-[12.5px] font-extrabold transition-opacity hover:opacity-90"
                  >
                    {language === 'en' ? 'Show all' : 'Ver todas'}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleNavigate('add')}
                    style={{
                      background: 'var(--accent-gradient)',
                      color: 'var(--accent-on-primary)',
                      boxShadow: '0 4px 12px var(--accent-ring)',
                    }}
                    className="cursor-pointer rounded-full border-none px-4 py-2 text-[12.5px] font-extrabold"
                  >
                    {language === 'en' ? 'Share a recipe' : 'Subir receta'}
                  </motion.button>
                </div>
              </motion.div>
            ) : (
              <>
                <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:gap-4">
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
                </div>

                {hasMoreSuggested && (
                  <div className="mt-4 flex justify-center">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setShowAllSuggested((prev) => !prev)}
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      className="cursor-pointer rounded-full border px-5 py-2.5 text-[12.5px] font-extrabold shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition-colors"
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

        {/* SECCIÓN 5: Rápidas y sin vueltas */}
        {!loading && quickRecipes.length > 0 && (
          <section className="mb-8 lg:mb-10 lg:px-8">
            <div className="mb-3 flex items-center justify-between px-5 lg:px-0">
              <div>
                <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] lg:text-[23px]">
                  {language === 'en' ? 'Quick & cozy' : 'Rápidas y sin vueltas'}
                </h2>
                <p
                  style={{ color: 'var(--text-muted)' }}
                  className="m-0 mt-0.5 text-[12px] font-semibold lg:text-[13px]"
                >
                  {language === 'en'
                    ? 'Ready in 25 minutes or less'
                    : 'Listas en 25 minutos o menos'}
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleNavigate('discover')}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
                className="cursor-pointer rounded-full border-none px-3.5 py-1.5 text-[12px] font-extrabold shadow-2xs"
              >
                {t.seeAll}
              </motion.button>
            </div>

            <div className="flex flex-col gap-2.5 px-5 lg:grid lg:grid-cols-3 lg:gap-3.5 lg:px-0">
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

        {/* SECCIÓN 6: Para compartir en mesa */}
        {!loading && shareableRecipes.length > 0 && (
          <section className="mb-8 px-5 lg:mb-10 lg:px-8">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="m-0 text-[20px] font-extrabold tracking-[-0.35px] lg:text-[23px]">
                  {language === 'en'
                    ? 'Made for sharing'
                    : 'Para compartir en mesa'}
                </h2>
                <p
                  style={{ color: 'var(--text-muted)' }}
                  className="m-0 mt-0.5 text-[12px] font-semibold lg:text-[13px]"
                >
                  {language === 'en'
                    ? '4+ servings to enjoy together'
                    : '4 o más porciones para disfrutar acompañados'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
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
        <section className="px-5 lg:px-8">
          <div
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
            className="rounded-[28px] border p-5 shadow-[0_6px_22px_rgba(0,0,0,0.045)] lg:flex lg:items-center lg:justify-between lg:gap-6 lg:p-6"
          >
            <div className="mb-3 flex items-center gap-3 lg:mb-0">
              <div
                style={{ backgroundColor: 'var(--accent-soft)' }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[22px]"
              >
                🤝
              </div>
              <div>
                <h3 className="m-0 text-[16px] font-extrabold tracking-[-0.25px] lg:text-[18px]">
                  {language === 'en'
                    ? 'Cook together with friends'
                    : 'Cocinar es mejor en comunidad'}
                </h3>
                <p
                  style={{ color: 'var(--text-muted)' }}
                  className="m-0 text-[12px] font-semibold lg:text-[13px]"
                >
                  {language === 'en'
                    ? 'Follow home cooks, save favorites, and share your own creations.'
                    : 'Seguí a otros cocineros, guardá ideas y compartí lo que preparás.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1 lg:shrink-0 lg:pt-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleNavigate('friends')}
                style={{
                  backgroundColor: 'var(--bg-pill)',
                  color: 'var(--text-primary)',
                }}
                className="flex-1 cursor-pointer rounded-full border-none px-4 py-2.5 text-[12.5px] font-extrabold transition-opacity hover:opacity-90 lg:flex-none"
              >
                {language === 'en' ? 'Explore friends' : 'Ver amigos'}
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleNavigate('add')}
                style={{
                  background: 'var(--accent-gradient)',
                  color: 'var(--accent-on-primary)',
                  boxShadow: '0 4px 12px var(--accent-ring)',
                }}
                className="flex-1 cursor-pointer rounded-full border-none px-4 py-2.5 text-[12.5px] font-extrabold lg:flex-none"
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
            onOpenPatchNote={(patchId) => {
              setShowNotifications(false);
              const found =
                PATCH_NOTES.find((p) => p.id === patchId) ||
                PATCH_NOTES[0] ||
                null;
              setSelectedArticle(found);
              setShowNewsAndMissions(true);
            }}
          />
        )}
      </AnimatePresence>

      <PatchNotesAndMissionsModal
        open={showNewsAndMissions}
        onClose={() => setShowNewsAndMissions(false)}
        publicRecipesCount={myPublicRecipesCount}
        claimedMissionIds={claimedMissionIds}
        onMissionClaimed={handleMissionClaimed}
        initialArticle={selectedArticle}
      />
    </div>
  );
}