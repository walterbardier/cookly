import { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import type { Recipe } from '../data/mockData';
import { CATEGORIES } from '../data/mockData';

import { useLanguage } from '../context/LanguageContext';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { translations } from '../utils/translations';
import { useLikes } from '../context/LikesContext';
import { useSaves } from '../context/SavesContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import RecipeContextMenu, { RecipeContextMenuAnchor } from './ui/RecipeContextMenu';

const iosEase = [0.22, 1, 0.36, 1] as const;

function getCategoryBadgeStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode
) {
  if (mode === 'dark') {
    return {
      backgroundColor: `${cat.color}26`,
      borderColor: `${cat.color}55`,
      color: cat.color,
    };
  }

  return {
    backgroundColor: cat.bgColor,
    borderColor: `${cat.color}33`,
    color: cat.color,
  };
}

export type RecipeCardSize =
  | 'large'
  | 'medium'
  | 'small'
  | 'compact'
  | 'editorial'
  | 'featured';

type RecipeCardProps = {
  recipe: Recipe;
  size?: RecipeCardSize;
  badgeText?: string;
  onOpen?: (recipe: Recipe) => void;
  isSaved?: boolean;
  isReposted?: boolean;
  isOwner?: boolean;
  onAddToBasket?: (recipe: Recipe) => void;
  onCook?: (recipe: Recipe) => void;
  onShare?: (recipe: Recipe) => void;
  onRepost?: (recipe: Recipe) => void;
  onToggleSave?: (recipe: Recipe) => void;
  onDelete?: (recipe: Recipe) => void;
};

export default function RecipeCard({
  recipe,
  size = 'medium',
  badgeText,
  onOpen,
  isSaved: isSavedProp,
  isReposted: isRepostedProp,
  isOwner = false,
  onAddToBasket,
  onCook,
  onShare,
  onRepost,
  onToggleSave,
  onDelete,
}: RecipeCardProps) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { mode } = useTheme();
  const tRecipe = translations[language].recipeModal as Record<string, any>;

  const { isLiked, getLikes, toggleLike } = useLikes();
  const { isSaved: isSavedInContext, toggleSaved } = useSaves();

  const liked = isLiked(recipe.id);
  const likeCount = getLikes(recipe.id);
  const saved =
    typeof isSavedInContext === 'function'
      ? isSavedInContext(recipe.id)
      : Boolean(isSavedProp);

  const [reposted, setReposted] = useState<boolean>(Boolean(isRepostedProp));
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<RecipeContextMenuAnchor | null>(null);
  const [isPressingHold, setIsPressingHold] = useState(false);

  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const targetId = String(recipe.id);

    if (typeof isRepostedProp === 'boolean') {
      setReposted(isRepostedProp);
    }

    async function syncRepostState() {
      if (!user?.id) {
        try {
          const cached = JSON.parse(
            localStorage.getItem('cookly_reposts_guest') || '[]'
          );
          if (active && Array.isArray(cached)) {
            setReposted(
              cached.some((item: any) => String(item.recipe_id) === targetId)
            );
          }
        } catch {}
        return;
      }

      try {
        const { data } = await supabase
          .from('recipe_reposts')
          .select('id')
          .eq('user_id', user.id)
          .eq('recipe_id', recipe.id)
          .limit(1);

        if (active) {
          setReposted(Boolean(data && data.length > 0));
        }
      } catch {
        try {
          const cached = JSON.parse(
            localStorage.getItem(`cookly_reposts_${user.id}`) || '[]'
          );
          if (active && Array.isArray(cached)) {
            setReposted(
              cached.some((item: any) => String(item.recipe_id) === targetId)
            );
          }
        } catch {}
      }
    }

    void syncRepostState();

    const handleRepostCreated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (active && String(detail?.recipe_id) === targetId) {
        setReposted(true);
      }
    };

    const handleRepostRemoved = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (active && String(detail?.recipe_id) === targetId) {
        setReposted(false);
      }
    };

    window.addEventListener('cookly:repost-created', handleRepostCreated);
    window.addEventListener('cookly:repost-removed', handleRepostRemoved);

    return () => {
      active = false;
      window.removeEventListener('cookly:repost-created', handleRepostCreated);
      window.removeEventListener('cookly:repost-removed', handleRepostRemoved);
    };
  }, [recipe.id, user?.id, isRepostedProp]);

  const clearLongPress = useCallback((resetTriggered = false) => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
    setIsPressingHold(false);
    if (resetTriggered) {
      longPressTriggeredRef.current = false;
    }
  }, []);

  useEffect(() => {
    return () => clearLongPress(true);
  }, [clearLongPress]);

  const openContextMenuAt = useCallback(
    (clientX: number, clientY: number) => {
      clearLongPress(false);
      const rect = cardRef.current?.getBoundingClientRect();
      setMenuAnchor({
        x: clientX,
        y: clientY,
        width: rect?.width,
        height: rect?.height,
      });
      setMenuOpen(true);
    },
    [clearLongPress]
  );

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (menuOpen) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressTriggeredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    setIsPressingHold(true);

    const startX = e.clientX;
    const startY = e.clientY;

    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setIsPressingHold(false);
      openContextMenuAt(startX, startY);
    }, 420);
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx > 8 || dy > 8) {
      clearLongPress(true);
    }
  };

  const handleCardPointerEnd = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
    setIsPressingHold(false);
  };

  const handleCardContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    longPressTriggeredRef.current = true;
    setIsPressingHold(false);
    openContextMenuAt(e.clientX, e.clientY);
  };

  const handleCardClick = () => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    clearLongPress(true);
    onOpen?.(recipe);
  };

  const handleCloseMenu = useCallback(() => {
    clearLongPress(true);
    setMenuOpen(false);
  }, [clearLongPress]);

  const handleOpenRecipeFromMenu = useCallback(
    (selectedRecipe?: Recipe) => {
      const target = selectedRecipe || recipe;
      clearLongPress(true);
      setMenuOpen(false);
      if (onOpen) {
        onOpen(target);
      } else {
        onCook?.(target);
      }
    },
    [clearLongPress, onCook, onOpen, recipe]
  );

  const category = CATEGORIES.find((c) => c.id === recipe.category);
  const categoryBadgeStyle = category
    ? getCategoryBadgeStyle(category, mode)
    : null;

  const servingsLabel =
    tRecipe.servingsShort ||
    tRecipe.servings ||
    (language === 'en' ? 'servings' : 'porciones');
  const minutesLabel =
    tRecipe.minutesShort || (language === 'en' ? 'min' : 'min');

  const handleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    clearLongPress(true);
    await toggleLike(recipe.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      clearLongPress(true);
      onOpen?.(recipe);
    }
  };

  const menuLabels =
    language === 'en'
      ? {
          like: 'Like',
          dislike: 'Dislike',
          liked: 'Dislike',
          basket: 'Basket',
          addedBasket: 'Added',
          cook: 'Cook',
          share: 'Share',
          repost: 'Repost',
          reposted: 'Remove repost',
          save: 'Save',
          saved: 'Remove from saved',
          unsave: 'Remove from saved',
          delete: 'Delete',
        }
      : {
          like: 'Like',
          dislike: 'Dislike',
          liked: 'Dislike',
          basket: 'Canasto',
          addedBasket: 'Agregado',
          cook: 'Cocinar',
          share: 'Compartir',
          repost: 'Repostear',
          reposted: 'Quitar repost',
          save: 'Guardar',
          saved: 'Borrar de guardados',
          unsave: 'Borrar de guardados',
          delete: 'Eliminar',
        };

  const renderContextMenu = () => (
    <RecipeContextMenu
      open={menuOpen}
      onClose={handleCloseMenu}
      recipe={recipe}
      anchor={menuAnchor}
      isLiked={liked}
      isSaved={saved}
      isReposted={reposted}
      isOwner={isOwner}
      onLike={() => {
        void toggleLike(recipe.id);
      }}
      onAddToBasket={() => onAddToBasket?.(recipe)}
      onCook={handleOpenRecipeFromMenu}
      onOpenRecipe={handleOpenRecipeFromMenu}
      onShare={() => onShare?.(recipe)}
      onRepost={() => onRepost?.(recipe)}
      onToggleSave={() => {
        void toggleSaved(recipe.id);
        onToggleSave?.(recipe);
      }}
      onDelete={() => onDelete?.(recipe)}
      labels={menuLabels}
    />
  );

  // 1. FEATURED
  if (size === 'featured') {
    return (
      <>
        <motion.div
          ref={cardRef}
          whileHover={{ y: -2 }}
          animate={{ scale: isPressingHold ? 0.972 : 1 }}
          whileTap={{ scale: 0.986 }}
          transition={{ duration: 0.22, ease: iosEase }}
          onClick={handleCardClick}
          onPointerDown={handleCardPointerDown}
          onPointerMove={handleCardPointerMove}
          onPointerUp={handleCardPointerEnd}
          onPointerCancel={handleCardPointerEnd}
          onPointerLeave={handleCardPointerEnd}
          onContextMenu={handleCardContextMenu}
          role="button"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          className="flex cursor-pointer touch-manipulation select-none overflow-hidden rounded-[28px] border p-3 shadow-[0_8px_24px_rgba(0,0,0,0.055)] transition-shadow duration-200 hover:shadow-[0_14px_30px_rgba(0,0,0,0.08)] lg:p-3.5"
        >
          <div
            style={{ backgroundColor: 'var(--bg-pill)' }}
            className="relative h-[132px] w-[126px] shrink-0 overflow-hidden rounded-[20px] lg:h-[148px] lg:w-[144px]"
          >
            <img
              src={recipe.image}
              alt={recipe.title}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-none h-full w-full select-none object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
            <div className="absolute bottom-2 left-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-md">
              {recipe.duration} {minutesLabel}
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between pl-3.5 pr-1 py-0.5 lg:pl-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-1.5">
                <span
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                  }}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                >
                  <span>✨</span>
                  <span>
                    {badgeText ||
                      (language === 'en' ? 'Chef Pick' : 'Recomendada hoy')}
                  </span>
                </span>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleLike}
                  aria-label="Like"
                  style={
                    liked
                      ? undefined
                      : {
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                  className={`flex cursor-pointer items-center gap-1 rounded-full border-none px-2 py-0.5 text-[11px] font-extrabold transition-colors ${
                    liked ? 'bg-[#FF2D55]/12 text-[#FF2D55]' : ''
                  }`}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill={liked ? '#FF2D55' : 'none'}
                    stroke={liked ? '#FF2D55' : 'currentColor'}
                    strokeWidth="2.2"
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                  </svg>
                  <span>{likeCount}</span>
                </motion.button>
              </div>

              <h3 className="m-0 mb-1 line-clamp-1 text-[15px] font-extrabold leading-[1.28] tracking-[-0.25px] lg:text-[17px]">
                {recipe.title}
              </h3>

              {recipe.description && (
                <p
                  style={{ color: 'var(--text-secondary)' }}
                  className="m-0 line-clamp-2 text-[12px] leading-[1.38] lg:text-[13px]"
                >
                  {recipe.description}
                </p>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                {recipe.author?.avatar && (
                  <img
                    src={recipe.author.avatar}
                    alt={recipe.author?.name}
                    draggable={false}
                    className="h-5 w-5 shrink-0 rounded-full object-cover"
                  />
                )}
                <span
                  style={{ color: 'var(--text-muted)' }}
                  className="truncate text-[11px] font-bold"
                >
                  {recipe.author?.name}
                </span>
              </div>

              {category && (
                <span
                  style={{ color: 'var(--text-muted)' }}
                  className="shrink-0 text-[11px] font-bold"
                >
                  {category.emoji} {category.name[language]}
                </span>
              )}
            </div>
          </div>
        </motion.div>
        {renderContextMenu()}
      </>
    );
  }

  // 2. EDITORIAL
  if (size === 'editorial') {
    return (
      <>
        <motion.div
          ref={cardRef}
          whileHover={{ y: -3 }}
          animate={{ scale: isPressingHold ? 0.968 : 1 }}
          whileTap={{ scale: 0.982 }}
          transition={{ duration: 0.22, ease: iosEase }}
          onClick={handleCardClick}
          onPointerDown={handleCardPointerDown}
          onPointerMove={handleCardPointerMove}
          onPointerUp={handleCardPointerEnd}
          onPointerCancel={handleCardPointerEnd}
          onPointerLeave={handleCardPointerEnd}
          onContextMenu={handleCardContextMenu}
          role="button"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          style={{ borderColor: 'var(--border-subtle)' }}
          className="relative h-[244px] w-[196px] shrink-0 cursor-pointer touch-manipulation select-none overflow-hidden rounded-[26px] border bg-[#1C1C1E] shadow-[0_8px_22px_rgba(0,0,0,0.08)] transition-shadow duration-200 hover:shadow-[0_14px_28px_rgba(0,0,0,0.12)] lg:h-[268px] lg:w-[218px]"
        >
          <img
            src={recipe.image}
            alt={recipe.title}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-500 ease-out hover:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/15" />

          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-1.5">
            <span className="rounded-full border border-white/20 bg-black/40 px-2.5 py-1 text-[10.5px] font-extrabold text-white backdrop-blur-md">
              {recipe.duration} {minutesLabel}
            </span>

            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleLike}
              aria-label="Like"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 backdrop-blur-md"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill={liked ? '#FF2D55' : 'none'}
                stroke={liked ? '#FF2D55' : 'white'}
                strokeWidth="2.2"
              >
                <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
              </svg>
            </motion.button>
          </div>

          <div className="absolute inset-x-3.5 bottom-3.5">
            {category && (
              <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-md">
                <span>{category.emoji}</span>
                <span>{category.name[language]}</span>
              </span>
            )}
            <h3 className="m-0 mb-2 line-clamp-2 text-[14.5px] font-extrabold leading-[1.25] tracking-[-0.2px] text-white lg:text-[15.5px]">
              {recipe.title}
            </h3>
            <div className="flex items-center gap-1.5">
              {recipe.author?.avatar && (
                <img
                  src={recipe.author.avatar}
                  alt={recipe.author?.name}
                  draggable={false}
                  className="h-4 w-4 shrink-0 rounded-full object-cover ring-1 ring-white/40"
                />
              )}
              <span className="truncate text-[11px] font-semibold text-white/85">
                {recipe.author?.name}
              </span>
            </div>
          </div>
        </motion.div>
        {renderContextMenu()}
      </>
    );
  }

  // 3. COMPACT
  if (size === 'compact') {
    return (
      <>
        <motion.div
          ref={cardRef}
          whileHover={{ y: -1.5 }}
          animate={{ scale: isPressingHold ? 0.975 : 1 }}
          whileTap={{ scale: 0.988 }}
          transition={{ duration: 0.2, ease: iosEase }}
          onClick={handleCardClick}
          onPointerDown={handleCardPointerDown}
          onPointerMove={handleCardPointerMove}
          onPointerUp={handleCardPointerEnd}
          onPointerCancel={handleCardPointerEnd}
          onPointerLeave={handleCardPointerEnd}
          onContextMenu={handleCardContextMenu}
          role="button"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          className="flex cursor-pointer touch-manipulation select-none items-center gap-3.5 rounded-[24px] border p-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-shadow duration-200 hover:shadow-[0_10px_24px_rgba(0,0,0,0.07)] lg:p-3"
        >
          <div
            style={{ backgroundColor: 'var(--bg-pill)' }}
            className="relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-[18px] lg:h-[82px] lg:w-[82px]"
          >
            <img
              src={recipe.image}
              alt={recipe.title}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-none h-full w-full select-none object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-1.5">
              {category && categoryBadgeStyle && (
                <span
                  style={{
                    backgroundColor: categoryBadgeStyle.backgroundColor,
                    color: categoryBadgeStyle.color,
                    borderColor: categoryBadgeStyle.borderColor,
                  }}
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold transition-colors duration-200"
                >
                  <span>{category.emoji}</span>
                  <span>{category.name[language]}</span>
                </span>
              )}
              <span
                style={{ color: 'var(--text-muted)' }}
                className="text-[11px] font-bold"
              >
                · {recipe.duration} {minutesLabel}
              </span>
            </div>

            <h3 className="m-0 mb-1 truncate text-[14.5px] font-extrabold tracking-[-0.2px] lg:text-[15.5px]">
              {recipe.title}
            </h3>

            <div className="flex items-center gap-1.5">
              {recipe.author?.avatar && (
                <img
                  src={recipe.author.avatar}
                  alt={recipe.author?.name}
                  draggable={false}
                  className="h-4 w-4 shrink-0 rounded-full object-cover"
                />
              )}
              <span
                style={{ color: 'var(--text-muted)' }}
                className="truncate text-[11.5px] font-semibold"
              >
                {recipe.author?.name}
              </span>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleLike}
            aria-label="Like"
            style={
              liked
                ? undefined
                : {
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-muted)',
                  }
            }
            className={`mr-1 flex shrink-0 cursor-pointer items-center gap-1 rounded-full border-none px-2.5 py-1.5 text-[11px] font-extrabold transition-colors ${
              liked ? 'bg-[#FF2D55]/12 text-[#FF2D55]' : ''
            }`}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill={liked ? '#FF2D55' : 'none'}
              stroke={liked ? '#FF2D55' : 'currentColor'}
              strokeWidth="2.2"
            >
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
            </svg>
            <span>{likeCount}</span>
          </motion.button>
        </motion.div>
        {renderContextMenu()}
      </>
    );
  }

  // 4. LARGE
  if (size === 'large') {
    return (
      <>
        <motion.div
          ref={cardRef}
          whileHover={{ y: -3 }}
          animate={{ scale: isPressingHold ? 0.97 : 1 }}
          whileTap={{ scale: 0.985 }}
          transition={{ duration: 0.22, ease: iosEase }}
          onClick={handleCardClick}
          onPointerDown={handleCardPointerDown}
          onPointerMove={handleCardPointerMove}
          onPointerUp={handleCardPointerEnd}
          onPointerCancel={handleCardPointerEnd}
          onPointerLeave={handleCardPointerEnd}
          onContextMenu={handleCardContextMenu}
          role="button"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          className="w-[282px] shrink-0 cursor-pointer touch-manipulation select-none overflow-hidden rounded-[28px] border shadow-[0_6px_22px_rgba(0,0,0,0.05)] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)] lg:w-full lg:shrink"
        >
          <div
            style={{ backgroundColor: 'var(--bg-pill)' }}
            className="relative h-[182px] w-full overflow-hidden lg:h-[196px]"
          >
            <img
              src={recipe.image}
              alt={recipe.title}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-500 ease-out hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

            {category && categoryBadgeStyle && (
              <div
                style={{
                  backgroundColor:
                    mode === 'dark'
                      ? 'rgba(20, 20, 24, 0.72)'
                      : categoryBadgeStyle.backgroundColor,
                  color: categoryBadgeStyle.color,
                  borderColor: categoryBadgeStyle.borderColor,
                }}
                className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-md transition-colors duration-200"
              >
                <span className="text-[13px]">{category.emoji}</span>
                <span>{category.name[language]}</span>
              </div>
            )}
          </div>

          <div className="p-4 lg:p-[18px]">
            <h3 className="m-0 mb-3 line-clamp-1 text-[15px] font-extrabold leading-[1.3] tracking-[-0.25px] lg:text-[16px]">
              {recipe.title}
            </h3>

            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {recipe.author?.avatar && (
                  <img
                    src={recipe.author.avatar}
                    alt={recipe.author?.name}
                    draggable={false}
                    className="h-6 w-6 shrink-0 rounded-full object-cover"
                  />
                )}
                <span
                  style={{ color: 'var(--text-secondary)' }}
                  className="truncate text-xs font-semibold"
                >
                  {recipe.author?.name}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-muted)',
                  }}
                  className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span>
                    {recipe.duration} {minutesLabel}
                  </span>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleLike}
                  aria-label="Like"
                  style={
                    liked
                      ? undefined
                      : {
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                  className={`flex cursor-pointer items-center gap-1 rounded-full border-none px-2.5 py-1 text-[11px] font-extrabold transition-colors duration-200 ${
                    liked ? 'bg-[#FF2D55]/12 text-[#FF2D55]' : ''
                  }`}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill={liked ? '#FF2D55' : 'none'}
                    stroke={liked ? '#FF2D55' : 'currentColor'}
                    strokeWidth="2.2"
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                  </svg>
                  <span>{likeCount}</span>
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>
        {renderContextMenu()}
      </>
    );
  }

  // 5. SMALL
  if (size === 'small') {
    return (
      <>
        <motion.div
          ref={cardRef}
          whileHover={{ y: -2 }}
          animate={{ scale: isPressingHold ? 0.968 : 1 }}
          whileTap={{ scale: 0.98 }}
          transition={{ duration: 0.22, ease: iosEase }}
          onClick={handleCardClick}
          onPointerDown={handleCardPointerDown}
          onPointerMove={handleCardPointerMove}
          onPointerUp={handleCardPointerEnd}
          onPointerCancel={handleCardPointerEnd}
          onPointerLeave={handleCardPointerEnd}
          onContextMenu={handleCardContextMenu}
          role="button"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          className="cursor-pointer touch-manipulation select-none overflow-hidden rounded-[22px] border shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-shadow duration-200 hover:shadow-[0_10px_22px_rgba(0,0,0,0.07)]"
        >
          <div
            style={{ backgroundColor: 'var(--bg-pill)' }}
            className="relative h-[112px] w-full overflow-hidden lg:h-[132px]"
          >
            <img
              src={recipe.image}
              alt={recipe.title}
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
            <div className="absolute right-2 top-2 rounded-full border border-white/20 bg-black/40 px-2 py-0.5 backdrop-blur-md">
              <span className="text-[10px] font-extrabold text-white">
                {recipe.duration} {minutesLabel}
              </span>
            </div>
          </div>

          <div className="p-2.5 lg:p-3">
            <p className="m-0 mb-1.5 line-clamp-1 text-xs font-extrabold leading-[1.3] lg:text-[13px]">
              {recipe.title}
            </p>
            {category && (
              <div className="flex items-center gap-1">
                <span className="text-[11px]">{category.emoji}</span>
                <span
                  style={{ color: 'var(--text-muted)' }}
                  className="truncate text-[10px] font-bold lg:text-[11px]"
                >
                  {category.name[language]}
                </span>
              </div>
            )}
          </div>
        </motion.div>
        {renderContextMenu()}
      </>
    );
  }

  // 6. MEDIUM (default)
  return (
    <>
      <motion.div
        ref={cardRef}
        whileHover={{ y: -2 }}
        animate={{ scale: isPressingHold ? 0.972 : 1 }}
        whileTap={{ scale: 0.988 }}
        transition={{ duration: 0.22, ease: iosEase }}
        onClick={handleCardClick}
        onPointerDown={handleCardPointerDown}
        onPointerMove={handleCardPointerMove}
        onPointerUp={handleCardPointerEnd}
        onPointerCancel={handleCardPointerEnd}
        onPointerLeave={handleCardPointerEnd}
        onContextMenu={handleCardContextMenu}
        role="button"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
        className="cursor-pointer touch-manipulation select-none overflow-hidden rounded-[28px] border shadow-[0_6px_22px_rgba(0,0,0,0.05)] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)]"
      >
        <div
          style={{ backgroundColor: 'var(--bg-pill)' }}
          className="relative h-[204px] w-full overflow-hidden lg:h-[224px]"
        >
          <img
            src={recipe.image}
            alt={recipe.title}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-500 ease-out hover:scale-[1.02]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

          <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
            {category && categoryBadgeStyle ? (
              <div
                style={{
                  backgroundColor:
                    mode === 'dark'
                      ? 'rgba(20, 20, 24, 0.72)'
                      : categoryBadgeStyle.backgroundColor,
                  color: categoryBadgeStyle.color,
                  borderColor: categoryBadgeStyle.borderColor,
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-md transition-colors duration-200"
              >
                <span className="text-[13px]">{category.emoji}</span>
                <span>{category.name[language]}</span>
              </div>
            ) : (
              <span />
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleLike}
              aria-label="Like"
              style={
                liked
                  ? undefined
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-subtle)',
                    }
              }
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold shadow-xs backdrop-blur-xl transition-all duration-200 ${
                liked ? 'border-white/60 bg-white text-[#FF2D55]' : ''
              }`}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill={liked ? '#FF2D55' : 'none'}
                stroke={liked ? '#FF2D55' : 'currentColor'}
                strokeWidth="2.2"
              >
                <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
              </svg>
              <span>{likeCount}</span>
            </motion.button>
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <h3 className="m-0 mb-1.5 text-[16px] font-extrabold leading-[1.3] tracking-[-0.25px] lg:text-[17px]">
            {recipe.title}
          </h3>

          {recipe.description && (
            <p
              style={{ color: 'var(--text-secondary)' }}
              className="m-0 mb-3.5 text-[13px] leading-[1.5]"
            >
              {recipe.description.length > 82
                ? `${recipe.description.slice(0, 82)}…`
                : recipe.description}
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {recipe.author?.avatar && (
                <img
                  src={recipe.author.avatar}
                  alt={recipe.author?.name}
                  draggable={false}
                  className="h-[26px] w-[26px] shrink-0 rounded-full object-cover"
                />
              )}
              <span
                style={{ color: 'var(--text-secondary)' }}
                className="truncate text-xs font-bold"
              >
                {recipe.author?.name}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-muted)',
                }}
                className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>
                  {recipe.duration} {minutesLabel}
                </span>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-muted)',
                }}
                className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 00-3-3.87" />
                  <path d="M16 3.13a4 4 0 010 7.75" />
                </svg>
                <span>
                  {recipe.servings} {servingsLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
      {renderContextMenu()}
    </>
  );
}