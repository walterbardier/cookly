import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import RecipeModal from './RecipeModal';
import UserProfile from './UserProfile';
import CommentsModal from './CommentsModal';

import { CATEGORIES } from '../data/mockData';
import type { Recipe } from '../data/mockData';

import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../utils/translations';

import { useLikes } from '../context/LikesContext';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const iosEase = [0.22, 1, 0.36, 1] as const;

export default function FriendsTab() {
  const { language } = useLanguage();
  const { mode } = useTheme();
  const t = translations[language].friends;

  const { user } = useAuth();
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [openCommentsRecipe, setOpenCommentsRecipe] = useState<Recipe | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [copiedRecipeId, setCopiedRecipeId] = useState<string | null>(null);

  // Modal y buscador para agregar/seguir usuarios desde el botón redondo superior derecho
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [friendSearchQuery, setFriendSearchQuery] = useState('');

  const [users, setUsers] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [commentsCounts, setCommentsCounts] = useState<Record<string, number>>({});

  // Referencias y estados para el carrusel horizontal y sus flechas de navegación
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const { initializeLikes, getLikes, isLiked, toggleLike } = useLikes();

  useEffect(() => {
    loadFriends();
  }, [user]);

  useEffect(() => {
    const handleWindowScroll = () => {
      setIsScrolled(window.scrollY > 16);
    };

    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleWindowScroll);
    };
  }, []);

  const updateScrollButtons = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  };

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons, { passive: true });
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [users.length]);

  const scrollSuggestionsBy = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(180, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  async function loadCommentsCounts(recipeIds: string[]) {
    if (recipeIds.length === 0) {
      setCommentsCounts({});
      return;
    }

    const { data: commentsRows, error } = await supabase
      .from('comments')
      .select('recipe_id')
      .in('recipe_id', recipeIds);

    if (error) {
      console.log(error);
      return;
    }

    const countsMap: Record<string, number> = {};
    for (const row of commentsRows ?? []) {
      if (!row.recipe_id) continue;
      countsMap[row.recipe_id] = (countsMap[row.recipe_id] || 0) + 1;
    }

    setCommentsCounts(countsMap);
  }

  async function loadFriends() {
    if (!user) return;

    // 1. Cargar usuarios (excluyendo al usuario actual)
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', user.id);

    if (profilesError) {
      console.log(profilesError);
      return;
    }

    // 2. Cargar recetas públicas de otros usuarios
    const { data: recipeData, error: recipeError } = await supabase
      .from('recipes')
      .select(`
        *,
        author:profiles!recipes_author_id_fkey(
          id,
          username,
          name,
          avatar
        )
      `)
      .neq('author_id', user.id)
      .neq('is_public', false)
      .order('created_at', { ascending: false });

    if (recipeError) {
      console.log(recipeError);
      return;
    }

    const safeRecipes = recipeData ?? [];
    setRecipes(safeRecipes);
    await loadCommentsCounts(safeRecipes.map((r) => r.id));

    initializeLikes(
      safeRecipes.map((recipe) => ({
        id: recipe.id,
        likes: recipe.likes,
      }))
    );

    // 3. Mapear perfiles calculando cuántas recetas públicas pertenecen a cada author_id
    const profilesWithCounts = (profiles ?? []).map((profile) => ({
      ...profile,
      recipesCount:
        safeRecipes.filter((recipe) => recipe.author_id === profile.id).length ?? 0,
    }));

    setUsers(profilesWithCounts);

    // 4. Cargar a qué usuarios sigue el usuario actual
    const { data: follows } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', user.id);

    setFollowing(follows?.map((f) => f.following_id) ?? []);
    requestAnimationFrame(updateScrollButtons);
  }

  async function toggleFollow(id: string) {
    if (!user || !id) return;

    const exists = following.includes(id);

    if (exists) {
      await supabase
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', id);

      setFollowing((prev) => prev.filter((x) => x !== id));
    } else {
      await supabase.from('follows').insert({
        follower_id: user.id,
        following_id: id,
      });

      setFollowing((prev) => [...prev, id]);
    }
  }

  async function handleShareRecipe(recipe: any) {
    const shareUrl = `${window.location.origin}/?recipe=${recipe.id}`;
    const shareTitle = recipe.title;
    const shareText = recipe.description
      ? `${recipe.title} — ${recipe.description}`
      : recipe.title;

    const isMobileDevice =
      /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
      window.matchMedia('(pointer: coarse)').matches;

    if (isMobileDevice && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedRecipeId(recipe.id);
      setTimeout(() => {
        setCopiedRecipeId((prev) => (prev === recipe.id ? null : prev));
      }, 1600);
    } catch (err) {
      console.error('Error al copiar al portapapeles:', err);
    }
  }

  const suggestions = users;

  const filteredAddUsers = users.filter((u) => {
    const query = friendSearchQuery.trim().toLowerCase().replace(/^@/, '');
    if (!query) return true;
    const nameMatch = (u.name || '').toLowerCase().includes(query);
    const usernameMatch = (u.username || '').toLowerCase().includes(query);
    return nameMatch || usernameMatch;
  });

  const followingRecipes = recipes.filter(
    (recipe) => following.includes(recipe.author?.id) && recipe.is_public !== false
  );

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-primary)',
      }}
      className="min-h-screen select-none pb-[112px] transition-colors duration-300 lg:pb-16"
    >
      {/* Header fijo iOS 26 con degradé suave y glassmorphism */}
      <header
        style={{
          backgroundColor:
            mode === 'dark'
              ? 'rgba(14, 14, 17, 0.85)'
              : 'rgba(242, 242, 247, 0.85)',
          WebkitMaskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 64%, rgba(0,0,0,0) 100%)',
          maskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 64%, rgba(0,0,0,0) 100%)',
        }}
        className="sticky top-0 z-30 select-none pb-7 pt-[calc(env(safe-area-inset-top,14px)+18px)] backdrop-blur-2xl backdrop-saturate-[180%] transition-colors duration-300 lg:pb-5 lg:pt-6"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 lg:px-8">
          <motion.h1
            animate={{
              color: isScrolled ? 'var(--accent-text)' : 'var(--text-primary)',
            }}
            transition={{ duration: 0.25, ease: iosEase }}
            className="m-0 select-none text-[30px] font-black leading-[1.12] tracking-[-0.6px] lg:text-[36px]"
          >
            {t.title}
          </motion.h1>

          {/* Botón circular superior derecho para agregar/buscar usuario */}
          <motion.button
            type="button"
            aria-label="Add user"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
            onClick={() => setShowAddFriendModal(true)}
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            }}
            className="flex h-10 w-10 cursor-pointer select-none items-center justify-center rounded-full border shadow-[0_2px_10px_rgba(0,0,0,0.05)] backdrop-blur-md transition-shadow duration-200 hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </motion.button>
        </div>
      </header>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: iosEase }}
        className="mx-auto max-w-7xl select-none pt-1"
      >
        {/* Personas que quizá conozcas + flechas izquierda y derecha en la misma fila */}
        {suggestions.length > 0 && (
          <section className="mb-6 lg:mb-9 lg:px-8">
            <div className="mb-2 flex items-center justify-between gap-2 px-5 lg:px-0">
              <h2 className="m-0 text-[19px] font-extrabold tracking-[-0.35px] lg:text-[22px]">
                {t.suggestions}
              </h2>

              <div className="flex shrink-0 items-center gap-1.5">
                <motion.button
                  type="button"
                  aria-label="Previous profiles"
                  disabled={!canScrollLeft}
                  whileTap={canScrollLeft ? { scale: 0.9 } : undefined}
                  onClick={() => scrollSuggestionsBy('left')}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-200 ${
                    canScrollLeft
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
                  aria-label="Next profiles"
                  disabled={!canScrollRight}
                  whileTap={canScrollRight ? { scale: 0.9 } : undefined}
                  onClick={() => scrollSuggestionsBy('right')}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-200 ${
                    canScrollRight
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
              ref={scrollRef}
              onScroll={updateScrollButtons}
              className="flex snap-x snap-mandatory scroll-pl-5 gap-3 overflow-x-auto pt-1 pb-5 [scrollbar-width:none] lg:gap-4 lg:px-0"
            >
              {/* Espaciador izquierdo de 20px para alinear con el resto de la pantalla en móvil */}
              <div aria-hidden="true" className="w-5 shrink-0 lg:hidden" />

              {suggestions.map((u, index) => {
                const isFollowingUser = following.includes(u.id);

                return (
                  <motion.div
                    key={u.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.28,
                      ease: iosEase,
                      delay: Math.min(index * 0.04, 0.2),
                    }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedUserId(u.id)}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex w-[166px] shrink-0 snap-start cursor-pointer select-none flex-col items-center rounded-[26px] border p-4 text-center shadow-[0_6px_20px_rgba(0,0,0,0.045)] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)] lg:w-[190px]"
                  >
                    {u.avatar ? (
                      <img
                        src={u.avatar}
                        alt={u.name}
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                        style={{ borderColor: 'var(--bg-pill)' }}
                        className="pointer-events-none mb-2.5 h-14 w-14 select-none rounded-full border-2 object-cover"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: 'var(--bg-pill)' }}
                        className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-full"
                      >
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="var(--text-muted)"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                      </div>
                    )}

                    <p className="m-0 mb-0.5 line-clamp-1 text-[13.5px] font-extrabold">
                      {u.name}
                    </p>

                    <p
                      style={{ color: 'var(--text-muted)' }}
                      className="m-0 mb-1 line-clamp-1 text-[11px] font-bold"
                    >
                      @{u.username}
                    </p>

                    <p
                      style={{ color: 'var(--text-muted)' }}
                      className="m-0 mb-3.5 text-[11px] font-semibold opacity-80"
                    >
                      {u.recipesCount} {t.recipes}
                    </p>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFollow(u.id);
                      }}
                      style={
                        isFollowingUser
                          ? {
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--text-secondary)',
                            }
                          : {
                              background: 'var(--accent-gradient)',
                              color: 'var(--accent-on-primary)',
                              boxShadow: '0 4px 14px var(--accent-ring)',
                            }
                      }
                      className="w-full cursor-pointer select-none rounded-full border-none py-2 text-xs font-extrabold transition-all duration-200 ease-out active:scale-95 hover:brightness-105"
                    >
                      {isFollowingUser ? t.following : t.follow}
                    </button>
                  </motion.div>
                );
              })}

              {/* Espaciador derecho de 20px para simetría al final del carrusel en móvil */}
              <div aria-hidden="true" className="w-5 shrink-0 lg:hidden" />
            </div>
          </section>
        )}

        {/* Actividad de seguidos */}
        <section className="lg:px-8">
          <div className="mb-3 px-5 lg:px-0">
            <h2 className="m-0 text-[19px] font-extrabold tracking-[-0.35px] lg:text-[22px]">
              {t.recentActivity}
            </h2>
          </div>

          {followingRecipes.length === 0 ? (
            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="mx-5 flex h-[210px] flex-col items-center justify-center rounded-[26px] border px-8 text-center shadow-[0_4px_16px_rgba(0,0,0,0.03)] lg:mx-0"
            >
              <span className="mb-2 text-3xl">✨</span>
              <p
                style={{ color: 'var(--text-muted)' }}
                className="m-0 text-sm font-bold leading-[1.45]"
              >
                {t.emptyActivity}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4 px-5 lg:grid lg:grid-cols-2 lg:gap-5 lg:px-0">
              {followingRecipes.map((recipe, index) => {
                const category = CATEGORIES.find((c) => c.id === recipe.category);
                const isFollowingAuthor = following.includes(recipe.author?.id);
                const commentsCount = commentsCounts[recipe.id] || 0;

                return (
                  <motion.article
                    key={recipe.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      ease: iosEase,
                      delay: Math.min(index * 0.05, 0.2),
                    }}
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="select-none overflow-hidden rounded-[28px] border shadow-[0_6px_22px_rgba(0,0,0,0.05)] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)]"
                  >
                    {/* Post header */}
                    <div
                      onClick={() =>
                        recipe.author?.id && setSelectedUserId(recipe.author.id)
                      }
                      className="flex cursor-pointer items-center justify-between gap-2 px-4 pb-2.5 pt-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {recipe.author?.avatar ? (
                          <img
                            src={recipe.author.avatar}
                            alt={recipe.author?.name}
                            draggable={false}
                            onContextMenu={(e) => e.preventDefault()}
                            style={{ borderColor: 'var(--bg-pill)' }}
                            className="pointer-events-none h-[38px] w-[38px] shrink-0 select-none rounded-full border-2 object-cover"
                          />
                        ) : (
                          <div
                            style={{ backgroundColor: 'var(--bg-pill)' }}
                            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full"
                          >
                            <svg
                              width="20"
                              height="20"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="var(--text-muted)"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                              <circle cx="12" cy="7" r="4" />
                            </svg>
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="m-0 truncate text-sm font-extrabold">
                            {recipe.author?.name}
                          </p>
                          <p
                            style={{ color: 'var(--text-muted)' }}
                            className="m-0 truncate text-[11px] font-bold"
                          >
                            @{recipe.author?.username}
                          </p>
                        </div>
                      </div>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFollow(recipe.author?.id);
                        }}
                        style={
                          isFollowingAuthor
                            ? {
                                backgroundColor: 'var(--bg-pill)',
                                color: 'var(--text-secondary)',
                              }
                            : {
                                background: 'var(--accent-gradient)',
                                color: 'var(--accent-on-primary)',
                                boxShadow: '0 4px 12px var(--accent-ring)',
                              }
                        }
                        className="shrink-0 cursor-pointer select-none rounded-full border-none px-3.5 py-1.5 text-xs font-extrabold transition-all duration-200"
                      >
                        {isFollowingAuthor ? t.following : t.follow}
                      </motion.button>
                    </div>

                    {/* Recipe image */}
                    <button
                      type="button"
                      onClick={() => setOpenRecipe(recipe)}
                      style={{ backgroundColor: 'var(--bg-pill)' }}
                      className="block w-full cursor-pointer select-none border-none p-0"
                    >
                      <div className="relative h-[206px] overflow-hidden lg:h-[230px]">
                        <img
                          src={recipe.image}
                          alt={recipe.title}
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-500 ease-out hover:scale-[1.02]"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                        {category && (
                          <div
                            style={{
                              backgroundColor: category.bgColor,
                              color: category.color,
                            }}
                            className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-md"
                          >
                            <span>{category.emoji}</span>
                            <span>{category.name[language]}</span>
                          </div>
                        )}
                      </div>
                    </button>

                    {/* Post footer */}
                    <div className="px-4 pb-4 pt-3">
                      <p className="m-0 mb-1 text-[15px] font-extrabold">
                        {recipe.title}
                      </p>
                      {recipe.description && (
                        <p
                          style={{ color: 'var(--text-secondary)' }}
                          className="m-0 mb-3 text-[13px] leading-[1.45]"
                        >
                          {recipe.description.length > 68
                            ? `${recipe.description.slice(0, 68)}…`
                            : recipe.description}
                        </p>
                      )}

                      <div className="flex items-center gap-4">
                        <LikeButton
                          liked={isLiked(recipe.id)}
                          count={getLikes(recipe.id)}
                          onClick={() => toggleLike(recipe.id)}
                        />

                        <button
                          type="button"
                          onClick={() => setOpenCommentsRecipe(recipe)}
                          style={{ color: 'var(--text-muted)' }}
                          className="flex cursor-pointer select-none items-center gap-1.5 rounded-full border-none bg-transparent px-2 py-1 transition-colors duration-200 hover:opacity-80"
                        >
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                          >
                            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                          </svg>
                          <span className="text-[13px] font-bold">
                            {commentsCount > 0 ? commentsCount : t.comment}
                          </span>
                        </button>

                        <motion.button
                          type="button"
                          aria-label={t.share}
                          whileTap={{ scale: 0.88 }}
                          onClick={() => handleShareRecipe(recipe)}
                          style={{ color: 'var(--text-muted)' }}
                          className="flex cursor-pointer select-none items-center justify-center rounded-full border-none bg-transparent p-1.5 transition-colors duration-200 hover:opacity-80"
                        >
                          {copiedRecipeId === recipe.id ? (
                            <svg
                              width="17"
                              height="17"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="var(--accent-text)"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <svg
                              width="17"
                              height="17"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                            >
                              <circle cx="18" cy="5" r="3" />
                              <circle cx="6" cy="12" r="3" />
                              <circle cx="18" cy="19" r="3" />
                              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                            </svg>
                          )}
                        </motion.button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>
      </motion.div>

      {/* Modal para buscar y agregar usuarios */}
      <AnimatePresence>
        {showAddFriendModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: iosEase }}
            onClick={() => {
              setShowAddFriendModal(false);
              setFriendSearchQuery('');
            }}
            className="fixed inset-0 z-[100] flex select-none items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ y: '100%', scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: '100%', scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-primary)',
              }}
              className="flex h-[76vh] max-h-[82vh] w-full max-w-[440px] select-none flex-col overflow-hidden rounded-t-[34px] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.22)] sm:h-[620px] sm:rounded-[34px]"
            >
              <div className="mx-auto mb-2.5 h-1 w-9 shrink-0 rounded-full bg-black/15 sm:hidden" />

              <div className="mb-4 flex shrink-0 items-center justify-between">
                <h2 className="m-0 text-[19px] font-black tracking-[-0.35px]">
                  {t.suggestions}
                </h2>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setShowAddFriendModal(false);
                    setFriendSearchQuery('');
                  }}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="flex h-8 w-8 cursor-pointer select-none items-center justify-center rounded-full border text-xs font-extrabold shadow-2xs transition-colors duration-200"
                >
                  ✕
                </motion.button>
              </div>

              <div className="relative z-20 shrink-0 pb-2">
                <input
                  type="text"
                  value={friendSearchQuery}
                  onChange={(e) => setFriendSearchQuery(e.target.value)}
                  placeholder="@usuario"
                  autoFocus
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="w-full select-text rounded-[18px] border px-4 py-3 text-sm font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pb-2 pt-3">
                {filteredAddUsers.length === 0 ? (
                  <div
                    style={{ color: 'var(--text-muted)' }}
                    className="flex flex-1 items-center justify-center text-center text-sm font-bold"
                  >
                    @{friendSearchQuery.trim().replace(/^@/, '')}
                  </div>
                ) : (
                  filteredAddUsers.map((u) => {
                    const isFollowingUser = following.includes(u.id);

                    return (
                      <div
                        key={u.id}
                        onClick={() => {
                          setShowAddFriendModal(false);
                          setFriendSearchQuery('');
                          setSelectedUserId(u.id);
                        }}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="flex cursor-pointer select-none items-center justify-between rounded-[22px] border p-3 shadow-[0_2px_10px_rgba(0,0,0,0.025)] transition-colors duration-200"
                      >
                        <div className="flex items-center gap-3">
                          {u.avatar ? (
                            <img
                              src={u.avatar}
                              alt={u.name}
                              draggable={false}
                              onContextMenu={(e) => e.preventDefault()}
                              className="pointer-events-none h-11 w-11 select-none rounded-full object-cover"
                            />
                          ) : (
                            <div
                              style={{ backgroundColor: 'var(--bg-pill)' }}
                              className="flex h-11 w-11 items-center justify-center rounded-full"
                            >
                              <svg
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="var(--text-muted)"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                                <circle cx="12" cy="7" r="4" />
                              </svg>
                            </div>
                          )}

                          <div>
                            <p className="m-0 text-sm font-extrabold">
                              {u.name}
                            </p>
                            <p
                              style={{ color: 'var(--text-muted)' }}
                              className="m-0 text-xs font-semibold"
                            >
                              @{u.username}
                            </p>
                          </div>
                        </div>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFollow(u.id);
                          }}
                          style={
                            isFollowingUser
                              ? {
                                  backgroundColor: 'var(--bg-pill)',
                                  color: 'var(--text-secondary)',
                                }
                              : {
                                  background: 'var(--accent-gradient)',
                                  color: 'var(--accent-on-primary)',
                                  boxShadow: '0 4px 12px var(--accent-ring)',
                                }
                          }
                          className="cursor-pointer select-none rounded-full border-none px-4 py-2 text-xs font-extrabold transition-all duration-200"
                        >
                          {isFollowingUser ? t.following : t.follow}
                        </motion.button>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}

        {openRecipe && (
          <RecipeModal recipe={openRecipe} onClose={() => setOpenRecipe(null)} />
        )}

        {selectedUserId && (
          <UserProfile
            userId={selectedUserId}
            onClose={() => {
              setSelectedUserId(null);
              loadFriends();
            }}
          />
        )}

        {openCommentsRecipe && (
          <CommentsModal
            recipe={openCommentsRecipe}
            onClose={() => {
              setOpenCommentsRecipe(null);
              loadCommentsCounts(recipes.map((r) => r.id));
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function LikeButton({
  liked,
  count,
  onClick,
}: {
  liked: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.88 }}
      onClick={onClick}
      className="flex cursor-pointer select-none items-center gap-[5px] rounded-full border-none bg-transparent px-2 py-1"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill={liked ? '#FF2D55' : 'none'}
        stroke={liked ? '#FF2D55' : 'var(--text-muted)'}
        strokeWidth="2"
        className="transition-colors duration-200"
      >
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
      </svg>

      <span
        style={{ color: liked ? '#FF2D55' : 'var(--text-muted)' }}
        className="text-[13px] font-bold transition-colors duration-200"
      >
        {count}
      </span>
    </motion.button>
  );
}