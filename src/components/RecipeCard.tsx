import { motion } from 'framer-motion';
import type { Recipe } from '../data/mockData';
import { CATEGORIES } from '../data/mockData';

import { useLanguage } from '../context/LanguageContext';
import { translations } from '../utils/translations';
import { useLikes } from '../context/LikesContext';

const iosEase = [0.22, 1, 0.36, 1] as const;

type RecipeCardProps = {
  recipe: Recipe;
  size?: 'large' | 'medium' | 'small';
  onOpen?: (recipe: Recipe) => void;
};

export default function RecipeCard({
  recipe,
  size = 'medium',
  onOpen,
}: RecipeCardProps) {
  const { language } = useLanguage();
  const tRecipe = translations[language].recipeModal as Record<string, any>;

  const { isLiked, getLikes, toggleLike } = useLikes();

  const liked = isLiked(recipe.id);
  const likeCount = getLikes(recipe.id);

  const category = CATEGORIES.find((c) => c.id === recipe.category);

  const servingsLabel =
    tRecipe.servingsShort ||
    tRecipe.servings ||
    (language === 'en' ? 'servings' : 'porciones');
  const minutesLabel =
    tRecipe.minutesShort || (language === 'en' ? 'min' : 'min');

  const handleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await toggleLike(recipe.id);
  };

  if (size === 'large') {
    return (
      <motion.div
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.24, ease: iosEase }}
        onClick={() => onOpen?.(recipe)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen?.(recipe);
          }
        }}
        className="w-[282px] shrink-0 cursor-pointer select-none overflow-hidden rounded-[28px] border border-black/[0.04] bg-white shadow-[0_6px_22px_rgba(0,0,0,0.05)] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)]"
      >
        <div className="relative h-[182px] w-full overflow-hidden bg-[#F2F2F7]">
          <img
            src={recipe.image}
            alt={recipe.title}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-500 ease-out hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

          {category && (
            <div
              style={{
                backgroundColor: category.bgColor,
                color: category.color,
              }}
              className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-md"
            >
              <span className="text-[13px]">{category.emoji}</span>
              <span>{category.name[language]}</span>
            </div>
          )}
        </div>

        <div className="p-4">
          <h3 className="m-0 mb-3 line-clamp-1 text-[15px] font-extrabold leading-[1.3] tracking-[-0.25px] text-[#1C1C1E]">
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
              <span className="truncate text-xs font-semibold text-[#636366]">
                {recipe.author?.name}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="flex items-center gap-1 rounded-full bg-[#F7F7FA] px-2.5 py-1 text-[11px] font-bold text-[#8E8E93]">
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
                onClick={handleLike}
                aria-label="Like"
                className={`flex cursor-pointer items-center gap-1 rounded-full border-none px-2.5 py-1 text-[11px] font-extrabold transition-colors duration-200 ${
                  liked
                    ? 'bg-[#FF2D55]/12 text-[#FF2D55]'
                    : 'bg-[#F7F7FA] text-[#8E8E93] hover:bg-[#EFEFF4]'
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
    );
  }

  if (size === 'small') {
    return (
      <motion.div
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.22, ease: iosEase }}
        onClick={() => onOpen?.(recipe)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen?.(recipe);
          }
        }}
        className="cursor-pointer select-none overflow-hidden rounded-[22px] border border-black/[0.04] bg-white shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-shadow duration-200 hover:shadow-[0_10px_22px_rgba(0,0,0,0.07)]"
      >
        <div className="relative h-[112px] w-full overflow-hidden bg-[#F2F2F7]">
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

        <div className="p-2.5">
          <p className="m-0 mb-1.5 line-clamp-1 text-xs font-extrabold leading-[1.3] text-[#1C1C1E]">
            {recipe.title}
          </p>
          {category && (
            <div className="flex items-center gap-1">
              <span className="text-[11px]">{category.emoji}</span>
              <span className="truncate text-[10px] font-bold text-[#8E8E93]">
                {category.name[language]}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  // Medium (default) — full width card iOS 26
  return (
    <motion.div
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.988 }}
      transition={{ duration: 0.24, ease: iosEase }}
      onClick={() => onOpen?.(recipe)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen?.(recipe);
        }
      }}
      className="cursor-pointer select-none overflow-hidden rounded-[28px] border border-black/[0.04] bg-white shadow-[0_6px_22px_rgba(0,0,0,0.05)] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)]"
    >
      <div className="relative h-[204px] w-full overflow-hidden bg-[#F2F2F7]">
        <img
          src={recipe.image}
          alt={recipe.title}
          draggable={false}
          onContextMenu={(e) => e.preventDefault()}
          className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-500 ease-out hover:scale-[1.02]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

        <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
          {category ? (
            <div
              style={{
                backgroundColor: category.bgColor,
                color: category.color,
              }}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-md"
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
            onClick={handleLike}
            aria-label="Like"
            className={`flex cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.05] px-3 py-1.5 text-xs font-extrabold shadow-xs backdrop-blur-xl transition-all duration-200 ${
              liked
                ? 'bg-white text-[#FF2D55]'
                : 'bg-white/90 text-[#636366] hover:bg-white'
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

      <div className="p-4">
        <h3 className="m-0 mb-1.5 text-[16px] font-extrabold leading-[1.3] tracking-[-0.25px] text-[#1C1C1E]">
          {recipe.title}
        </h3>

        {recipe.description && (
          <p className="m-0 mb-3.5 text-[13px] leading-[1.5] text-[#636366]">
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
            <span className="truncate text-xs font-bold text-[#636366]">
              {recipe.author?.name}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-full bg-[#F7F7FA] px-2.5 py-1 text-[11px] font-bold text-[#8E8E93]">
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

            <div className="flex items-center gap-1 rounded-full bg-[#F7F7FA] px-2.5 py-1 text-[11px] font-bold text-[#8E8E93]">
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
  );
}