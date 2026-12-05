import { useState, useRef, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useMotionTemplate,
} from 'framer-motion';
import type { Recipe } from '../data/mockData';
import { CATEGORIES } from '../data/mockData';
import { useLanguage } from '../context/LanguageContext';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { translations } from '../utils/translations';
import { useLikes } from '../context/LikesContext';
import { useSaves } from '../context/SavesContext';
import { useRecipes } from '../context/RecipesContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import {
  getRecipeShareUrl,
  setRecipeUrl,
  clearDeepLinkFromUrl,
} from '../utils/shareLinks';
import UserProfile from './UserProfile';
import CookingModeModal from './CookingModeModal';

const iosEase = [0.22, 1, 0.36, 1] as const;

function getCategoryBadgeStyle(
  cat: { color: string; bgColor: string },
  mode: ThemeMode
) {
  if (mode === 'dark') {
    return {
      backgroundColor: 'rgba(20, 20, 24, 0.72)',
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

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

type Props = {
  recipe: Recipe;
  onClose: () => void;
  onNavigateToProfile?: () => void;
};

function getRecipeIngredientNames(recipe: Recipe): string[] {
  const raw = (recipe as any).ingredients;
  if (!Array.isArray(raw)) return [];

  return raw
    .map((ing: any) => {
      if (typeof ing === 'string') return ing.trim().toLowerCase();
      if (ing && typeof ing === 'object') {
        return String(ing.name || ing.ingredient || ing.title || '')
          .trim()
          .toLowerCase();
      }
      return '';
    })
    .filter(Boolean);
}

export default function RecipeModal({ recipe, onClose, onNavigateToProfile }: Props) {
  const { user } = useAuth();
  const { mode } = useTheme();
  const { deleteRecipe } = useRecipes();
  const { items, addRecipeToShoppingList } = useShoppingList();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showCookingMode, setShowCookingMode] = useState(false);
  const [toast, setToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(false);

  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const [title, setTitle] = useState(recipe.title);
  const [description, setDescription] = useState(recipe.description || '');
  const [category, setCategory] = useState(recipe.category);
  const [duration, setDuration] = useState(recipe.duration ? String(recipe.duration) : '');
  const [servings, setServings] = useState(recipe.servings ? String(recipe.servings) : '');
  const [ingredients, setIngredients] = useState<string[]>(
    recipe.ingredients?.length ? recipe.ingredients : ['', '']
  );
  const [steps, setSteps] = useState<string[]>(recipe.steps?.length ? recipe.steps : ['', '']);
  const [isPublic, setIsPublic] = useState<boolean>(recipe.is_public ?? true);
  const [photo, setPhoto] = useState<string | null>(recipe.image || null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const touchStartYRef = useRef<number | null>(null);

  const { language } = useLanguage();
  const t = translations[language].recipeModal;
  const tAdd = translations[language].addRecipe;

  const [activeTab, setActiveTab] = useState<'ingredients' | 'steps'>('ingredients');

  const { isLiked, getLikes, toggleLike } = useLikes();
  const { isSaved, toggleSaved } = useSaves();

  const { scrollY } = useScroll({
    container: scrollContainerRef,
  });

  // Blur progresivo en la imagen al scrollear + zoom sutil
  const heroBlurPx = useTransform(scrollY, [0, 190], [0, 16]);
  const heroFilter = useMotionTemplate`blur(${heroBlurPx}px)`;
  const heroImageScale = useTransform(scrollY, [-80, 0, 190], [1.08, 1, 1.05]);
  const heroOverlayOpacity = useTransform(scrollY, [0, 190], [0.55, 0.72]);

  // Fade-out suave de título, usuario y categoría mientras scrolleás
  const heroInfoOpacity = useTransform(scrollY, [0, 130], [1, 0]);
  const heroInfoY = useTransform(scrollY, [0, 130], [0, -16]);
  const categoryBadgeOpacity = useTransform(scrollY, [0, 95], [1, 0]);
  const categoryBadgeY = useTransform(scrollY, [0, 95], [0, -10]);

  const liked = isLiked(recipe.id);
  const saved = isSaved(recipe.id);
  const likes = getLikes(recipe.id);

  const recipeIngredientNames = getRecipeIngredientNames(recipe);
  const recipeBasketItems = items.filter(
    (item) => String(item.recipeId) === String(recipe.id)
  );
  const basketNamesSet = new Set(
    recipeBasketItems.map((item) => item.name.trim().toLowerCase())
  );

  const isAllIngredientsInBasket =
    recipeIngredientNames.length > 0
      ? recipeIngredientNames.every((name) => basketNamesSet.has(name))
      : recipeBasketItems.length > 0;

  const recipeAny = recipe as any;
  const isOwner = Boolean(user?.id && user.id === recipe.author_id);
  const currentCategory = CATEGORIES.find((c) => c.id === recipe.category);
  const categoryBadgeStyle = currentCategory
    ? getCategoryBadgeStyle(currentCategory, mode)
    : null;
  const authorId = recipe.author_id || recipe.author?.id || recipeAny.profiles?.id;

  const rawUsername =
    recipe.author?.username ||
    recipeAny.profiles?.username ||
    recipe.author?.name ||
    recipeAny.profiles?.name ||
    '';
  const formattedUsername = rawUsername ? `@${rawUsername.replace(/^@/, '')}` : '';

  const servingsLabel =
    (t as any).servingsShort ||
    (t as any).servings ||
    (language === 'en' ? 'servings' : 'porciones');

  const minutesLabel =
    (t as any).minutesShort || (language === 'en' ? 'min' : 'min');

  const shareLabel =
    (t as any).share || (language === 'en' ? 'Share' : 'Compartir');

  const cookLabel =
    (t as any).cook ||
    (t as any).startCooking ||
    (language === 'en' ? 'Cook' : 'Cocinar');

  const visibilityLabel = isPublic
    ? tAdd.public || (language === 'en' ? 'Public' : 'Público')
    : tAdd.private || (language === 'en' ? 'Private' : 'Privado');

  useEffect(() => {
    setRecipeUrl(recipe.id);
    return () => {
      clearDeepLinkFromUrl();
    };
  }, [recipe.id]);

  useEffect(() => {
    const preventBackgroundScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (scrollContainerRef.current && target && scrollContainerRef.current.contains(target)) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('wheel', preventBackgroundScroll, { passive: false });
    window.addEventListener('touchmove', preventBackgroundScroll, { passive: false });

    return () => {
      window.removeEventListener('wheel', preventBackgroundScroll);
      window.removeEventListener('touchmove', preventBackgroundScroll);
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length > 0) {
      touchStartYRef.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el || touchStartYRef.current === null || e.touches.length === 0) return;

    const currentY = e.touches[0].clientY;
    const deltaY = currentY - touchStartYRef.current;

    if (el.scrollTop <= 0 && deltaY > 0) {
      el.scrollTop = 0;
      if (e.cancelable) {
        e.preventDefault();
      }
    }
  };

  const handleTouchEnd = () => {
    touchStartYRef.current = null;
  };

  const handleCloseModal = () => {
    clearDeepLinkFromUrl();
    onClose();
  };

  const showTemporaryToast = (message: string) => {
    setToastMessage(message);
    setToast(true);
    window.setTimeout(() => setToast(false), 1600);
  };

  const handleAuthorClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!authorId) return;

    if (user && authorId === user.id) {
      if (onNavigateToProfile) {
        onNavigateToProfile();
      } else {
        window.dispatchEvent(new CustomEvent('navigate-to-profile'));
      }
      handleCloseModal();
    } else {
      setViewingUserId(authorId);
    }
  };

  const handleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await toggleLike(recipe.id);
  };

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await toggleSaved(recipe.id);
  };

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const shareUrl = getRecipeShareUrl(recipe);
    const shareText =
      recipe.description ||
      (language === 'en'
        ? `Check out this recipe: ${recipe.title}`
        : `Mirá esta receta: ${recipe.title}`);

    try {
      if (isIosDevice() && typeof navigator.share === 'function') {
        await navigator.share({
          title: recipe.title,
          text: shareText,
          url: shareUrl,
        });
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === 'en' ? 'Link copied to clipboard' : 'Enlace copiado'
        );
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showTemporaryToast(
          language === 'en' ? 'Link copied to clipboard' : 'Enlace copiado'
        );
      }
    }
  };

  const handleAddToBasket = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    addRecipeToShoppingList(recipe);
    showTemporaryToast(
      language === 'en'
        ? 'Added to shopping list'
        : 'Agregado al canasto'
    );
  };

  const handleStartCooking = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setShowCookingMode(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPhoto(url);
      setPhotoFile(file);
    }
  };

  const addIngredient = () => setIngredients((prev) => [...prev, '']);
  const addStep = () => setSteps((prev) => [...prev, '']);
  const removeIngredient = (i: number) =>
    setIngredients((prev) => prev.filter((_, idx) => idx !== i));
  const removeStep = (i: number) => setSteps((prev) => prev.filter((_, idx) => idx !== i));

  const canSave =
    title.trim() !== '' &&
    category !== '' &&
    duration.trim() !== '' &&
    servings.trim() !== '' &&
    ingredients.some((i) => i.trim() !== '') &&
    steps.some((s) => s.trim() !== '');

  async function handleDeleteRecipe() {
    try {
      setDeleting(true);
      await deleteRecipe(recipe.id);
      setShowDeleteModal(false);
      setToastMessage(t.recipeDeleted);
      setToast(true);
      setTimeout(() => {
        setToast(false);
        handleCloseModal();
      }, 1200);
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  }

  async function handleUpdateRecipe() {
    if (!canSave || !user) return;
    try {
      setLoading(true);
      let imageUrl = recipe.image;

      if (photoFile) {
        const extension = photoFile.name.split('.').pop();
        const filePath = `${user.id}/${Date.now()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from('recipe-images')
          .upload(filePath, photoFile);

        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from('recipe-images').getPublicUrl(filePath);
        imageUrl = data.publicUrl;
      }

      const { error: updateError } = await supabase
        .from('recipes')
        .update({
          title,
          description,
          category,
          duration: duration ? Number(duration) : null,
          servings: servings ? Number(servings) : null,
          image: imageUrl,
          ingredients: ingredients.filter((i) => i.trim() !== ''),
          steps: steps.filter((s) => s.trim() !== ''),
          is_public: isPublic,
        })
        .eq('id', recipe.id);

      if (updateError) throw updateError;

      setToastMessage(t.recipeUpdated);
      setToast(true);

      setTimeout(() => {
        setToast(false);
        handleCloseModal();
        window.location.reload();
      }, 1400);
    } catch (error) {
      console.error('Error actualizando receta:', error);
      alert(
        language === 'en' ? 'Could not update recipe' : 'No se pudo actualizar la receta'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: iosEase }}
      onClick={handleCloseModal}
      className="fixed inset-0 z-[100] flex touch-none select-none items-end justify-center overscroll-none bg-black/45 pt-11 backdrop-blur-md sm:items-center sm:p-4"
    >
      <motion.div
        ref={scrollContainerRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        initial={{ y: '100%', scale: 0.985 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: '100%', scale: 0.985 }}
        transition={{ type: 'spring', stiffness: 320, damping: 34, mass: 0.85 }}
        style={{
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--text-primary)',
        }}
        className="relative max-h-[calc(100dvh-44px)] w-full max-w-[460px] touch-pan-y overflow-y-auto overscroll-none rounded-t-[32px] shadow-[0_24px_64px_rgba(0,0,0,0.24)] sm:max-h-[88vh] sm:rounded-[34px]"
      >
        {/* Toast iOS 26 */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.95 }}
              transition={{ duration: 0.22, ease: iosEase }}
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
              className="fixed left-1/2 top-12 z-[99999] -translate-x-1/2 rounded-full border px-5 py-3 text-xs font-extrabold shadow-[0_12px_30px_rgba(0,0,0,0.14)] backdrop-blur-2xl"
            >
              ✨ {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ================= MODO EDICIÓN IOS 26 ================= */}
        {isEditing ? (
          <div
            style={{ backgroundColor: 'var(--bg-app)' }}
            className="min-h-full px-5 pb-28"
          >
            <div
              style={{
                backgroundColor:
                  mode === 'dark'
                    ? 'rgba(14, 14, 17, 0.85)'
                    : 'rgba(242, 242, 247, 0.85)',
                borderColor: 'var(--border-subtle)',
              }}
              className="sticky top-0 z-30 -mx-5 mb-5 flex items-center justify-between border-b px-5 pb-3.5 pt-4 backdrop-blur-2xl backdrop-saturate-150"
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setIsEditing(false)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
                className="cursor-pointer rounded-full border-none px-4 py-2 text-xs font-bold shadow-xs transition-opacity hover:opacity-90"
              >
                {t.cancel}
              </motion.button>

              <span className="text-[15px] font-extrabold tracking-[-0.3px]">
                {tAdd.editTitle}
              </span>

              <motion.button
                type="button"
                whileTap={canSave && !loading ? { scale: 0.94 } : undefined}
                disabled={loading || !canSave}
                onClick={handleUpdateRecipe}
                style={
                  canSave
                    ? {
                        background: 'var(--accent-gradient)',
                        color: 'var(--accent-on-primary)',
                        boxShadow: '0 6px 16px var(--accent-ring)',
                      }
                    : {
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--text-muted)',
                      }
                }
                className={`flex items-center gap-1 rounded-full border-none px-4 py-2 text-xs font-extrabold transition-all duration-200 ${
                  canSave ? 'cursor-pointer hover:brightness-105' : 'cursor-default'
                }`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {loading
                  ? language === 'en'
                    ? 'Saving...'
                    : 'Guardando...'
                  : t.saveChanges}
              </motion.button>
            </div>

            <div className="mb-5">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => fileRef.current?.click()}
                style={
                  photo
                    ? { backgroundColor: '#18181B' }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }
                }
                className={`relative flex h-[184px] w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-[24px] transition-all ${
                  photo ? 'border-none shadow-[0_8px_24px_rgba(0,0,0,0.08)]' : 'border-2 border-dashed'
                }`}
              >
                {photo ? (
                  <>
                    <img
                      src={photo}
                      alt={title}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    <div className="absolute bottom-3 right-3 rounded-full border border-white/25 bg-black/50 px-3.5 py-1.5 backdrop-blur-md">
                      <span className="text-[11px] font-bold text-white">
                        {tAdd.changePhoto}
                      </span>
                    </div>
                  </>
                ) : (
                  <span
                    style={{ color: 'var(--accent-text)' }}
                    className="text-sm font-bold"
                  >
                    {tAdd.addPhoto}
                  </span>
                )}
              </motion.button>
            </div>

            <Field label={tAdd.recipeTitle} required>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="w-full rounded-[18px] border px-4 py-3.5 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
              />
            </Field>

            <Field label={tAdd.description}>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="w-full resize-none rounded-[18px] border px-4 py-3.5 text-[15px] font-medium shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
              />
            </Field>

            <Field label={tAdd.category} required>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setCategory(cat.id)}
                      style={{
                        backgroundColor: active ? cat.color : 'var(--bg-surface)',
                        color: active ? '#FFFFFF' : 'var(--text-primary)',
                        borderColor: active ? cat.color : 'var(--border-subtle)',
                      }}
                      className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold shadow-2xs transition-all duration-200"
                    >
                      <span>{cat.emoji}</span>
                      <span>{cat.name[language]}</span>
                    </motion.button>
                  );
                })}
              </div>
            </Field>

            <div className="mb-5 grid grid-cols-2 gap-3">
              <Field label={tAdd.duration} required>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="w-full rounded-[18px] border px-4 py-3.5 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
                />
              </Field>

              <Field label={tAdd.servings} required>
                <input
                  type="number"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="w-full rounded-[18px] border px-4 py-3.5 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.03)] outline-none transition-all duration-200 focus:border-[var(--accent-primary)]"
                />
              </Field>
            </div>

            <Field
              label={
                tAdd.visibility || (language === 'en' ? 'Visibility' : 'Visibilidad')
              }
            >
              <div
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="flex items-center justify-between rounded-[22px] border px-4 py-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-center gap-3">
                  <div
                    style={
                      isPublic
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--bg-pill)',
                            color: 'var(--text-secondary)',
                          }
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full text-lg transition-colors duration-300"
                  >
                    {isPublic ? '🌍' : '🔒'}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold">
                      {isPublic
                        ? tAdd.public || (language === 'en' ? 'Public' : 'Público')
                        : tAdd.private || (language === 'en' ? 'Private' : 'Privado')}
                    </span>
                    <span
                      style={{ color: 'var(--text-muted)' }}
                      className="text-[11px] font-medium"
                    >
                      {language === 'en'
                        ? isPublic
                          ? 'Anyone can discover this recipe'
                          : 'Kept private in your profile'
                        : isPublic
                        ? 'Cualquiera puede ver esta receta'
                        : 'Guardada en privado en tu perfil'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isPublic}
                  onClick={() => setIsPublic((prev) => !prev)}
                  style={
                    isPublic
                      ? {
                          background: 'var(--accent-gradient)',
                          boxShadow: '0 6px 16px var(--accent-ring)',
                        }
                      : { backgroundColor: 'var(--bg-pill)' }
                  }
                  className="relative flex h-[32px] w-[54px] shrink-0 cursor-pointer items-center rounded-full border-none p-[3px] transition-colors duration-300"
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 540, damping: 34 }}
                    className={`h-[26px] w-[26px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.2)] ${
                      isPublic ? 'ml-auto' : 'mr-auto'
                    }`}
                  />
                </button>
              </div>
            </Field>

            <Field label={tAdd.ingredients} required>
              <div className="flex flex-col gap-2.5">
                {ingredients.map((ing, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                      }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                    >
                      {i + 1}
                    </span>
                    <input
                      type="text"
                      value={ing}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((v, idx) => (idx === i ? e.target.value : v))
                        )
                      }
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      className="flex-1 rounded-[16px] border px-3.5 py-2.5 text-sm font-medium shadow-2xs outline-none transition-all focus:border-[var(--accent-primary)]"
                    />
                    {ingredients.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeIngredient(i)}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30]/10 text-sm font-bold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/20"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addIngredient}
                  style={{
                    borderColor: 'var(--accent-primary)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent-text)',
                  }}
                  className="mt-1 cursor-pointer rounded-[16px] border border-dashed py-2.5 text-xs font-extrabold transition-opacity hover:opacity-85"
                >
                  + {tAdd.addIngredient}
                </button>
              </div>
            </Field>

            <Field label={tAdd.steps} required>
              <div className="flex flex-col gap-2.5">
                {steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span
                      style={{
                        background: 'var(--accent-gradient)',
                        color: 'var(--accent-on-primary)',
                      }}
                      className="mt-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                    >
                      {i + 1}
                    </span>
                    <textarea
                      value={step}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((v, idx) => (idx === i ? e.target.value : v))
                        )
                      }
                      rows={2}
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      className="flex-1 resize-none rounded-[16px] border px-3.5 py-2.5 text-sm font-medium shadow-2xs outline-none transition-all focus:border-[var(--accent-primary)]"
                    />
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStep(i)}
                        className="mt-2 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-[#FF3B30]/10 text-sm font-bold text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/20"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addStep}
                  style={{
                    borderColor: 'var(--accent-primary)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent-text)',
                  }}
                  className="mt-1 cursor-pointer rounded-[16px] border border-dashed py-2.5 text-xs font-extrabold transition-opacity hover:opacity-85"
                >
                  + {tAdd.addStep}
                </button>
              </div>
            </Field>
          </div>
        ) : (
          /* ================= VISTA DETALLE IOS 26 PREMIUM ================= */
          <div className="pb-24">
            {/* Imagen fija arriba al scrollear + difuminado progresivo + fade out de info */}
            <div className="sticky top-0 z-0 h-[304px] w-full overflow-hidden bg-zinc-900">
              <motion.img
                src={recipe.image}
                alt={recipe.title}
                draggable={false}
                style={{
                  scale: heroImageScale,
                  filter: heroFilter,
                  willChange: 'transform, filter',
                }}
                className="h-full w-full object-cover"
              />
              <motion.div
                style={{ opacity: heroOverlayOpacity }}
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-black/15 to-black/80"
              />

              <div className="pointer-events-none absolute left-1/2 top-2.5 h-1 w-9 -translate-x-1/2 rounded-full bg-white/60 sm:hidden" />

              <div className="absolute inset-x-4 top-4 z-20 flex items-center justify-between">
                {currentCategory && categoryBadgeStyle ? (
                  <motion.div
                    style={{
                      opacity: categoryBadgeOpacity,
                      y: categoryBadgeY,
                      backgroundColor: categoryBadgeStyle.backgroundColor,
                      color: categoryBadgeStyle.color,
                      borderColor: categoryBadgeStyle.borderColor,
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold shadow-xs backdrop-blur-md transition-colors duration-200"
                  >
                    <span>{currentCategory.emoji}</span>
                    <span>{currentCategory.name[language]}</span>
                  </motion.div>
                ) : (
                  <span />
                )}

                <motion.button
                  type="button"
                  aria-label="Cerrar"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={handleCloseModal}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/55 text-white shadow-md backdrop-blur-xl transition-colors hover:bg-black/70"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </motion.button>
              </div>

              <motion.div
                style={{
                  opacity: heroInfoOpacity,
                  y: heroInfoY,
                  willChange: 'transform, opacity',
                }}
                className="pointer-events-none absolute inset-x-5 bottom-11"
              >
                <h2 className="m-0 text-[24px] font-black leading-[1.15] tracking-[-0.5px] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                  {recipe.title}
                </h2>

                {formattedUsername && (
                  <button
                    type="button"
                    onClick={handleAuthorClick}
                    className="pointer-events-auto mt-2.5 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/18 py-1 pl-1 pr-3 text-white backdrop-blur-xl transition-all hover:bg-white/28"
                  >
                    {(recipe.author?.avatar || recipeAny.profiles?.avatar) && (
                      <img
                        src={recipe.author?.avatar || recipeAny.profiles?.avatar}
                        alt={formattedUsername}
                        className="h-6 w-6 rounded-full object-cover"
                      />
                    )}
                    <span className="text-xs font-bold tracking-[-0.1px]">
                      {formattedUsername}
                    </span>
                  </button>
                )}
              </motion.div>
            </div>

            {/* Div que se mueve por encima de la imagen fija con toda la info */}
            <div
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              className="relative z-10 -mt-7 rounded-t-[28px] px-5 pt-5"
            >
              <div className="mb-4 flex flex-col gap-2.5">
                {/* Contenedor vistoso en una sola fila: Like, Guardar, Compartir (ícono), Canasto y Cocinar */}
                <div
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    boxShadow: '0 10px 28px rgba(0, 0, 0, 0.08)',
                  }}
                  className="flex h-[54px] w-full flex-nowrap items-center justify-between gap-1.5 rounded-[26px] border px-2 shadow-md sm:h-[58px] sm:gap-2 sm:rounded-[28px] sm:px-2.5"
                >
                  <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={handleLike}
                      style={
                        liked
                          ? undefined
                          : {
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--text-primary)',
                            }
                      }
                      className={`flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[17px] border-none px-2.5 text-xs font-black transition-all duration-200 sm:h-11 sm:rounded-[18px] sm:px-3 sm:text-[13px] ${
                        liked
                          ? 'bg-[#FF2D55]/16 text-[#FF2D55] shadow-[0_4px_14px_rgba(255,45,85,0.2)]'
                          : 'hover:opacity-90'
                      }`}
                    >
                      <svg
                        className="h-5 w-5 shrink-0 sm:h-[22px] sm:w-[22px]"
                        viewBox="0 0 24 24"
                        fill={liked ? '#FF2D55' : 'none'}
                        stroke={liked ? '#FF2D55' : 'currentColor'}
                        strokeWidth="2.4"
                      >
                        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                      </svg>
                      <span className="leading-none">{likes}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      aria-label="Save"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={handleSave}
                      style={
                        saved
                          ? undefined
                          : {
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--text-primary)',
                            }
                      }
                      className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[17px] border-none transition-all duration-200 sm:h-11 sm:w-11 sm:rounded-[18px] ${
                        saved
                          ? 'bg-[#FF2D55]/16 text-[#FF2D55] shadow-[0_4px_14px_rgba(255,45,85,0.18)]'
                          : 'hover:opacity-90'
                      }`}
                    >
                      <svg
                        className="h-5 w-5 shrink-0 sm:h-[22px] sm:w-[22px]"
                        viewBox="0 0 24 24"
                        fill={saved ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="2.4"
                      >
                        <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                      </svg>
                    </motion.button>

                    <motion.button
                      type="button"
                      aria-label={shareLabel}
                      title={shareLabel}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={handleShare}
                      style={{
                        backgroundColor: 'var(--bg-pill)',
                        color: 'var(--text-primary)',
                      }}
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[17px] border-none transition-all duration-200 hover:opacity-90 sm:h-11 sm:w-11 sm:rounded-[18px]"
                    >
                      <svg
                        className="h-5 w-5 shrink-0 sm:h-[22px] sm:w-[22px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                        <polyline points="16 6 12 2 8 6" />
                        <line x1="12" y1="2" x2="12" y2="15" />
                      </svg>
                    </motion.button>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <motion.button
                      type="button"
                      aria-label={
                        isAllIngredientsInBasket
                          ? language === 'en'
                            ? 'Ingredients added to shopping basket'
                            : 'Ingredientes agregados al canasto'
                          : language === 'en'
                          ? 'Add ingredients to shopping basket'
                          : 'Agregar ingredientes al canasto'
                      }
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleAddToBasket}
                      style={
                        isAllIngredientsInBasket
                          ? {
                              borderColor: 'var(--accent-primary)',
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                            }
                          : {
                              backgroundColor: 'var(--bg-pill)',
                              color: 'var(--text-primary)',
                            }
                      }
                      className={`flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[17px] px-2.5 text-xs font-black tracking-[-0.15px] transition-all duration-200 sm:h-11 sm:rounded-[18px] sm:px-3 sm:text-[13px] ${
                        isAllIngredientsInBasket ? 'border shadow-xs' : 'border-none hover:opacity-90'
                      }`}
                    >
                      {isAllIngredientsInBasket ? (
                        <svg
                          className="h-[19px] w-[19px] shrink-0 sm:h-[21px] sm:w-[21px]"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg
                          className="h-[19px] w-[19px] shrink-0 sm:h-[21px] sm:w-[21px]"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="9" cy="21" r="1" />
                          <circle cx="20" cy="21" r="1" />
                          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                        </svg>
                      )}
                      <span className="leading-none">
                        {isAllIngredientsInBasket
                          ? language === 'en'
                            ? 'Added'
                            : 'Agregado'
                          : language === 'en'
                          ? 'Basket'
                          : 'Canasto'}
                      </span>
                    </motion.button>

                    <motion.button
                      type="button"
                      aria-label={cookLabel}
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={handleStartCooking}
                      style={{
                        background: 'var(--accent-gradient)',
                        color: 'var(--accent-on-primary)',
                        boxShadow: '0 8px 22px var(--accent-ring)',
                      }}
                      className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[17px] border-none px-3 text-xs font-black tracking-[-0.15px] transition-all duration-200 hover:brightness-105 sm:h-11 sm:rounded-[18px] sm:px-3.5 sm:text-[13px]"
                    >
                      <svg
                        className="h-[17px] w-[17px] shrink-0 sm:h-[19px] sm:w-[19px]"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      >
                        <polygon points="6 4 20 12 6 20 6 4" />
                      </svg>
                      <span className="leading-none">{cookLabel}</span>
                    </motion.button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex items-center gap-2.5 rounded-[20px] border px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FF9500]/14 text-sm">
                      ⏱
                    </div>
                    <div className="min-w-0">
                      <span
                        style={{ color: 'var(--text-muted)' }}
                        className="block text-[10px] font-bold uppercase tracking-[0.04em]"
                      >
                        {language === 'en' ? 'Time' : 'Tiempo'}
                      </span>
                      <span className="block truncate text-[13px] font-extrabold">
                        {recipe.duration ?? 0} {minutesLabel}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex items-center gap-2.5 rounded-[20px] border px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#34C759]/14 text-sm">
                      🍽
                    </div>
                    <div className="min-w-0">
                      <span
                        style={{ color: 'var(--text-muted)' }}
                        className="block text-[10px] font-bold uppercase tracking-[0.04em]"
                      >
                        {language === 'en' ? 'Yield' : 'Rinde'}
                      </span>
                      <span className="block truncate text-[13px] font-extrabold">
                        {recipe.servings ?? 0} {servingsLabel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {recipe.description && (
                <div
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="mb-5 rounded-[20px] border px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                >
                  <p
                    style={{ color: 'var(--text-secondary)' }}
                    className="m-0 text-sm leading-[1.58]"
                  >
                    {recipe.description}
                  </p>
                </div>
              )}

              <div
                style={{ backgroundColor: 'var(--bg-pill)' }}
                className="relative mb-4 grid grid-cols-2 rounded-full p-1"
              >
                {(['ingredients', 'steps'] as const).map((tab) => {
                  const isSelected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      style={{
                        color: isSelected
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                      }}
                      className="relative z-10 cursor-pointer rounded-full border-none bg-transparent py-2.5 text-[13px] font-extrabold transition-colors duration-200"
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="recipeDetailSegment"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          style={{ backgroundColor: 'var(--bg-surface)' }}
                          className="absolute inset-0 -z-10 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                        />
                      )}
                      {tab === 'ingredients' ? t.ingredientsTab : t.stepsTab}
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                {activeTab === 'ingredients' ? (
                  <motion.div
                    key="ingredients"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="mb-6 flex flex-col gap-2"
                  >
                    {recipe.ingredients?.map((ingredient, i) => (
                      <div
                        key={i}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="flex items-center gap-3 rounded-[18px] border px-3.5 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.025)]"
                      >
                        <span
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black"
                        >
                          {i + 1}
                        </span>
                        <span className="text-sm font-semibold">
                          {ingredient}
                        </span>
                      </div>
                    ))}
                  </motion.div>
                ) : (
                  <motion.div
                    key="steps"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: iosEase }}
                    className="mb-6 flex flex-col gap-2.5"
                  >
                    {recipe.steps?.map((step, i) => (
                      <div
                        key={i}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="flex items-start gap-3 rounded-[20px] border p-4 shadow-[0_1px_6px_rgba(0,0,0,0.025)]"
                      >
                        <span
                          style={{
                            background: 'var(--accent-gradient)',
                            color: 'var(--accent-on-primary)',
                          }}
                          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black shadow-2xs"
                        >
                          {i + 1}
                        </span>
                        <p className="m-0 text-sm font-medium leading-[1.6]">
                          {step}
                        </p>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {isOwner && (
                <div className="mb-4 flex items-center gap-2">
                  <div
                    style={
                      isPublic
                        ? {
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }
                        : {
                            backgroundColor:
                              mode === 'dark'
                                ? 'rgba(255, 149, 0, 0.14)'
                                : 'rgba(255, 149, 0, 0.12)',
                            borderColor:
                              mode === 'dark'
                                ? 'rgba(255, 149, 0, 0.35)'
                                : 'rgba(255, 149, 0, 0.28)',
                            color: mode === 'dark' ? '#FFB340' : '#C96A00',
                          }
                    }
                    className="flex h-10 shrink-0 select-none items-center gap-1.5 rounded-[16px] border px-3 text-xs font-extrabold shadow-[0_2px_8px_rgba(0,0,0,0.03)]"
                  >
                    {isPublic ? (
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="2" y1="12" x2="22" y2="12" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                    ) : (
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    )}
                    <span>{visibilityLabel}</span>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setIsEditing(true)}
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                    className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[16px] border-none text-xs font-extrabold transition-opacity hover:opacity-85"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                    </svg>
                    <span>{t.editRecipe}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    aria-label={t.deleteRecipe}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setShowDeleteModal(true)}
                    className="flex h-10 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[16px] border-none bg-[#FF3B30]/10 text-[#FF3B30] transition-colors hover:bg-[#FF3B30]/18"
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </motion.button>
                </div>
              )}
            </div>
          </div>
        )}

        <AnimatePresence>
          {showDeleteModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: iosEase }}
              onClick={() => setShowDeleteModal(false)}
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-5 backdrop-blur-md"
            >
              <motion.div
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
                className="w-full max-w-[320px] rounded-[28px] p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.2)] backdrop-blur-2xl"
              >
                <h3 className="m-0 mb-2 text-[17px] font-extrabold">
                  {t.deleteRecipeTitle}
                </h3>
                <p
                  style={{ color: 'var(--text-secondary)' }}
                  className="m-0 mb-6 text-xs leading-[1.5]"
                >
                  {t.deleteRecipeDescription}
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    style={{
                      backgroundColor: 'var(--bg-pill)',
                      color: 'var(--text-primary)',
                    }}
                    className="h-11 flex-1 cursor-pointer rounded-full border-none text-xs font-extrabold transition-opacity hover:opacity-85"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteRecipe}
                    className="h-11 flex-1 cursor-pointer rounded-full border-none bg-[#FF3B30] text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(255,59,48,0.3)] transition-colors hover:bg-[#E53227]"
                  >
                    {t.confirmDelete}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showCookingMode && (
            <CookingModeModal
              recipe={recipe}
              onClose={() => setShowCookingMode(false)}
            />
          )}
        </AnimatePresence>
      </motion.div>

      {viewingUserId && (
        <UserProfile
          userId={viewingUserId}
          onClose={() => {
            setViewingUserId(null);
            setRecipeUrl(recipe.id);
          }}
        />
      )}
    </motion.div>
  );
}

function Field({
  label,
  children,
  required,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div className="mb-5">
      <label
        style={{ color: 'var(--text-muted)' }}
        className="mb-2 block px-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
      >
        {label}
        {required && (
          <span style={{ color: 'var(--accent-text)' }} className="ml-0.5">
            *
          </span>
        )}
      </label>
      {children}
    </div>
  );
}